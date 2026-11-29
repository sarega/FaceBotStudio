export type AdminAgentProgress = "event" | "registration" | "counts" | "payments" | "review";
export type AdminAgentReportTone = "friendly" | "concise";

type InspectionEvent = { name: string; schedule: string; registrationInvalid: boolean; scheduleInvalid: boolean };
type Counts = { active: number; checkedIn: number };
type Sample = { reference: string; amountMismatch: boolean };
type PaidSummary = { confirmed: number; awaitingPayment: number; pendingReview: number; warnings: number; netMinor: number | null };

export function parseAdminAgentReportTone(value: unknown): AdminAgentReportTone {
  return value === "concise" ? "concise" : "friendly";
}

export function inferAdminAgentInspection(message: string): { eventQuery?: string } | null {
  const text = message.trim();
  const cli = text.match(/^inspect event(?:\s+(.+))?$/iu);
  if (cli) return { eventQuery: cli[1]?.trim() };
  if (/(?:ยืนยัน|อนุมัติ|ยกเลิก|แก้ไข|เปลี่ยน|ส่งข้อความ|สร้าง)(?:สลิป|รายการ|สถานะ|งาน|อีเวนต์|ไป|ให้)/u.test(text)) return null;
  if (!/(?:เช็?[กค]|ตรวจ|ดู|สรุป)/u.test(text) ||
      !/(?:ค้าง|จัดการก่อน|พร้อมไหม|ภาพรวมการชำระ|ยอดไม่ตรง|ปัญหาของงาน)/u.test(text)) return null;
  const candidate = text.match(/(?:เช็?[กค]|ตรวจ(?:สอบ)?|ดู|สรุป)\s*([^?？,\n]{1,65}?)\s*(?:ให้หน่อย|หน่อย|ว่ามี|ว่าตอนนี้|มีอะไร)/u)?.[1]?.trim();
  const genericTarget = /^(?:งาน(?:นี้)?|อีเวนต์(?:นี้)?|(?:ยอด|คิว|สลิป|การชำระ|ภาพรวม|รายการ|สิ่งที่|ว่ามี|มีอะไร).*)$/u;
  return { eventQuery: candidate && !genericTarget.test(candidate) ? candidate : undefined };
}

export function requiresAdminAgentWriteApproval(action: string) {
  return [
    "create_event", "update_event_setup", "update_event_status", "update_event_context",
    "create_registration", "set_registration_status", "send_message_to_sender",
    "resend_ticket", "resend_email", "retry_bot",
  ].includes(action);
}

export function readAdminAgentApproval(message: string) {
  const match = /^(ยืนยัน|ยกเลิก|confirm|cancel)\s+([a-f0-9]{8})$/iu.exec(message.trim());
  return match ? { code: match[2].toLowerCase(), cancel: /^(?:ยกเลิก|cancel)$/iu.test(match[1]) } : null;
}

export async function inspectAdminAgentEvent(input: {
  eventId: string;
  readRegistration: boolean;
  readReviewDetails: boolean;
  tone: AdminAgentReportTone;
  readEvent: () => Promise<InspectionEvent>;
  readMode: () => Promise<"paid" | "free">;
  readCounts: () => Promise<Counts>;
  readPaidSummary: () => Promise<PaidSummary>;
  readReview: () => Promise<Sample[]>;
  onProgress?: (stage: AdminAgentProgress) => void;
}) {
  const checked: AdminAgentProgress[] = [];
  const failed: AdminAgentProgress[] = [];
  const read = async <T>(stage: AdminAgentProgress, query: () => Promise<T>) => {
    input.onProgress?.(stage);
    try {
      const result = await query();
      checked.push(stage);
      return result;
    } catch {
      failed.push(stage);
      return null;
    }
  };

  const event = await read("event", input.readEvent);
  if (!event) return { reply: "ผมยังตรวจข้อมูลอีเวนต์นี้ไม่ได้ครับ ลองเปิดงานใน Jad108 แล้วขอให้ตรวจอีกครั้ง", checked, failed, review: null };

  const mode = input.readRegistration ? await read("registration", input.readMode) : null;
  const counts = mode === "free" ? await read("counts", input.readCounts) : null;
  const paid = mode === "paid" ? await read("payments", input.readPaidSummary) : null;
  const samples = input.readReviewDetails && paid && paid.pendingReview > 0
    ? await read("review", input.readReview)
    : null;
  const reviewSample = samples?.find(item => item.amountMismatch) ?? samples?.[0];
  const priorities: string[] = [];
  if (event.scheduleInvalid) priorities.push("ตรวจวันและเวลาจัดงานที่บันทึกไว้");
  if (input.readRegistration && event.registrationInvalid) priorities.push("แก้เวลาเปิด–ปิดลงทะเบียน เพราะช่วงเวลาที่บันทึกไว้ไม่ถูกต้อง");
  if (paid?.pendingReview) priorities.push("ตรวจสลิปที่รออยู่ " + paid.pendingReview + " การจอง" +
    (reviewSample?.reference ? " · " + reviewSample.reference + (reviewSample.amountMismatch ? " มียอดไม่ตรง" : " อยู่ในคิว") : ""));
  if (paid?.warnings) priorities.push("ตรวจรายการที่มีแจ้งเตือนการชำระเงิน " + paid.warnings + " การจอง");
  if (paid?.awaitingPayment) priorities.push("ติดตามยอดที่ยังไม่ชำระ " + paid.awaitingPayment + " การจอง");
  const modeLabel = mode === "paid" ? "ทะเบียนแบบเสียเงิน" : "ทะเบียนทั่วไป";
  const prefix = input.tone === "friendly" ? "ผมเช็ก " + event.name + " ให้แล้วครับ" : event.name;
  const money = new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" });
  const missingSections = failed.map(stage =>
    stage === "registration" ? "ประเภททะเบียน" : stage === "review" ? "รายละเอียดคิวสลิป" : modeLabel,
  );
  const reply = [
    prefix,
    priorities.length ? (input.tone === "friendly" ? "เริ่มจาก" : "ควรตรวจ") + priorities[0] + (input.tone === "friendly" ? "ครับ" : "") : "",
    ...priorities.slice(1).map(line => "• " + line),
    paid ? "ยืนยันแล้ว " + paid.confirmed + " คน" +
      (paid.netMinor !== null ? " · รับสุทธิ " + money.format(paid.netMinor / 100) : "") : "",
    counts ? "ลงทะเบียน " + counts.active + " คน · เช็กอิน " + counts.checkedIn + " คน" : "",
    event.schedule ? "กำหนดการ · " + event.schedule : "",
    !priorities.length && paid && !failed.length ? "จากข้อมูลที่ตรวจ ไม่พบสลิปรอตรวจหรือการจองรอชำระครับ" : "",
    !input.readRegistration ? "สิทธิ์ของ Agent ในงานนี้ยังไม่ครอบคลุมทะเบียนและการชำระเงินครับ" : "",
    missingSections.length ? "ตรวจได้บางส่วนครับ ยังเปิด " + missingSections.join(" และ ") + " ไม่สำเร็จ" : "",
  ].filter(Boolean).join("\n");
  return {
    reply, checked, failed,
    review: input.readReviewDetails && (paid?.pendingReview || paid?.warnings)
      ? { eventId: input.eventId, reference: reviewSample?.reference || "" }
      : null,
  };
}
