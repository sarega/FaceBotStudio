import { existsSync } from "node:fs";
import type { LaunchOptions } from "puppeteer";

function resolvePuppeteerExecutablePath() {
  const candidates = [
    String(process.env.PUPPETEER_EXECUTABLE_PATH || "").trim(),
    String(process.env.CHROME_BIN || "").trim(),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate));
}

export async function launchTicketBrowser() {
  const { default: puppeteer } = await import("puppeteer");
  let bundledPath = "";
  try {
    bundledPath = (await puppeteer.executablePath()).trim();
  } catch {
    bundledPath = "";
  }
  const candidates = [resolvePuppeteerExecutablePath() || "", bundledPath && existsSync(bundledPath) ? bundledPath : "", ""]
    .filter((candidate, index, all) => all.indexOf(candidate) === index);
  let lastError: unknown;
  for (const executablePath of candidates) {
    const launchOptions: LaunchOptions = { headless: true, timeout: 12_000, args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"] };
    if (executablePath) launchOptions.executablePath = executablePath;
    try {
      return { browser: await puppeteer.launch(launchOptions) };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("No usable Chromium executable found");
}
