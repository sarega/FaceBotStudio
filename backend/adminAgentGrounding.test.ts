import assert from "node:assert/strict";
import test from "node:test";
import { adminAgentUnavailableReply, adminAgentVerifiedTarget, inferAdminAgentEventQuestion, inferAdminAgentReadFollowup } from "./adminAgentGrounding";
import { answerCalendarWeekdayQuestion } from "./eventChatCalendar";

test("common event and attendee questions require the corresponding fresh read", () => {
  assert.equal(inferAdminAgentReadFollowup("งานจัดวันไหนครับ"), "get_event_overview");
  assert.equal(inferAdminAgentReadFollowup("งานนี้จัดวันที่เท่าไหร่?"), "get_event_overview");
  assert.equal(inferAdminAgentReadFollowup("มีคนลงทะเบียนแล้วกี่คน"), "count_registrations");
  assert.equal(inferAdminAgentReadFollowup("มีใครลงทะเบียนแล้วบ้าง"), "list_registrations");
  assert.equal(inferAdminAgentReadFollowup("ยกเลิกผู้ลงทะเบียน สมชาย"), null);
  assert.equal(inferAdminAgentReadFollowup("งานสัมมนาอีกงานจัดวันไหน"), null);
});

test("event focus comes from a verified search and does not override a different selection", () => {
  assert.equal(adminAgentVerifiedTarget("selected", { selectedEventId: "selected", eventId: "verified" }), "verified");
  assert.equal(adminAgentVerifiedTarget("new-selection", { selectedEventId: "selected", eventId: "verified" }), "new-selection");
  assert.equal(adminAgentVerifiedTarget("selected", { selectedEventId: "selected", eventId: null }), null);
  assert.equal(adminAgentVerifiedTarget("selected"), "selected");
});

test("unavailable reply is authored by the server and does not repeat unsupported facts", () => {
  assert.match(adminAgentUnavailableReply("สรุปยอดวันที่ 2099-01-02"), /ยังตรวจคำตอบจากข้อมูลใน Meetrix ไม่ได้/);
  assert.doesNotMatch(adminAgentUnavailableReply("สรุปยอดวันที่ 2099-01-02"), /2099/);
  assert.match(adminAgentUnavailableReply("Hello"), /Hello/);
});

test("current event corrections, event status and explicit calendar questions use separate reads", () => {
  assert.equal(inferAdminAgentEventQuestion("ผมถามถึงอีเวนต์ที่จัดในปัจจุบัน ไม่ใช่ที่ผ่านมาครับ"), "current");
  assert.equal(inferAdminAgentEventQuestion("งานนี้ผ่านไปแล้วหรือยัง"), "status");
  assert.equal(inferAdminAgentEventQuestion("ยกเลิกงานปัจจุบัน"), null);
  assert.equal(answerCalendarWeekdayQuestion("วันที่ 7 พ.ย.69 ที่ตอบมา ตรงกับวันอะไร"), "วันเสาร์ที่ 7 พฤศจิกายน 2569 ครับ");
  assert.equal(answerCalendarWeekdayQuestion("งานปัจจุบันจัดวันอะไร"), null);
});
