import assert from "node:assert/strict";
import test from "node:test";
import {
  inferAdminAgentInspection, inspectAdminAgentEvent, parseAdminAgentReportTone,
  readAdminAgentApproval, requiresAdminAgentWriteApproval,
} from "./adminAgentInspection";

function inspectionFixture() {
  return {
    eventId: "evt_test",
    readRegistration: true,
    readReviewDetails: true,
    tone: "friendly" as const,
    readEvent: async () => ({ name: "งานสัมมนา", schedule: "วันอาทิตย์ 14:00", registrationInvalid: false, scheduleInvalid: false }),
    readMode: async () => "paid" as const,
    readCounts: async () => ({ active: 12, checkedIn: 3 }),
    readPaidSummary: async () => ({ confirmed: 28, awaitingPayment: 6, pendingReview: 2, warnings: 1, netMinor: 250000 }),
    readReview: async () => [{ reference: "regular", amountMismatch: false }, { reference: "mismatch", amountMismatch: true }],
  };
}

test("runs paid inspection in order and prioritizes a verified mismatch", async () => {
  const progress: string[] = [];
  const report = await inspectAdminAgentEvent({ ...inspectionFixture(), onProgress: stage => progress.push(stage) });
  assert.deepEqual(progress, ["event", "registration", "payments", "review"]);
  assert.deepEqual(report.checked, progress);
  assert.deepEqual(report.review, { eventId: "evt_test", reference: "mismatch" });
  assert.match(report.reply, /เริ่มจากตรวจสลิปที่รออยู่ 2 การจอง · mismatch มียอดไม่ตรง/);
  assert.match(report.reply, /ยืนยันแล้ว 28 คน/);
  assert.match(report.reply, /วันอาทิตย์ 14:00/);
});

test("keeps verified totals when the detailed queue fails", async () => {
  const report = await inspectAdminAgentEvent({ ...inspectionFixture(), readReview: async () => { throw new Error("unavailable"); } });
  assert.deepEqual(report.failed, ["review"]);
  assert.deepEqual(report.checked, ["event", "registration", "payments"]);
  assert.match(report.reply, /2 การจอง/);
  assert.match(report.reply, /ตรวจได้บางส่วน/);
  assert.doesNotMatch(report.reply, /mismatch/);
});

test("reads no restricted detail and selects the free-registration branch when applicable", async () => {
  let reads = 0;
  const fixture = { ...inspectionFixture(), readReview: async () => { reads++; return []; } };
  const limited = await inspectAdminAgentEvent({ ...fixture, readReviewDetails: false });
  assert.equal(reads, 0);
  assert.equal(limited.review, null);
  assert.match(limited.reply, /สลิปที่รออยู่ 2 การจอง/);
  const free = await inspectAdminAgentEvent({ ...fixture, readMode: async () => "free", tone: "concise" });
  assert.deepEqual(free.checked, ["event", "registration", "counts"]);
  assert.match(free.reply, /^งานสัมมนา\nลงทะเบียน 12 คน · เช็กอิน 3 คน/);
  const eventOnly = await inspectAdminAgentEvent({ ...fixture, readRegistration: false });
  assert.deepEqual(eventOnly.checked, ["event"]);
});

test("recognizes inspection requests and requires a strict confirmation code for edits", () => {
  assert.deepEqual(inferAdminAgentInspection("เช็กงานสัมมนาหน่อย มีอะไรค้างที่ต้องจัดการก่อน?"), { eventQuery: "งานสัมมนา" });
  assert.deepEqual(inferAdminAgentInspection("เช็ก AE Event หน่อย มีอะไรค้างไหม"), { eventQuery: "AE Event" });
  assert.deepEqual(inferAdminAgentInspection("ดูคิวสลิปที่ค้างหน่อย"), { eventQuery: undefined });
  assert.deepEqual(inferAdminAgentInspection("inspect event AE Event"), { eventQuery: "AE Event" });
  assert.equal(inferAdminAgentInspection("อนุมัติสลิปที่ค้าง"), null);
  assert.equal(requiresAdminAgentWriteApproval("update_event_context"), true);
  assert.equal(requiresAdminAgentWriteApproval("inspect_event_operations"), false);
  assert.equal(readAdminAgentApproval("ยืนยัน"), null);
  assert.deepEqual(readAdminAgentApproval("ยืนยัน A1B2C3D4"), { code: "a1b2c3d4", cancel: false });
  assert.deepEqual(readAdminAgentApproval("ยกเลิก a1b2c3d4"), { code: "a1b2c3d4", cancel: true });
  assert.equal(parseAdminAgentReportTone("unknown"), "friendly");
});
