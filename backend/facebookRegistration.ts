type ConversationMessage = {
  role: "user" | "model";
  parts: Array<{ text?: string }>;
};

const registrationIntent = /ลงทะเบียน|สมัคร|\b(?:register|registration|sign up)\b/iu;
const unrelatedIntent = /ยกเลิก|เปลี่ยนงาน|แก้ไข|ตรวจสอบ|เช็ก|เช็ค|ลงทะเบียนแล้วหรือ|ส่งตั๋ว|\b(?:cancel|switch|change|edit|status|check|look up|resend)\b/iu;
const confirmationPrompt = /ถูกต้อง|ขอทวน|ยืนยันข้อมูล|\b(?:confirm|correct)\b/iu;
const affirmative = /^(?:ถูกต้อง|ยืนยัน(?:ข้อมูล)?|ใช่|โอเค|yes|correct|confirmed)(?:\s*(?:ครับ|ค่ะ|คะ|please))?[.!ๆ\s]*$/iu;

function readContact(text: string) {
  // Normalize Thai digits while preserving the spelling of names.
  text = text.replace(/[๐-๙]/gu, (digit) => String(digit.charCodeAt(0) - "๐".charCodeAt(0)));
  const email = text.match(/[\w.%+-]+@[\w.-]+\.[a-z]{2,}/iu)?.[0] || "";
  const withoutEmail = email ? text.replace(email, " ") : text;
  const phone = withoutEmail.match(/(?<!\d)(?:0|\+66[ -]?)(?:[ -]?\d){8,9}(?!\d)/u)?.[0];
  if (!phone) return null;
  const name = withoutEmail.replace(phone, " ")
    .replace(/[（(][\p{L}\p{M} ]{1,40}[)）]/gu, " ")
    .replace(/(?:ชื่อ[ -–]?นามสกุล|ชื่อจริง|นามสกุล|ชื่อ|เบอร์โทร(?:ศัพท์)?|โทรศัพท์|อีเมล|full name|first name|last name|phone|email)\s*[:：]\s*/giu, " ")
    .replace(/\s+/gu, " ")
    .trim();
  const match = name.match(/^([\p{L}\p{M}][\p{L}\p{M}'’-]*) ([\p{L}\p{M}][\p{L}\p{M}'’-]*)$/u);
  if (!match) return null;
  return { first_name: match[1], last_name: match[2], phone: phone.replace(/[ -]/g, ""), email: email || undefined };
}

export function readFacebookRegistrationSubmission(input: string, history: ConversationMessage[]) {
  if (unrelatedIntent.test(input)) return null;
  const recent = history.slice(-8).map(({ role, parts }) => ({
    role,
    text: parts.map((part) => part.text || "").join(" "),
  })).reverse();
  const lastPrompt = recent.find((turn) => turn.role === "model")?.text || "";
  if (!registrationIntent.test(lastPrompt) || unrelatedIntent.test(lastPrompt)
    || !/ชื่อ|\bname\b/iu.test(lastPrompt)
    || !/เบอร์|โทรศัพท์|\bphone\b/iu.test(lastPrompt)) return null;
  const lastIntent = recent.find((turn) => turn.role === "user"
    && (registrationIntent.test(turn.text) || unrelatedIntent.test(turn.text)));
  if (!lastIntent || unrelatedIntent.test(lastIntent.text)) return null;

  if (affirmative.test(input.trim()) && confirmationPrompt.test(lastPrompt)) {
    const previousContact = recent.find((turn) => turn.role === "user");
    return previousContact ? readContact(previousContact.text) : null;
  }
  return readContact(input);
}
