import test from "node:test";
import assert from "node:assert/strict";
import { directMeditationSession, meditationCandidate, meditationMessengerReply } from "./meditationMessenger";

const event = { id: "morning", name: "ฉลองวันสมาธิโลกกับสหจะโยคะ | รอบออนไลน์ทาง Zoom" };
const events = [event, { id: "afternoon", name: "Times Square" }];
const now = Date.parse("2026-12-19T17:00:00+07:00");
const end = Date.parse("2026-12-20T10:30:00+07:00");
const url = "https://us06web.zoom.us/j/123456789?pwd=test&omn=1234";
const context = "ไม่ต้องลงทะเบียน\n" + url + "\nส่งลิงก์เฉพาะ Messenger ส่วนตัว";

test("direct invitation before menu and registration, including previously selected onsite chat", () => {
  for (const text of ["สมาธิออนไลน์พรุ่งนี้ตอนเก้าโมงเช้า", "ZOOM", "สมัครรอบออนไลน์ค่ะ", "พรุ่งนี้เช้า", "ขอลิงก์ซูม", "ขอลิงก์รอบเช้า", "ออนไลน์"]) {
    assert.equal(meditationCandidate(events, text, "afternoon", now), event);
    const reply = meditationMessengerReply(context, text, false, false, now);
    assert.ok(reply?.endsWith("\n\n" + url));
    assert.doesNotMatch(reply, /ลงทะเบียน|เบอร์โทร|QR/);
  }
  assert.match(meditationMessengerReply(context, "Online meditation", false, false, now) || "", /^Join/);
});

test("selected morning, menu click and contact follow-up need no registration", () => {
  for (const text of ["ขอลิงก์", "ชื่อ ทดสอบ 0800000000", "ขอสมัครค่ะ"]) {
    assert.equal(meditationCandidate(events, text, event.id, now), event);
    assert.ok(meditationMessengerReply(context, text, false, false, end - 1)?.endsWith(url));
  }
  assert.ok(meditationMessengerReply(context, "1", false, true, now)?.endsWith(url));
});

test("no invitation on other pages, onsite enquiries, stale context or after the session", () => {
  assert.equal(meditationCandidate(events.slice(1), "Zoom", undefined, now), undefined);
  assert.equal(meditationCandidate(events, "ขอสมัคร", undefined, now), undefined);
  assert.equal(meditationMessengerReply(context, "สมัครรอบบ่าย", false, false, now), undefined);
  assert.equal(meditationMessengerReply(url, "Zoom", false, false, now), undefined);
  assert.equal(meditationMessengerReply(context, "Zoom", false, false, end), undefined);
  assert.equal(directMeditationSession(event.name, context, end), false);
  assert.equal(directMeditationSession("other", context, now), false);
  assert.equal(directMeditationSession(event.name, context, now), true);
});
