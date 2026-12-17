import test from "node:test";
import assert from "node:assert/strict";
import { enquiryOnly, enquiryReply } from "./enquiryOnly";

const walkIn = { event_type: "campaign", context: "ไม่ต้องลงทะเบียน มาได้เลย" };
const recurring = { ...walkIn, event_type: "recurring" };

test("walk-ins get a direct answer including when a name follows the request", () => {
  for (const settings of [walkIn, recurring]) {
    for (const text of ["ขอลงทะเบียน", "สมชาย ใจดี", "ชื่อ สมชาย ใจดี 0812345678"]) {
      const answer = enquiryReply(settings, "active", text, ["ขอลงทะเบียนค่ะ"])!;
      assert.match(answer, /ไม่ต้องลงทะเบียน/);
      assert.doesNotMatch(answer, /สมชาย|0812345678/);
    }
    assert.match(enquiryReply(settings, "active", "Can I register?", [])!, /No registration/);
  }
});

test("reject invented bookings and tool calls without changing ordinary enquiries", () => {
  for (const output of ["เรียบร้อยค่ะ รหัส ABC-1234", "ลงทะเบียนสำเร็จ", "Your booking is confirmed", "REG-12345"]) {
    assert.match(enquiryReply(walkIn, "active", "สมชาย", [], output)!, /ไม่ต้องลงทะเบียน/);
  }
  assert.ok(enquiryReply(walkIn, "active", "สมชาย", [], "", true));
  assert.equal(enquiryReply(walkIn, "active", "เริ่มกี่โมง", ["ขอลงทะเบียน"], "เริ่ม 10 โมงค่ะ"), undefined);
  assert.doesNotMatch(enquiryReply(walkIn, "closed", "ลงทะเบียน", [])!, /มาเข้าร่วม/);
});

test("keep bookable recurring events and enquiry-only campaigns distinct", () => {
  assert.equal(enquiryOnly({ event_type: "recurring", context: "ลงทะเบียนทุกสัปดาห์" }), false);
  assert.equal(enquiryOnly({ event_type: "single" }), false);
  assert.match(enquiryReply({ event_type: "campaign" }, "active", "ลงทะเบียน", [])!, /สอบถามข้อมูล/);
});
