// One-session exception. Only read the participant link from this event's
// saved instructions. Never publish a meeting credential in source control.
const sessionName = "ฉลองวันสมาธิโลกกับสหจะโยคะ | รอบออนไลน์ทาง Zoom";
const end = Date.parse("2026-12-20T10:30:00+07:00");
const online = /zoom|ซูม|ออนไลน์|ออนไลน|online|รอบเช้า|พรุ่งนี้เช้า|เก้าโมง|(?:^|[^0-9])0?9\s*(?:โมง|[:.]00|น\.|am)|tomorrow morning|morning session/iu;
const onsite = /รอบบ่าย|ช่วงบ่าย|อโศก|ไทม์ส?\s*สแควร์|ที่งาน|พบกันที่|ออนไซต์|times square|afternoon|on[- ]?site|in person/iu;

export function meditationCandidate<T extends { id: string; name: string }>(
  candidates: T[], text: string, routedId?: string, now = Date.now(),
) {
  if (now >= end || !text.trim() || /^JAD108_CHANGE/.test(text)) return;
  const matches = candidates.filter(event => event.name.trim() === sessionName);
  if (matches.length !== 1) return;
  const target = matches[0];
  if (target.id === routedId) return target;
  if (onsite.test(text) || !online.test(text)) return;
  if (/^(?:ออนไลน์|online|ขอลิง[กค]์?ออนไลน์)(?:ค่ะ|ครับ|คะ)?[.!? ]*$/iu.test(text)) return target;
  if (/สมาธิ|สหจะ|meditat|zoom|ซูม|รอบออนไลน์|รอบเช้า|morning session|พรุ่งนี้เช้า|พรุ่งนี้.{0,8}(?:9|เก้า)|tomorrow morning/iu.test(text)) return target;
}

export function directMeditationSession(name: string, context: string, now = Date.now()) {
  return now < end && name.trim() === sessionName && context.includes("ไม่ต้องลงทะเบียน") &&
    context.includes("ส่งลิงก์เฉพาะ Messenger ส่วนตัว");
}

export function meditationMessengerReply(
  context: string, text: string, englishPage: boolean, selected: boolean, now = Date.now(),
) {
  if (!directMeditationSession(sessionName, context, now)) return;
  const links = context.match(/^https:\/\/us06web\.zoom\.us\/j\/\d+\?[^\s]+$/gmu);
  if (links?.length !== 1) return;
  const english = !/[ก-๙]/u.test(text) && (englishPage || /\b(?:how|online|join|meditation|register|link|tomorrow|please|morning)\b/iu.test(text));
  if (onsite.test(text) && !/zoom|ซูม|ออนไลน์|online/iu.test(text)) return;
  if (!selected && !online.test(text) &&
    !/สมัคร|ลงทะเบียน|สมาธิ|ลิง[กค]|เข้าร่วม|ขอเข้าห้อง|ยืนยัน|ถูกต้อง|สนใจ|[0-9๐-๙]{3}[- ]?[0-9๐-๙]{3}|@|register|sign up|join|link|confirm|meditat/iu.test(text)) return;
  const invitation = english
    ? "Join our online meditation on Sunday, 20 December, 9:00–10:30 a.m. Bangkok time. Tap the link below to join on Zoom."
    : "วันอาทิตย์ที่ 20 ธ.ค. เวลา 09:00–10:30 น. (เวลาไทย) กดลิงก์ด้านล่างเพื่อเข้าร่วม Zoom ได้เลยค่ะ";
  return invitation + "\n\n" + links[0];
}
