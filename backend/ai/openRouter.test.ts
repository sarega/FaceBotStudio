import assert from "node:assert/strict";
import test from "node:test";
import type { RecordLlmUsageInput } from "../db/types";
import { createOpenRouterGateway, normalizeOpenRouterUsage } from "./openRouter";

test("normalizes OpenRouter usage without equating unknown cost with zero", () => {
  assert.deepEqual(normalizeOpenRouterUsage({ usage: { input_tokens: "12", output_tokens: 4, cost: 0 } }), {
    prompt_tokens: 12, completion_tokens: 4, total_tokens: 16, estimated_cost_usd: 0,
  });
  for (const cost of [undefined, null, -1, "", false, "NaN", Infinity]) {
    assert.equal(normalizeOpenRouterUsage({ usage: { cost } }).estimated_cost_usd, null);
  }
  assert.equal(normalizeOpenRouterUsage({ cost: "0.125", usage: { total_tokens: -1 } }).estimated_cost_usd, 0.125);
});

test("records each response with billable evidence and preserves the requested retry policy", async () => {
  const records: RecordLlmUsageInput[] = [];
  const responses = [
    Response.json({ model: "provider/first", usage: { prompt_tokens: 20, cost: 0.01 } }, { status: 502 }),
    Response.json({ model: "provider/fallback", choices: [{ message: { content: "reply" } }], usage: { total_tokens: 22 } }),
  ];
  let waits = 0;
  const gateway = createOpenRouterGateway(
    async entry => { records.push(entry); },
    async (url, init, timeout) => {
      assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
      assert.equal(timeout, 15_000);
      assert.deepEqual(JSON.parse(String(init.body)), { model: "provider/requested", messages: [] });
      return responses.shift()!;
    },
    async () => { waits++; return undefined; },
  );
  const response = await gateway({
    path: "chat/completions", body: { model: "provider/requested", messages: [] }, timeoutMs: 15_000,
    context: { eventId: "event", actorUserId: "staff", source: "chatbot", metadata: { trace_id: "turn" } }, retry: true,
  });
  assert.equal(response.payload.choices[0].message.content, "reply");
  assert.equal(waits, 1);
  assert.deepEqual(records.map(entry => [entry.model, entry.event_id, entry.actor_user_id, entry.estimated_cost_usd, entry.metadata]), [
    ["provider/first", "event", "staff", 0.01, { trace_id: "turn", attempt: 1, cost_known: true }],
    ["provider/fallback", "event", "staff", null, { trace_id: "turn", attempt: 2, cost_known: false }],
  ]);
});

test("does not add retries or ledger rows to rejected calls without usage", async () => {
  let writes = 0;
  let sends = 0;
  const gateway = createOpenRouterGateway(
    async () => { writes++; },
    async () => {
      sends++;
      return Response.json({ error: { message: "invalid" } }, { status: 429 });
    },
  );
  const response = await gateway({
    path: "embeddings", body: { model: "embedding", input: [] }, timeoutMs: 15_000,
    context: { source: "embeddings" },
  });
  assert.equal(response.upstream.status, 429);
  assert.equal(sends, 1);
  assert.equal(writes, 0);
});

test("usage write failures do not reissue a paid request", async context => {
  const warn = context.mock.method(console, "warn", () => {});
  let sends = 0;
  const gateway = createOpenRouterGateway(
    async () => { throw new Error("database unavailable"); },
    async () => {
      sends++;
      return Response.json({ data: [] });
    },
  );
  const response = await gateway({
    path: "embeddings", body: { model: "embedding", input: [] }, timeoutMs: 15_000,
    context: { source: "embeddings" }, retry: true,
  });
  assert.equal(response.upstream.status, 200);
  assert.equal(sends, 1);
  assert.equal(warn.mock.callCount(), 1);
});

test("model routing keeps domain-specific inheritance and checks known modality mismatches", async () => {
  const { adminAgentModel, chatbotModel, dedicatedModel, validateOpenRouterModel } = await import("./modelAssignments");
  const settings = { llm_model: "  provider/event ", global_llm_model: "provider/global", admin_agent_model: "provider/agent" };
  assert.equal(chatbotModel(settings, "provider/default"), "provider/event");
  assert.equal(chatbotModel({ ...settings, llm_model: " " }, "provider/default"), "provider/global");
  assert.equal(adminAgentModel(settings, "provider/default"), "provider/agent");
  assert.equal(adminAgentModel({ ...settings, admin_agent_model: "" }, "provider/default"), "provider/event");
  assert.equal(dedicatedModel("", "provider/env", "provider/default"), "provider/env");

  const modalities = new Map([
    ["provider/text", ["text"]], ["provider/vision", ["text", "image"]],
  ]);
  assert.equal(validateOpenRouterModel("provider/text", true, "image", modalities), null);
  assert.equal(validateOpenRouterModel("provider/vision", true, "image", modalities), "provider/vision");
  assert.equal(validateOpenRouterModel("provider/custom:free", false, "text", modalities), "provider/custom:free");
  assert.equal(validateOpenRouterModel("https://example.test", false, "text", modalities), null);
  assert.equal(validateOpenRouterModel("", false, "text", modalities), null);
  assert.equal(validateOpenRouterModel("", true, "image", modalities), "");
});

test("provider account and current-key limits are independent, cached reads", async () => {
  const { createOpenRouterAccountReader } = await import("./openRouterAccount");
  const previous = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = "fixture-key";
  try {
    let time = 0;
    let creditCalls = 0;
    let keyCalls = 0;
    const reader = createOpenRouterAccountReader(async url => {
      if (String(url).endsWith("/credits")) {
        creditCalls++;
        return Response.json({ data: { total_credits: 100, total_usage: 30 } });
      }
      keyCalls++;
      return keyCalls === 1 ? Response.json({}, { status: 403 })
        : Response.json({ data: { usage: 12, limit: 20, limit_remaining: 8, secret: "never return" } });
    }, () => time);
    const [first, joined] = await Promise.all([reader(), reader()]);
    assert.deepEqual(first, { account: { credits: 100, used: 30, balance: 70 }, key: null });
    assert.deepEqual(joined, first);
    assert.deepEqual((await reader()).key, { usage: 12, limit: 20, remaining: 8 });
    assert.equal(creditCalls, 1);
    assert.equal(keyCalls, 2);
    time = 30_000;
    await reader();
    assert.equal(creditCalls, 2);
    assert.equal(keyCalls, 3);
  } finally {
    if (previous === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = previous;
  }
});
