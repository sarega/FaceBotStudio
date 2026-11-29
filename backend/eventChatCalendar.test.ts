import assert from "node:assert/strict";
import test from "node:test";
import { getEventState } from "./datetime";
import { buildEventChatCalendar } from "./eventChatCalendar";

const now = new Date("2026-11-28T18:00:00Z");
const state = getEventState({ event_timezone: "Asia/Bangkok" }, now);

test("chat calendar follows the event's local date across midnight", () => {
  const calendar = buildEventChatCalendar(state, []);
  assert.match(calendar, /Yesterday: 2026-11-28 \(Saturday\)/);
  assert.match(calendar, /Today: 2026-11-29 \(Sunday\)/);
  assert.match(calendar, /Tomorrow: 2026-11-30 \(Monday\)/);
  assert.match(calendar, /Day after tomorrow: 2026-12-01 \(Tuesday\)/);
  const utcState = getEventState({ event_timezone: "UTC" }, now);
  assert.match(buildEventChatCalendar(utcState, []), /Today: 2026-11-28 \(Saturday\)/);
});

test("chat calendar verifies Thai Buddhist dates and English dates and flags swapped days", () => {
  const calendar = buildEventChatCalendar(state, [
    "วันอาทิตย์ที่ ๕ ธ.ค. พ.ศ. ๒๕๖๙",
    "Saturday, December 6, 2026",
    "วันอาทิตย์ที่ 6 ธันวาคม 2569",
    "วันเสาร์ที่ 05/12/2569",
    "2026-12-08 (Monday)",
  ]);
  assert.match(calendar, /2026-12-05 \(Saturday\) was also described as Sunday/);
  assert.match(calendar, /2026-12-06 \(Sunday\) was also described as Saturday/);
  assert.match(calendar, /2026-12-08 \(Tuesday\) was also described as Monday/);
  assert.doesNotMatch(calendar, /2026-12-06 \(Sunday\) was also described as Sunday/);
});

test("chat calendar leaves ambiguous and impossible dates unresolved", () => {
  const calendar = buildEventChatCalendar(state, ["5/12/2026, 31 February 2026, 2026-02-30, 5 December"]);
  assert.doesNotMatch(calendar, /Calendar weekdays for mentioned dates/);
});

test("configured event window supplies verified weekdays", () => {
  const configured = getEventState({
    event_timezone: "Asia/Bangkok",
    event_date: "2026-12-05T14:00",
    event_end_date: "2026-12-06T16:30",
  }, now);
  const calendar = buildEventChatCalendar(configured, []);
  assert.match(calendar, /Configured event start: 2026-12-05 \(Saturday\)/);
  assert.match(calendar, /Configured event end: 2026-12-06 \(Sunday\)/);
});
