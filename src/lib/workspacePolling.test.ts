import assert from "node:assert/strict";
import test from "node:test";
import { createRefreshGate, startWorkspacePolling, workspacePollTasks, type PollEnvironment } from "./workspacePolling";

function clock() {
  let time = 0;
  let visible = true;
  let nextId = 0;
  const timers = new Map<number, { at: number; run: () => void }>();
  const listeners = new Set<() => void>();
  const environment: PollEnvironment = {
    visible: () => visible,
    schedule(run, delay) {
      const id = ++nextId;
      timers.set(id, { at: time + delay, run });
      return id as unknown as ReturnType<typeof setTimeout>;
    },
    cancel: id => { timers.delete(id as unknown as number); },
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
  return {
    environment,
    get pending() { return timers.size + listeners.size; },
    setVisible(value: boolean) {
      visible = value;
      listeners.forEach(listener => listener());
    },
    async advance(duration: number) {
      const end = time + duration;
      for (;;) {
        const next = [...timers.entries()].sort((a, b) => a[1].at - b[1].at)[0];
        if (!next || next[1].at > end) break;
        time = next[1].at;
        timers.delete(next[0]);
        next[1].run();
        await Promise.resolve();
      }
      time = end;
    },
  };
}

test("workspace policy maps active views without global polling", () => {
  assert.deepEqual(workspacePollTasks("settings"), []);
  assert.deepEqual(workspacePollTasks("design"), []);
  assert.deepEqual(workspacePollTasks("inbox"), []);
  assert.deepEqual(workspacePollTasks("logs"), ["messages"]);
  assert.deepEqual(workspacePollTasks("registrations"), ["registrations", "registrationChats"]);
  assert.deepEqual(workspacePollTasks("checkin"), ["registrations", "checkinSessions"]);
  assert.deepEqual(workspacePollTasks("event"), ["registrations"]);
  assert.deepEqual(workspacePollTasks("reports"), []);
});

test("a slow request never overlaps and resume or mutations queue one catch-up", async () => {
  const fake = clock();
  const releases: Array<() => void> = [];
  const stop = startWorkspacePolling(
    () => new Promise<void>(resolve => { releases.push(resolve); }),
    100,
    { environment: fake.environment },
  );
  await fake.advance(1000);
  assert.equal(releases.length, 1);
  fake.setVisible(false);
  fake.setVisible(true);
  stop.refresh();
  stop.refresh();
  releases[0]();
  await Promise.resolve();
  assert.equal(releases.length, 2);
  stop();
  releases[1]();
  await fake.advance(1000);
  assert.equal(releases.length, 2);
  assert.equal(fake.pending, 0);
});

test("visible-only work pauses and resumes, while opted-in alerts continue", async () => {
  const fake = clock();
  let view = 0;
  let background = 0;
  fake.setVisible(false);
  const stopView = startWorkspacePolling(async () => { view++; }, 100, { environment: fake.environment });
  const stopBackground = startWorkspacePolling(async () => { background++; }, 100, {
    environment: fake.environment,
    background: true,
  });
  await Promise.resolve();
  await fake.advance(250);
  assert.equal(view, 0);
  assert.equal(background, 3);
  fake.setVisible(true);
  assert.equal(view, 1);
  assert.equal(background, 3);
  stopView();
  stopBackground();
  assert.equal(fake.pending, 0);
});

test("scheduler continues after a rejected refresh", async context => {
  const fake = clock();
  context.mock.method(console, "error", () => {});
  let runs = 0;
  const stop = startWorkspacePolling(async () => {
    if (++runs === 1) throw new Error("temporary failure");
  }, 100, { environment: fake.environment });
  await Promise.resolve();
  await fake.advance(100);
  assert.equal(runs, 2);
  stop();
});

test("in-flight requests are shared within a scope and successful timestamps expire", async () => {
  let time = 0;
  const firstEvent = createRefreshGate(() => time);
  const secondEvent = createRefreshGate(() => time);
  const nextUser = createRefreshGate(() => time);
  let calls = 0;
  const original = firstEvent.run("roster", async () => ++calls, 15);
  assert.equal(firstEvent.run("roster", async () => ++calls, 15), original);
  await Promise.all([
    original,
    secondEvent.run("roster", async () => ++calls, 15),
    nextUser.run("roster", async () => ++calls, 15),
  ]);
  time = 14;
  await firstEvent.run("roster", async () => ++calls, 15);
  assert.equal(calls, 3);
  time = 15;
  await firstEvent.run("roster", async () => ++calls, 15);
  assert.equal(calls, 4);
});

test("failed refreshes do not suppress retries", async () => {
  const gate = createRefreshGate(() => 0);
  await assert.rejects(gate.run("docs", async () => { throw new Error("offline"); }, 60_000));
  await gate.run("docs", async () => null, 60_000);
  assert.equal(await gate.run("docs", async () => "success", 60_000), "success");
});

test("60-second recurring request traces for a fully authorized staff session", async () => {
  async function measure(tab: string, visible: boolean, chatOpen = false) {
    const fake = clock();
    fake.setVisible(visible);
    let requests = 0;
    const workspaceTasks = workspacePollTasks(tab).length;
    const start = (count: number, interval: number) => startWorkspacePolling(async () => {
      requests += count;
    }, interval, { environment: fake.environment, immediate: false });
    const stop = chatOpen ? start(1, 8000) : tab === "inbox"
      ? start(2, 10_000) : start(workspaceTasks, 15_000);
    await fake.advance(60_000);
    stop();
    return requests;
  }
  assert.equal(await measure("settings", true), 0); // legacy 36
  assert.equal(await measure("registrations", true), 8); // legacy 36
  assert.equal(await measure("inbox", true), 12); // legacy 48
  assert.equal(await measure("settings", false), 0); // legacy 36
  assert.equal(await measure("settings", true, true), 7); // legacy 7
  assert.equal(await measure("settings", false, true), 0); // legacy 7
  assert.equal(await measure("public", true), 0); // legacy 7
});
