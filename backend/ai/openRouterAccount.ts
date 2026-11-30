import { fetchWithTimeout } from "../runtime/fetchWithTimeout";
import { openRouterHeaders } from "./openRouter";

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function cacheFor<T>(read: () => Promise<T | null>, now: () => number) {
  let cached: { value: T; expires: number } | undefined;
  let pending: Promise<T | null> | undefined;
  return () => {
    if (cached && cached.expires > now()) return Promise.resolve(cached.value);
    pending ??= read().then(value => {
      if (value !== null) cached = { value, expires: now() + 30_000 };
      return value;
    }).finally(() => { pending = undefined; });
    return pending;
  };
}

export function createOpenRouterAccountReader(send = fetchWithTimeout, now = Date.now) {
  async function read(path: "credits" | "key") {
    if (!process.env.OPENROUTER_API_KEY) return null;
    try {
      const response = await send(`https://openrouter.ai/api/v1/${path}`, { headers: openRouterHeaders() }, 10_000);
      return response.ok ? (await response.json())?.data ?? null : null;
    } catch {
      return null;
    }
  }

  const readCredits = cacheFor(async () => {
    const data = await read("credits");
    return finite(data?.total_credits) && finite(data?.total_usage)
      ? { credits: data.total_credits, used: data.total_usage, balance: data.total_credits - data.total_usage }
      : null;
  }, now);
  const readKey = cacheFor(async () => {
    const data = await read("key");
    if (!finite(data?.usage) || (data.limit !== null && !finite(data.limit))) return null;
    return {
      usage: data.usage,
      limit: data.limit as number | null,
      remaining: finite(data.limit_remaining) ? data.limit_remaining : null,
    };
  }, now);

  return async () => {
    const [account, key] = await Promise.all([readCredits(), readKey()]);
    return { account, key };
  };
}
