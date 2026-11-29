export type AdminAgentReadAction = "get_event_overview" | "count_registrations" | "list_registrations";
export type VerifiedAgentEventFocus = { eventId: string | null; selectedEventId: string };

export function inferAdminAgentEventQuestion(message: string) {
  const text = message.trim().toLowerCase();
  if (/^(?:แก้|เปลี่ยน|ตั้ง|ส่ง|ยกเลิก|update|set |cancel |send )/u.test(text)) return null;
  if (/(?:อีเวนต์|งาน)(?:ที่จัด)?(?:ใน)?ปัจจุบัน|(?:งาน|อีเวนต์)ที่(?:กำลังจัด|จัดอยู่ตอนนี้)|current event|event happening now/iu.test(text)) return "current";
  if (/^(?:แล้ว)?(?:งาน(?:นี้)?|อีเวนต์(?:นี้)?)?(?:จัด)?(?:ผ่านไปแล้ว|จบแล้ว|สิ้นสุดแล้ว)(?:หรือยัง|หรือไม่|ใช่ไหม|ไหม|รึยัง)?(?:ครับ|ค่ะ|คะ)?[?!.\s]*$/u.test(text) ||
      /^(?:(?:has|did) (?:this event|the event|it) (?:end|ended|finish|finished)|is (?:this event|the event|it) over)[?!.\s]*$/iu.test(text)) return "status";
  return null;
}

export function inferAdminAgentReadFollowup(message: string): AdminAgentReadAction | null {
  const text = message.trim().toLowerCase().replace(/[?!.？]+$/g, "").replace(/(?:\s*(?:ครับ|ค่ะ|คะ|หน่อย))+\s*$/u, "").trim();
  if (/^(?:(?:แล้ว)?(?:งาน(?:นี้)?|อีเวนต์(?:นี้)?|จัดงาน)?(?:จัด)?(?:วันไหน|วันที่เท่าไหร่|วันที่อะไร|เมื่อไหร่|เมื่อไร|กี่โมง|ที่ไหน)|ขอรายละเอียด(?:งานนี้|อีเวนต์นี้)?|(?:when|where) is (?:it|the event|this event)(?: held)?|event (?:date|time|venue))$/u.test(text)) {
    return "get_event_overview";
  }
  if (/^(?:(?:มี)?(?:คน|ผู้)(?:ลงทะเบียน|สมัคร)(?:แล้ว)?(?:กี่คน|กี่ราย|เท่าไหร่|เท่าไร)|(?:นับ|ขอ|สรุป)จำนวน(?:คน|ผู้)?ลงทะเบียน(?:ทั้งหมด)?|how many (?:people registered|registrations|attendees))$/u.test(text)) {
    return "count_registrations";
  }
  if (/^(?:(?:มี)?ใคร(?:ลงทะเบียน|สมัคร)(?:แล้ว|ไปแล้ว)?(?:บ้าง)?|(?:ขอ|ดู|แสดง)รายชื่อ(?:ผู้|คน)?(?:ลงทะเบียน|สมัคร)(?:ทั้งหมด)?|(?:who has registered|list (?:the )?(?:attendees|registrations)))$/u.test(text)) {
    return "list_registrations";
  }
  return null;
}

export function adminAgentVerifiedTarget(selectedEventId: string, focus?: VerifiedAgentEventFocus) {
  return focus?.selectedEventId === selectedEventId ? focus.eventId : selectedEventId;
}

export function adminAgentUnavailableReply(message: string) {
  const text = message.trim();
  const english = !/[\u0e00-\u0e7f]/u.test(text) && /[a-z]/i.test(text);
  if (/^(?:hi|hello|hey|สวัสดี(?:ครับ|ค่ะ|คะ)?)\s*[!.]*$/iu.test(text)) {
    return english
      ? "Hello. Which event or registration would you like me to check?"
      : "สวัสดีครับ พี่ต้องการให้ผมตรวจอีเวนต์หรือรายการลงทะเบียนไหนครับ";
  }
  return english
    ? "I couldn't verify an answer from Meetrix. Share the event name or ID, and which detail you'd like me to check."
    : "ผมยังตรวจคำตอบจากข้อมูลใน Meetrix ไม่ได้ครับ ลองระบุชื่อหรือรหัสอีเวนต์และข้อมูลที่ต้องการตรวจ";
}
