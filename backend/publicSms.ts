const sms = /sms|เอสเอ็มเอส|ข้อความทางมือถือ|ข้อความทางโทรศัพท์|text messages?/iu;
const offer = /ยินยอม|ต้องการ|สนใจ|สะดวก|ประสงค์|อนุญาต|ตกลง|รับ.*(?:ไหม|มั้ย|หรือไม่|หรือเปล่า)|would you|do you|opt[ -]?in|consent|sign up|\?/iu;

export function filterSmsOffer(reply: string, enabled: boolean, input: string, ids: string[]) {
  if (enabled || !sms.test(reply)) return reply;
  const lines = reply.split(/\n/).map(line => line
    .split(/(?<=ค่ะ|ครับ|[.!?])\s+(?=(?:คุณ|ท่าน|ต้องการ|สนใจ|ยินยอม|รับ|สะดวก|ประสงค์|would you|do you))|(?<=[.!?])\s+|(?<=ค่ะ|ครับ)(?=คุณ|ท่าน|ต้องการ|สนใจ|ยินยอม|รับ)/iu)
    .filter(part => !sms.test(part) || !offer.test(part))
    .join(" "));
  const cleaned = lines.join("\n").trim();
  if (cleaned === reply) return reply;
  const thai = /[ก-๙]/u.test(input + reply);
  if (ids.length && ids.some(id => !cleaned.includes(id))) {
    return (thai ? "ลงทะเบียนสำเร็จค่ะ เลขลงทะเบียน " : "Registration confirmed. ID: ") + ids.join(", ");
  }
  return cleaned || (thai ? "ขณะนี้ไม่มีบริการแจ้งเตือนทาง SMS ค่ะ" : "SMS reminders are unavailable.");
}

export function smsConsentQuestion(enabled: boolean, thai: boolean) {
  if (!enabled) return "";
  return thai ? "\nยินยอมรับข้อความ SMS เกี่ยวกับอีเวนต์นี้ไหมคะ?" : "\nDo you agree to receive SMS updates about this event?";
}
