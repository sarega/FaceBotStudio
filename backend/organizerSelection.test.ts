import assert from "node:assert/strict";
import test from "node:test";
import { cp, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import Database from "better-sqlite3";
import puppeteer from "puppeteer";
import { SqliteAppDatabase } from "./db/sqliteAdapter";
import { hashSessionToken } from "./auth";

test("organizer create, switch, reload and permission workflow", { timeout: 60000 }, async () => {
  const dir = await realpath(await mkdtemp(join(tmpdir(), "meetrix-organizer-")));
  for (const entry of ["index.html", "package.json", "src", "backend", "public"]) {
    await cp(resolve(entry), join(dir, entry), { recursive: true });
  }
  const dependencies = await realpath(resolve("node_modules"));
  await symlink(dependencies, join(dir, "node_modules"), "junction");
  await cp(resolve("vite.config.ts"), join(dir, "vite.base.config.ts"));
  await writeFile(join(dir, "vite.config.ts"), `
    import base from "./vite.base.config";
    export default (mode) => {
      const config = base(mode);
      return {
        ...config,
        cacheDir: ".fixture-vite",
        server: { ...config.server, fs: { allow: ${JSON.stringify([dir, dependencies])} } },
      };
    };
  `);
  const socket = createServer().listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = (socket.address() as { port: number }).port;
  await new Promise<void>(done => socket.close(() => done()));
  const origin = `http://127.0.0.1:${port}`;
  const db = new SqliteAppDatabase(join(dir, "test.db"));
  await db.initialize();
  for (const role of ["owner", "viewer"] as const) {
    const user = await db.createUser({ username: `test-${role}`, display_name: role, password_hash: "unused", role });
    await db.upsertUserPreferences(user.id, { language: "en", timezone: "Asia/Bangkok" });
    await db.createSession(user.id, hashSessionToken(`test-${role}`), new Date(Date.now() + 60000));
  }
  const first = await db.createOrganizerProfile("org_default", { name: "First" });
  const second = await db.createOrganizerProfile("org_default", { name: "Second" });
  const raw = new Database(join(dir, "test.db"));
  raw.prepare("INSERT INTO organizations (id, name, slug) VALUES (?, ?, ?)").run("other-org", "Other", "other");
  raw.close();
  const foreign = await db.createOrganizerProfile("other-org", { name: "Foreign" });
  const foreignEvent = await db.createEvent({ name: "Foreign event", organizer_id: "other-org" });
  const child = spawn(process.execPath, ["--import", resolve("node_modules/tsx/dist/loader.mjs"), resolve("server.ts")], {
    cwd: dir,
    env: {
      PATH: process.env.PATH, NODE_ENV: "development", APP_RUNTIME: "web", DB_PATH: join(dir, "test.db"),
      PUBLIC_UPLOADS_DIR: join(dir, "uploads"), CUSTOMER_APP_ENABLED: "1", PORT: String(port), APP_URL: origin, DISABLE_HMR: "true",
    },
    stdio: ["ignore", "ignore", "inherit"],
  });
  const exited = once(child, "exit");
  const request = async (path: string, body?: object, role = "owner") => {
    const res = await fetch(origin + path, {
      method: body ? "POST" : "GET",
      headers: { Cookie: `fbs_session=test-${role}; fbs_csrf=test`, Origin: origin, "x-csrf-token": "test", "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, data: await res.json() };
  };
  try {
    let ready = false;
    for (let i = 0; i < 100 && child.exitCode === null; i++) {
      const response = await fetch(origin + "/api/health").catch(() => null);
      if (response?.ok) { ready = true; break; }
      await delay(150);
    }
    assert.ok(ready, "isolated browser fixture did not start");
    const directory = await request("/api/organizers");
    assert.equal(directory.status, 200);
    assert.ok(directory.data.some((p: { id: string }) => p.id === second.id));
    assert.equal((await request("/api/events", { name: "Blocked" }, "viewer")).status, 403);
    assert.equal((await request("/api/settings", { event_id: foreignEvent.id, event_public_organizer_profile_id: first.id })).status, 403);
    const before = (await db.listEvents()).length;
    assert.equal((await request("/api/events", { name: "Invalid", event_public_organizer_profile_id: foreign.id })).status, 400);
    assert.equal((await db.listEvents()).length, before);
    const created = await request("/api/events", { name: "Organizer workflow", event_public_organizer_profile_id: first.id });
    assert.equal(created.status, 201);
    const eventId = created.data.id;
    assert.equal((await request(`/api/settings?event_id=${eventId}`)).data.event_public_organizer_profile_id, first.id);
    assert.equal((await request("/api/settings", { event_id: eventId, event_location: "Keep this venue", event_description: "Keep description" })).status, 200);
    const saved = await db.getSettingsMap(eventId);
    assert.equal((await request("/api/settings", { event_id: eventId, event_public_organizer_profile_id: second.id })).status, 200);
    const reloaded = (await request(`/api/settings?event_id=${eventId}`)).data;
    assert.equal(reloaded.event_public_organizer_profile_id, second.id);
    assert.equal(reloaded.event_location, "Keep this venue");
    assert.equal(reloaded.event_description, "Keep description");
    assert.deepEqual(await db.getSettingsMap(eventId), { ...saved, event_public_organizer_profile_id: second.id });
    assert.equal((await request(`/api/organizer-profile?event_id=${eventId}`)).data.organizer_profile_id, second.id);
    assert.equal((await request("/api/settings", { event_id: eventId, event_public_organizer_profile_id: foreign.id })).status, 400);
    assert.equal((await request("/api/settings", { event_id: eventId, event_public_organizer_profile_id: first.id }, "viewer")).status, 403);
    assert.equal((await request("/api/organizers", undefined, "viewer")).status, 403);
    assert.equal((await db.getEventById(eventId))?.organizer_id, "org_default");
    const browser = await puppeteer.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.setRequestInterception(true);
      page.on("request", request => {
        const url = new URL(request.url());
        if (url.origin === origin || url.protocol === "data:" || url.protocol === "blob:") {
          return request.continue();
        }
        return request.abort();
      });
      const pageErrors: string[] = [];
      page.on("pageerror", error => {
        // The fixture disables Vite HMR and blocks its off-origin WebSocket.
        const message = String(error);
        if (!message.includes("WebSocket closed without opened.")) pageErrors.push(message);
      });
      await page.setViewport({ width: 1440, height: 1000 });
      page.on("dialog", (dialog) => void dialog.accept());
      await page.setCookie({ name: "fbs_session", value: "test-owner", url: origin });
      await page.evaluateOnNewDocument((id) => {
        localStorage.setItem("meetrix-language", "en");
        sessionStorage.setItem("facebotstudio-workspace-session-v1", JSON.stringify({
          eventId: id, activeTab: "event", eventWorkspaceView: "setup",
        }));
      }, eventId);
      await page.goto(origin, { waitUntil: "networkidle0" });
      await page.waitForSelector('select[aria-label="Event organizer"]', { timeout: 10000 }).catch(error => {
        assert.fail(`Organizer settings did not render: ${pageErrors.join(", ") || error.message}`);
      });
      const choices = await page.$eval('select[aria-label="Event organizer"]', (select) => Array.from((select as HTMLSelectElement).options, (option) => option.value));
      assert.ok(choices.includes(first.id));
      assert.ok(choices.includes(second.id));
      assert.ok(!choices.includes(foreign.id));
      console.log("Browser: selecting organizer");
      await page.select('select[aria-label="Event organizer"]', first.id);
      const saving = page.waitForResponse((response) => response.url().endsWith("/api/settings") && response.request().method() === "POST");
      await page.evaluate(() => (Array.from(document.querySelectorAll("button")).find((button) => button.textContent?.includes("Save Event Setup")) as HTMLButtonElement).click());
      assert.equal((await saving).status(), 200);
      console.log("Browser: saved organizer");
      await page.reload({ waitUntil: "domcontentloaded" });
      console.log("Browser: reloaded");
      await page.waitForSelector('select[aria-label="Event organizer"]');
      await page.waitForFunction((id) => (document.querySelector('select[aria-label="Event organizer"]') as HTMLSelectElement)?.value === id, {}, first.id);
      await page.evaluate(() => (Array.from(document.querySelectorAll("button")).find((button) => button.textContent?.includes("New Event")) as HTMLButtonElement).click());
      await page.waitForSelector('select[aria-label="New event organizer"]');
      console.log("Browser: creating event");
      await page.type('input[placeholder="New event name"]', "Browser created event");
      await page.select('select[aria-label="New event organizer"]', second.id);
      console.log(await page.$$eval('input[placeholder="New event name"]', (inputs) => inputs.map((input) => ({ value: (input as HTMLInputElement).value, visible: (input as HTMLElement).offsetParent !== null }))));
      const creating = page.waitForResponse((response) => response.url().endsWith("/api/events") && response.request().method() === "POST");
      await page.evaluate(() => (Array.from(document.querySelectorAll("button")).find((button) => button.textContent?.trim() === "Create Event") as HTMLButtonElement).click());
      const response = await creating;
      assert.equal(response.status(), 201);
      const browserEvent = await response.json();
      assert.equal((await db.getSettingsMap(browserEvent.id)).event_public_organizer_profile_id, second.id);
      console.log("Browser: create, switch, Save Event Setup and reload passed; foreign organizer excluded");
      await page.waitForFunction((id) => {
        const session = JSON.parse(sessionStorage.getItem("facebotstudio-workspace-session-v1") || "{}");
        return session.eventId === id;
      }, {}, browserEvent.id);
      await page.waitForFunction(() => {
        const menu = Array.from(document.querySelectorAll("button")).find(button =>
          button.getClientRects().length && [button.title, button.textContent?.trim()].some(label =>
            label?.startsWith("Workspace Setup") || label?.startsWith("ตั้งค่าพื้นที่ทำงาน")));
        if (!menu) return false;
        menu.click();
        return true;
      }, { timeout: 10_000 }).catch(error => {
        assert.fail(`Workspace Setup menu did not render: ${pageErrors.join(", ") || error.message}`);
      });
      await page.waitForFunction(() => Array.from(document.querySelectorAll("button")).some(button =>
        [button.title, button.textContent?.trim()].some(label => label === "Settings Center" || label === "ศูนย์การตั้งค่า")));
      await page.evaluate(() => {
        const settings = Array.from(document.querySelectorAll("button")).find(button =>
          button.getClientRects().length && [button.title, button.textContent?.trim()].some(label => label === "Settings Center" || label === "ศูนย์การตั้งค่า"));
        settings?.click();
      });
      await page.waitForFunction(() => {
        const discard = Array.from(document.querySelectorAll("button")).find(button =>
          button.textContent?.trim() === "Leave Without Saving");
        discard?.click();
        return Boolean(document.querySelector('input[list="settings-timezones"]'));
      }, { timeout: 8000 }).catch(error => {
        assert.fail(`Settings did not render: ${pageErrors.join(", ") || error.message}`);
      });
      const workspaceRequests: string[] = [];
      const workspacePaths = new Set([
        "/api/messages", "/api/registrations", "/api/registrations/chats", "/api/checkin-sessions",
        "/api/documents", "/api/llm/usage-summary", "/api/public-inbox", "/api/public-inbox/conversation",
      ]);
      page.on("request", request => {
        const url = new URL(request.url());
        if (workspacePaths.has(url.pathname)) workspaceRequests.push(url.pathname);
      });
      await delay(16_000);
      assert.deepEqual(workspaceRequests, [], "idle Settings must not poll another workspace");

      await page.goto(origin + "/events", { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => /^(Events|รายการอีเวนต์)$/.test(document.querySelector("h1")?.textContent?.trim() || ""), { timeout: 10000 });
      await page.goto(origin + "/account/login", { waitUntil: "domcontentloaded" });
      await page.waitForSelector('input[type="password"][autocomplete="current-password"]');
      assert.deepEqual(pageErrors, [], "lazy staff, public and customer views render without uncaught errors");
    } finally { await browser.close(); }
  } finally {
    child.kill("SIGTERM");
    await exited;
    await db.close();
    await rm(dir, { recursive: true, force: true });
  }
});
