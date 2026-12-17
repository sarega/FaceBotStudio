import { MESSENGER_EVENT_LABEL_MAX_LENGTH, normalizeMessengerEventLabel } from "../src/lib/messengerEventLabel";

export type EventSelectionCandidate = {
  id: string;
  name: string;
  messengerLabel?: string;
  venueName?: string;
};

const CHANGE_EVENT_COMMANDS = new Set([
  "change event",
  "switch event",
  "choose event",
  "events",
  "เปลี่ยนงาน",
  "เลือกงาน",
  "เปลี่ยนอีเวนต์",
  "เลือกอีเวนต์",
]);

function normalize(value: unknown) {
  return normalizeMessengerEventLabel(String(value || "").normalize("NFKC")).toLocaleLowerCase();
}

const eventWords = new Intl.Segmenter("th", { granularity: "word" });
const genericWords = new Set([
  "งาน", "อีเวนต์", "กิจกรรม", "โครงการ", "สมาธิ", "สหจะ", "โยคะ", "สัมมนา", "อบรม", "ฟรี", "เรียน",
  "ผู้เริ่มต้น", "เบื้องต้น", "ลงทะเบียน", "ต้องการ", "สนใจ", "จังหวัด", "อำเภอ", "โรงแรม", "รีสอร์ท",
  "สถานที่", "ห้องประชุม", "ศูนย์", "ศูนย์การค้า", "สวัสดี", "ขอบคุณ", "ที่ไหน", "อย่างไร", "เท่าไหร่", "บุรี",
  "ที่", "และ", "สำหรับ", "ผู้", "เริ่ม", "ต้น", "จาก", "แบบ", "ของ", "แห่ง", "ประเทศไทย",
  "event", "events", "the", "for", "and", "free", "hotel", "resort", "meditation", "sahaja", "yoga",
  "workshop", "seminar", "conference", "beginner", "beginners", "register", "registration", "information", "details",
  "paid", "price", "prices", "payment", "ticket", "tickets", "book", "booking",
]);

function selectionWords(value: string) {
  return Array.from(eventWords.segment(value), part => part.isWordLike ? part.segment.replace(/ฯ$/u, "") : "")
    .filter(word => (word.match(/\p{L}/gu)?.length ?? 0) >= 3 &&
      /^\p{L}[\p{L}\p{M}]+$/u.test(word) && !genericWords.has(word));
}

function withoutPoliteness(text: string) {
  return normalize(text).replace(/\s*(?:นะครับ|นะคะ|ค่ะ|ครับ|คะ)[.!?]?$/u, "").trim();
}

function namedEventMatches(text: string, candidates: EventSelectionCandidate[]) {
  const normalized = withoutPoliteness(text);
  const exact = candidates.filter(event =>
    normalize(event.name) === normalized || (event.messengerLabel && normalize(event.messengerLabel) === normalized));
  if (exact.length || !normalized) return exact;
  const words = new Set(selectionWords(normalized));
  return candidates.filter(event =>
    [event.messengerLabel, event.name, event.venueName].some(value => {
      const name = normalize(value);
      return (name.length >= 4 && normalized.includes(name) && /[\u0e00-\u0e7f]/u.test(name))
        || selectionWords(name).some(word => words.has(word) ||
          (word.length >= 4 && /[\u0e00-\u0e7f]/u.test(word) && normalized.includes(word)));
    }));
}

function asksAboutEvent(text: string) {
  return /ลงทะเบียน|ขอ(?:เปลี่ยนมาลง|ลง)|(?:ขอ)?(?:เปลี่ยน|สลับ)\s*(?:ไป|มา)\s*(?:ที่|งาน)?|จอง(?:ที่|ตั๋ว|บัตร)|สมัคร|(?:ขอ(?:ทราบ|รู้)?|ถาม|สอบถาม|ดู)\s*รายละเอียด|(?:วัน|เวลา|สถานที่)จัด|จัดที่|ที่ไหน|วันไหน|กี่โมง|เมื่อไหร่|เมื่อไร|เดินทาง|แผนที่|กี่คน|ราคา|ค่า(?:เข้า|สมัคร|ใช้จ่าย|ลงทะเบียน)|ตั๋ว|ซื้อบัตร|ที่นั่ง|ชำระ|จ่ายเงิน|เข้างาน|งานไหน|งานอะไร|มีงาน|เข้าร่วม|อยากไป|สนใจงาน|\b(?:register|registration|book|booking|tickets?|admission|prices?|cost|fees?|venue|schedule|map|directions|parking|where|when|which event|what events?|what time|seats?|pay|payment|attend|join)\b/i.test(text);
}

function isStandaloneEventReference(text: string, event: EventSelectionCandidate) {
  const reference = withoutPoliteness(text);
  const short = reference.replace(/^(?:เลือก|งาน|ที่)\s*/u, "");
  return [event.messengerLabel, event.name, event.venueName].some(value => {
    const name = normalize(value);
    return name === reference || selectionWords(name).includes(short);
  });
}

export function isChangeEventCommand(text: string) {
  return CHANGE_EVENT_COMMANDS.has(normalize(text));
}

export function matchEventSelection(text: string, candidates: EventSelectionCandidate[]) {
  const normalized = normalize(text);
  const number = readEventSelectionNumber(text);
  if (number !== undefined) return candidates[number - 1];
  const matches = namedEventMatches(normalized, candidates);
  return matches.length === 1 ? matches[0] : undefined;
}

export function readEventSelectionNumber(text: string) {
  const normalized = normalize(text).replace(/[๐-๙]/g, digit => String(digit.charCodeAt(0) - 0x0E50));
  const match = /^(?:(?:ขอ)?(?:เลือก|เอา)\s*)?(?:(?:event|งาน|อีเวนต์|ข้อ|อัน|หมายเลข|เบอร์|option)\s*(?:ที่\s*)?)?#?\s*(\d+|หนึ่ง|สอง|สาม|สี่|ห้า)\s*(?:ค่ะ|คะ|ครับ|จ้า)?[.)!]?$/u.exec(normalized);
  if (!match) return;
  const thaiNumbers = ["หนึ่ง", "สอง", "สาม", "สี่", "ห้า"];
  return /^\d+$/.test(match[1]) ? Number(match[1]) : thaiNumbers.indexOf(match[1]) + 1;
}

export type PendingEventMenu = {
  eventIds: string[];
  request: string;
  expiresAt: number;
  token?: string;
  previousEventId?: string;
};

const EVENT_QUICK_REPLY = /^JAD108_EVENT:([a-f0-9-]{36}):(\d+)$/;
export const CHANGE_EVENT_QUICK_REPLY = "JAD108_CHANGE_EVENT";

export type EventQuickReply = { content_type: "text"; title: string; payload: string };

export function buildEventQuickReplies(candidates: EventSelectionCandidate[], token: string): EventQuickReply[] {
  return candidates.slice(0, 13).map((event, index) => {
    const label = event.messengerLabel || `${index + 1}. ${normalizeMessengerEventLabel(event.name)}`;
    const fitted = label.length > MESSENGER_EVENT_LABEL_MAX_LENGTH
      ? label.slice(0, MESSENGER_EVENT_LABEL_MAX_LENGTH - 1).replace(/[\uD800-\uDBFF]$/, "") + "…"
      : label;
    return {
      content_type: "text",
      title: fitted,
      payload: `JAD108_EVENT:${token}:${index + 1}`,
    };
  });
}

export function buildChangeEventQuickReplies(customerMessage: string): EventQuickReply[] {
  const thai = ["th", "mixed"].includes(detectSelectionLanguage(customerMessage));
  return [{ content_type: "text", title: thai ? "เปลี่ยนงาน" : "Change event", payload: CHANGE_EVENT_QUICK_REPLY }];
}

export function getFacebookEventQuickReplyText(message: { quick_reply?: { payload?: unknown } } | undefined) {
  const payload = message?.quick_reply?.payload;
  return typeof payload === "string" && (payload === CHANGE_EVENT_QUICK_REPLY || EVENT_QUICK_REPLY.test(payload))
    ? payload : undefined;
}

export function readPendingEventMenu(raw: string | null, now = Date.now()): PendingEventMenu | undefined {
  if (!raw) return;
  try {
    const menu = JSON.parse(raw) as PendingEventMenu;
    if (Array.isArray(menu.eventIds) && menu.eventIds.every(id => typeof id === "string") &&
      typeof menu.request === "string" && Number.isFinite(menu.expiresAt) && menu.expiresAt > now) return menu;
  } catch {
    return;
  }
}

export function resolveEventMenuTurn(
  text: string,
  candidates: EventSelectionCandidate[],
  stored?: { event_id: string; menu_json: string | null },
) {
  const savedMenu = readPendingEventMenu(stored?.menu_json ?? null, 0);
  const menu = savedMenu && savedMenu.expiresAt > Date.now() ? savedMenu : undefined;
  const button = EVENT_QUICK_REPLY.exec(text);
  const number = button ? Number(button[2]) : readEventSelectionNumber(text);
  const selectedId = stored?.menu_json ? savedMenu?.previousEventId : stored?.event_id;
  const selected = candidates.find(event => event.id === selectedId);
  const change = text === CHANGE_EVENT_QUICK_REPLY || isChangeEventCommand(text);
  if (button && button[1] !== menu?.token) {
    if (selected && !menu) return { kind: "ignore" } as const;
    return menu ? { kind: "clarify", request: menu.request } as const : { kind: "menu", request: "" } as const;
  }
  if (candidates.length === 1 && !stored?.menu_json && !change) {
    return { kind: "continue", eventId: candidates[0].id } as const;
  }
  if (change) return selected
    ? { kind: "alternatives", eventIds: candidates.map(event => event.id), previousEventId: selected.id } as const
    : { kind: "menu", request: "" } as const;
  const wantsAnother = /^(?:(?:งั้น|ถ้าอย่างนั้น)\s*)?(?:ขอ(?:เลือก|ไป|ลงทะเบียน)?|เอา|เปลี่ยน(?:ไป|เป็น)?|สลับ(?:ไป|เป็น)?)\s*(?:อีก)?(?:งาน|ที่|กิจกรรม)(?:อื่น)?\s*(?:แทน|ได้ไหม)?$|^(?:(?:then|actually)\s+)?(?:the other|another|a different)\s+event(?:\s+instead)?[.!?]?$/iu;
  if (selected && wantsAnother.test(withoutPoliteness(text))) {
    const alternatives = candidates.filter(event => event.id !== selected.id);
    if (alternatives.length === 1) return { kind: "chosen", event: alternatives[0], request: menu?.request ?? "" } as const;
    if (alternatives.length > 1) return { kind: "alternatives", eventIds: alternatives.map(event => event.id), previousEventId: selected.id } as const;
    if (!menu) return { kind: "menu", request: "" } as const;
  }
  if (!selected && number === undefined && /คืออะไร|คืออะไรบ้าง|^what is /iu.test(text)) return { kind: "general" } as const;
  const asks = number === undefined && (asksAboutEvent(text) || feeQuestion.test(text));
  const matches = number === undefined ? namedEventMatches(text, candidates)
    : candidates.filter(event => event.id === menu?.eventIds[number - 1]);
  if (matches.length === 1) {
    if (selected?.id === matches[0].id && (!menu || asks || (!button && number === undefined && !isStandaloneEventReference(text, selected)))) {
      return { kind: "continue", eventId: selected.id } as const;
    }
    if (selected && !asks && number === undefined && !isStandaloneEventReference(text, matches[0])) {
      return { kind: "continue", eventId: selected.id } as const;
    }
    return { kind: "chosen", event: matches[0], request: asks ? text.slice(0, 8000) : menu?.request ?? "" } as const;
  }
  if (selected && savedMenu && number !== undefined && (!menu || menu.eventIds[number - 1] && !matches.length)) {
    const options = candidates.filter(event => event.id !== selected.id || savedMenu.eventIds.includes(event.id));
    return { kind: "alternatives", eventIds: (options.length ? options : candidates).map(event => event.id), previousEventId: selected.id } as const;
  }
  if (menu && number !== undefined && !matches.length) {
    if (menu.eventIds[number - 1]) return { kind: "menu", request: menu.request } as const;
    return { kind: "clarify", request: menu.request } as const;
  }
  const needsEvent = asks || matches.length > 1 || number !== undefined;
  if (selected && !(matches.length === 0 && needsEvent && number === undefined && /(?:งานไหน|งานอะไร|มีงาน|which event|what events?)/i.test(text))) {
    return { kind: "continue", eventId: selected.id } as const;
  }
  // Only actions need an event before we can help. Questions can span events.
  const question = feeQuestion.test(text) || /[?？]|ไหม|มั้ย|อย่างไร|ยังไง|คืออะไร|ที่ไหน|เมื่อไร|เมื่อไหร่|วันไหน|กี่โมง|งานไหน|งานอะไร|มีงาน|รายละเอียด|\b(?:how|what|where|when|which|why|is|are|does|do|can)\b/iu.test(text);
  const action = /ลงทะเบียน|สมัคร|จอง|ซื้อบัตร|ชำระ|ยกเลิก|ตรวจสอบตั๋ว|\b(?:register|book|cancel|buy|payment)\b/iu.test(text);
  if (number === undefined && (question || (asks && !action))) return { kind: "general" } as const;
  if (!needsEvent) return { kind: "general" } as const;
  const request = asks ? text.slice(0, 8000) : menu?.request ?? "";
  return menu ? { kind: "clarify", request } as const : { kind: "menu", request } as const;
}

export type SelectionLanguage = "th" | "en" | "ja" | "zh" | "ko" | "es" | "fr" | "mixed";

/** Use only explicit script/word evidence; neutral event numbers get a bilingual fallback. */
export function detectSelectionLanguage(message: string): SelectionLanguage {
  const text = String(message || "").trim();
  if (/[\u0E00-\u0E7F]/u.test(text)) return "th";
  if (/[\u3040-\u30FF]/u.test(text)) return "ja";
  if (/[\uAC00-\uD7AF]/u.test(text)) return "ko";
  if (/[\u3400-\u9FFF]/u.test(text)) return "zh";
  if (/\b(?:hola|evento|eventos|cambiar|elegir|seleccionar|quiero|gracias)\b/i.test(text)) return "es";
  if (/\b(?:bonjour|événement|évènements|choisir|changer|merci)\b/i.test(text)) return "fr";
  if (/[a-z]/i.test(text)) return "en";
  return "mixed";
}

const SELECTION_COPY: Record<SelectionLanguage, [string, string, string]> = {
  th: ["กรุณาเลือกงานที่ต้องการสอบถาม", "ตอบเป็นหมายเลขหรือชื่องาน", "เลือก {event} แล้ว กรุณาส่งคำถามได้เลย"],
  en: ["Please choose the event you want to ask about.", "Reply with the number or event name.", "{event} selected. Please send your question."],
  ja: ["お問い合わせのイベントを選択してください。", "番号またはイベント名で返信してください。", "{event} を選択しました。ご質問をどうぞ。"],
  zh: ["请选择您要咨询的活动。", "请回复编号或活动名称。", "已选择 {event}，请发送您的问题。"],
  ko: ["문의하실 행사를 선택해 주세요.", "번호 또는 행사 이름으로 답장해 주세요.", "{event} 선택 완료. 질문을 보내 주세요."],
  es: ["Elija el evento sobre el que desea consultar.", "Responda con el número o el nombre del evento.", "Ha seleccionado {event}. Envíe su pregunta."],
  fr: ["Veuillez choisir l’événement concerné.", "Répondez avec le numéro ou le nom de l’événement.", "Vous avez sélectionné {event}. Posez votre question."],
  mixed: ["กรุณาเลือกงานที่ต้องการสอบถาม\nPlease choose the event you want to ask about.", "ตอบเป็นหมายเลขหรือชื่องาน • Reply with the number or event name.", "เลือก {event} แล้ว กรุณาส่งคำถามได้เลย\n{event} selected. Please send your question."],
};

export function buildEventSelectionPrompt(candidates: EventSelectionCandidate[], customerMessage = "") {
  const choices = candidates.map((event, index) => `${index + 1}. ${event.messengerLabel || event.name}`).join("\n");
  const copy = SELECTION_COPY[detectSelectionLanguage(customerMessage)];
  return [copy[0], "", choices, "", copy[1]].join("\n");
}

export function buildEventSelectionHint(customerMessage: string) {
  const language = detectSelectionLanguage(customerMessage);
  if (language === "th" || language === "mixed") {
    return "หมายถึงงานไหนคะ พิมพ์ชื่อสั้น ๆ หรือหมายเลขจากรายการด้านบนได้เลยค่ะ";
  }
  return SELECTION_COPY[language][1];
}

export function buildGeneralMessengerReply(customerMessage: string) {
  const thai = ["th", "mixed"].includes(detectSelectionLanguage(customerMessage));
  if (/^(?:ขอบคุณ(?:มาก)?(?:ค่ะ|ครับ)?|thanks|thank you)[.!\s]*$/iu.test(normalize(customerMessage))) {
    return thai ? "ยินดีค่ะ" : "You’re welcome!";
  }
  return thai ? "สวัสดีค่ะ มีอะไรให้ช่วยไหมคะ" : "Hi! How can I help?";
}

export function buildEventSelectedMessage(eventName: string, customerMessage = "") {
  return SELECTION_COPY[detectSelectionLanguage(customerMessage)][2].replaceAll("{event}", eventName);
}

export const feeQuestion = /ค่า(?:เข้า|สมัคร|ใช้จ่าย|เรียน|คอร์ส|ลงทะเบียน|ธรรมเนียม)|ราคา|เสียเงิน|ฟรี|ต้องจ่าย|กี่บาท|\b(?:costs?|fees?|prices?|free|how much|pay)\b/iu;

export function optionalEventList(events: EventSelectionCandidate[], text: string) {
  const thai = ["th", "mixed"].includes(detectSelectionLanguage(text));
  return [thai ? "ช่วงนี้มีกิจกรรมที่น่าสนใจค่ะ" : "Here’s what’s coming up:",
    ...events.map((event, index) => `${index + 1}. ${event.messengerLabel || event.name}`),
    thai ? "ถามต่อได้เลยนะคะ หรือบอกชื่องานที่สนใจได้ค่ะ" : "Feel free to ask more or mention an event by name.",
  ].join("\n");
}

export function sharedFeeAnswer(text: string, facts: { description: string; paid: boolean }[]) {
  if (!feeQuestion.test(text) || !facts.length || /และ|แล้ว|ที่ไหน|กี่โมง|คืออะไร|วันไหน|ลงทะเบียนยังไง|\b(?:and|where|when|what time)\b/iu.test(text)) return;
  const free = facts.every(({ description, paid }) => !paid &&
    /ไม่มีค่าใช้จ่าย|ไม่เสียค่าใช้จ่าย|(?:เรียน|เข้าร่วม|เข้าชม|เข้าอบรม|ฝึกสมาธิ)\s*ฟรี|\bfree (?:admission|entry|of charge)|\bno (?:admission )?fee/iu.test(description)
    && !/\d[\d,.]*\s*(?:บาท|฿|THB)|มีค่าธรรมเนียม|ยกเว้น|เฉพาะ|ไม่ฟรี|ไม่สามารถ|only|except|not free/iu.test(description));
  if (!free) return;
  return ["th", "mixed"].includes(detectSelectionLanguage(text))
    ? "กิจกรรมที่เปิดอยู่ตอนนี้เข้าร่วมได้โดยไม่มีค่าใช้จ่ายค่ะ" : "All current activities are free to attend.";
}
