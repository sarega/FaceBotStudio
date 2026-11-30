import assert from "node:assert/strict";
import test from "node:test";
import { buildSettingsFromResponse, getBlankEventScopedSettings, INITIAL_SETTINGS } from "./settings";

test("moving event workspaces retains global settings and clears event-owned fields", () => {
  const current = {
    ...INITIAL_SETTINGS,
    llm_model: "fixture/event",
    global_llm_model: "fixture/global",
    event_name: "Previous event",
    context: "Previous event context",
    event_date: "2026-11-30T18:00",
  };
  const next = { ...current, ...getBlankEventScopedSettings() };
  assert.equal(next.llm_model, "");
  assert.equal(next.event_name, "");
  assert.equal(next.context, "");
  assert.equal(next.event_date, "");
  assert.equal(next.global_llm_model, "fixture/global");
});

test("older event settings retain global model defaults and use Bangkok-compatible date inputs", () => {
  const current = { ...INITIAL_SETTINGS, global_llm_model: "fixture/global" };
  const next = buildSettingsFromResponse(current, {
    event_date: "2026-11-30 18:30:00+07:00",
    event_timezone: "not-a-timezone",
    event_public_slug: "  Test Event  ",
  });
  assert.equal(next.event_date, "2026-11-30T18:30");
  assert.equal(next.event_timezone, "Asia/Bangkok");
  assert.equal(next.event_public_slug, "test-event");
  assert.equal(next.global_llm_model, "fixture/global");
});
