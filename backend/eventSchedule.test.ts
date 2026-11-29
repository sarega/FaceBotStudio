import assert from "node:assert/strict";
import test from "node:test";
import { SqliteAppDatabase } from "./db/sqliteAdapter";
import { describePublicSchedule, buildEventScheduleFacts } from "./eventSchedule";
import { parseEventSchedule } from "../src/lib/eventSchedule";

const schedule = {
  weekday: 0, start: "14:00", end: "16:30",
  exceptions: {
    "2026-12-06": { status: "cancelled" },
    "2026-12-13": { status: "changed", date: "2026-12-12", start: "15:00", end: "17:00" },
  },
};
const settings = { event_type: "campaign", event_timezone: "Asia/Bangkok", event_schedule_json: JSON.stringify(schedule) };

test("public and bot schedules use the same cancelled and moved slots after the local session ends", () => {
  const now = new Date("2026-11-29T10:00:00Z");
  const publicSchedule = describePublicSchedule(settings, "en", now);
  assert.match(publicSchedule?.label ?? "", /Saturday, 12 December 2026 · 15:00–17:00/);
  assert.deepEqual(publicSchedule?.notices, [
    "Cancelled: Sunday, 6 December 2026",
    "Changed: Sunday, 13 December 2026 → Saturday, 12 December 2026 · 15:00–17:00",
  ]);
  const bot = buildEventScheduleFacts(settings, now);
  assert.match(bot, /Cancelled: Sunday, 6 December 2026/);
  assert.match(bot, /Next session: Saturday, 12 December 2026/);
  assert.doesNotMatch(bot, /Scheduled: Sunday, (6|13) December/);
});

test("calendar is optional and rejects invalid dates or hours", () => {
  assert.equal(describePublicSchedule({...settings, event_type: "single"}, "en"), null);
  assert.equal(describePublicSchedule({...settings, event_schedule_json: ""}, "en"), null);
  assert.equal(parseEventSchedule(JSON.stringify({...schedule, end: "13:00"})), null);
  assert.equal(parseEventSchedule(JSON.stringify({...schedule, exceptions: {"2026-02-30": {status: "cancelled"}}})), null);
});

test("updating saved translations rejects a stale database snapshot", async () => {
  const db = new SqliteAppDatabase(":memory:");
  await db.initialize();
  try {
    const event = await db.createEvent({ name: "Schedule verification", organizer_id: "org_default" });
    assert.equal(await db.compareAndSetEventSetting(event.id, "event_translations_json", "", "first"), true);
    assert.equal(await db.compareAndSetEventSetting(event.id, "event_translations_json", "", "stale"), false);
    assert.equal(await db.compareAndSetEventSetting(event.id, "event_translations_json", "first", "next"), true);
    assert.equal((await db.getSettingsMap(event.id)).event_translations_json, "next");
  } finally {
    await db.close();
  }
});
