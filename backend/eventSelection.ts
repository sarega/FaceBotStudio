import { MESSENGER_EVENT_LABEL_MAX_LENGTH, normalizeMessengerEventLabel } from "../src/lib/messengerEventLabel";

export type EventSelectionCandidate = {
  id: string;
  name: string;
  messengerLabel?: string;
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
  return String(value || "").normalize("NFKC").trim().toLocaleLowerCase();
}

export function isChangeEventCommand(text: string) {
  return CHANGE_EVENT_COMMANDS.has(normalize(text));
}

export function matchEventSelection(text: string, candidates: EventSelectionCandidate[]) {
  const normalized = normalize(text);
  const number = readEventSelectionNumber(text);
  if (number !== undefined) return candidates[number - 1];
  const matches = candidates.filter(event =>
    normalize(event.name) === normalized || (event.messengerLabel && normalize(event.messengerLabel) === normalized));
  return matches.length === 1 ? matches[0] : undefined;
}

export function readEventSelectionNumber(text: string) {
  const normalized = normalize(text).replace(/[๐-๙]/g, digit => String(digit.charCodeAt(0) - 0x0E50));
  const match = /^(?:(?:เลือก\s*)?(?:event|งาน|อีเวนต์|ข้อ|หมายเลข|เบอร์|option)\s*(?:ที่\s*)?)?#?\s*(\d+)\s*(?:ค่ะ|คะ|ครับ|จ้า)?[.)!]?$/u.exec(normalized);
  return match ? Number(match[1]) : undefined;
}

export type PendingEventMenu = {
  eventIds: string[];
  request: string;
  expiresAt: number;
  token?: string;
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
  const menu = readPendingEventMenu(stored?.menu_json ?? null);
  const button = EVENT_QUICK_REPLY.exec(text);
  const number = button ? Number(button[2]) : readEventSelectionNumber(text);
  const selected = stored && !stored.menu_json && candidates.find(event => event.id === stored.event_id);
  const change = text === CHANGE_EVENT_QUICK_REPLY || isChangeEventCommand(text);
  if (button && button[1] !== menu?.token) {
    return selected ? { kind: "ignore" } as const : { kind: "menu", request: menu?.request ?? "" } as const;
  }
  if (candidates.length === 1 && !stored?.menu_json && !change) {
    return { kind: "continue", eventId: candidates[0].id } as const;
  }
  const chosenId = number !== undefined ? menu?.eventIds[number - 1] : undefined;
  const chosen = !change && (number === undefined
    ? matchEventSelection(text, candidates)
    : candidates.find(event => event.id === chosenId));
  if (chosen) return { kind: "chosen", event: chosen, request: menu?.request ?? "" } as const;
  if (selected && !change) return { kind: "continue", eventId: selected.id } as const;
  const request = change ? "" : menu?.request || (number === undefined ? text.slice(0, 8000) : "");
  return { kind: "menu", request } as const;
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

export function buildEventSelectedMessage(eventName: string, customerMessage = "") {
  return SELECTION_COPY[detectSelectionLanguage(customerMessage)][2].replaceAll("{event}", eventName);
}
