import { setTimeout as delay } from "node:timers/promises";
import type { RecordLlmUsageInput } from "../db/types";
import { fetchWithTimeout } from "../runtime/fetchWithTimeout";

export interface OpenRouterUsageContext {
  eventId?: string;
  actorUserId?: string | null;
  source: string;
  metadata?: Record<string, unknown>;
}

function nonnegativeNumber(value: unknown) {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function tokenCount(value: unknown) {
  const number = nonnegativeNumber(value);
  return number === null ? null : Math.min(2_147_483_647, Math.floor(number));
}

interface UsagePayload {
  model?: unknown;
  cost?: unknown;
  usage?: Record<string, unknown>;
}

export function normalizeOpenRouterUsage(payload: UsagePayload | null) {
  const raw = payload?.usage;
  const prompt = tokenCount(raw?.prompt_tokens ?? raw?.input_tokens) ?? 0;
  const completion = tokenCount(raw?.completion_tokens ?? raw?.output_tokens) ?? 0;
  return {
    prompt_tokens: prompt,
    completion_tokens: completion,
    total_tokens: tokenCount(raw?.total_tokens) ?? Math.min(2_147_483_647, prompt + completion),
    estimated_cost_usd: nonnegativeNumber(raw?.cost ?? payload?.cost),
  };
}

export function openRouterHeaders() {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${process.env.OPENROUTER_API_KEY || ""}`,
    "X-Title": "Facebook Bot Studio",
    ...(process.env.APP_URL ? { "HTTP-Referer": process.env.APP_URL } : {}),
  };
}

function retryableStatus(status: number) {
  return status === 408 || status === 409 || status === 425 || status === 429 || status >= 500;
}

function retryableNetworkError(error: unknown) {
  return error instanceof Error &&
    /abort|eai_again|econnrefused|econnreset|enotfound|fetch failed|network|socket|timed out|timeout/i.test(error.message);
}

export function createOpenRouterGateway(
  recordUsage: (usage: RecordLlmUsageInput) => Promise<void>,
  send = fetchWithTimeout,
  wait: () => Promise<unknown> = () => delay(400),
) {
  return async function request({
    path, body, context, timeoutMs, retry = false,
  }: {
    path: "chat/completions" | "embeddings";
    body: { model: string; stream?: false } & Record<string, unknown>;
    context: OpenRouterUsageContext;
    timeoutMs: number;
    retry?: boolean;
  }) {
    const init: RequestInit = {
      method: "POST",
      headers: openRouterHeaders(),
      body: JSON.stringify(body),
    };
    const url = `https://openrouter.ai/api/v1/${path}`;

    for (let attempt = 1; ; attempt++) {
      let upstream: Response;
      try {
        upstream = await send(url, init, timeoutMs);
      } catch (error) {
        if (!retry || attempt !== 1 || !retryableNetworkError(error)) throw error;
        await wait();
        continue;
      }

      const payload = await upstream.json().catch(() => ({}));
      const usage = normalizeOpenRouterUsage(payload);
      const model = typeof payload?.model === "string" && payload.model.trim()
        ? payload.model.trim()
        : body.model;

      // An HTTP failure without reported usage does not establish that the attempt was billed.
      if (upstream.ok || usage.estimated_cost_usd !== null || usage.total_tokens > 0) {
        try {
          await recordUsage({
            event_id: context.eventId,
            actor_user_id: context.actorUserId,
            source: context.source,
            provider: "openrouter",
            model,
            ...usage,
            metadata: {
              ...context.metadata,
              attempt,
              cost_known: usage.estimated_cost_usd !== null,
            },
          });
        } catch {
          console.warn("Could not record OpenRouter usage", { source: context.source, model, attempt });
        }
      }
      if (!retry || attempt !== 1 || !retryableStatus(upstream.status)) return { upstream, payload, usage, model };
      await wait();
    }
  };
}
