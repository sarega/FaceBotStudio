type EventSettings = Record<string, unknown>;

export function isWalkIn(settings: EventSettings) {
  const description = [settings.context, settings.event_description, settings.event_recurring_schedule]
    .join("\n").replace(/<[^>]+>/gu, " ");
  return /(?:ไม่ต้อง|ไม่จำเป็นต้อง|ไม่ต้องทำการ|ไม่มีการ(?:เปิดรับ|รับ)?|ไม่ต้องมีการ|ไม่จำเป็นต้องทำการ)\s*(?:ลงทะเบียน|สมัครล่วงหน้า|จองล่วงหน้า)|no (?:prior |advance )?registration (?:is )?(?:required|needed)|registration (?:is )?not required|walk[- ]?ins? welcome/iu.test(description);
}

export function enquiryOnly(settings: EventSettings) {
  return settings.event_type === "campaign" || (settings.event_type === "recurring" && isWalkIn(settings));
}

const request = /ลงทะเบียน|จองที่|สมัคร(?:เข้า|ร่วม|กิจกรรม|งาน)|(?:ขอ|อยาก|ต้องการ)สมัคร|รหัสจอง|เลขทะเบียน|ขอ(?:โค้ด|รหัส|ตั๋ว)|\b(?:register(?:ed|ing)?|registration|sign up|book a seat|booking code)\b/iu;
const claim = /ลงทะเบียน|สมัครเรียบร้อย|จอง(?:ที่|สำเร็จ|เรียบร้อย)|ยืนยัน(?:สิทธิ|การจอง)|บันทึก(?:ชื่อ|ข้อมูล)|เพิ่มชื่อ|รหัส(?!ไปรษณีย์)|โค้ด|ตั๋ว|ส่ง.*(?:ชื่อ.*เบอร์|เบอร์.*ชื่อ)|\b(?:qr|ticket|code|registration|register(?:ed)?|booking|confirmed|sign up|reg[-_ ]?\d+)\b|[A-Z]{2,}[-_]\d{3,}/iu;

export function enquiryReply(settings: EventSettings, status: string, input: string, history: string[], output = "", tool = false) {
  if (!enquiryOnly(settings)) return;
  const followUp = history.some(text => request.test(text)) &&
    (/^[\p{L}\p{M}.'’-]+(?:\s+[\p{L}\p{M}.'’-]+){0,3}$/u.test(input.trim()) && !/มั้ย|ไหม|เดินทาง|แผนที่|วันไหน|ค่าใช้จ่าย|ราคา|เตรียม|สวัสดี|ที่ไหน|เมื่อไหร่|อย่างไร|กี่โมง|เวลา|สถานที่|ขอบคุณ|^(?:where|when|what|how|thanks)\b/iu.test(input)
      || /[0-9๐-๙][0-9๐-๙ -]{7,}|@/u.test(input));
  if (!tool && !request.test(input) && !followUp && !claim.test(output)) return;
  const thai = /[ก-๙]/u.test(input) || (!/[a-z]/iu.test(input) && /[ก-๙]/u.test(history.join(" ")));
  if (status !== "active") {
    return thai ? "ขณะนี้กิจกรรมนี้ไม่เปิดรับลงทะเบียนค่ะ" : "Registration is unavailable for this activity.";
  }
  if (isWalkIn(settings)) {
    return thai ? "กิจกรรมนี้ไม่ต้องลงทะเบียนล่วงหน้าค่ะ สามารถมาเข้าร่วมได้ตามวันและเวลาที่จัด โดยไม่ต้องใช้รหัสหรือตั๋วค่ะ"
      : "No registration is needed. You can come at the scheduled time without a code or ticket.";
  }
  return thai ? "ไม่ต้องลงทะเบียนผ่านแชตนี้ค่ะ ช่องทางนี้ใช้สอบถามข้อมูลกิจกรรมเท่านั้นและไม่มีการออกรหัสค่ะ"
    : "This chat is for enquiries only. It cannot register attendees or issue codes.";
}
