export const MESSENGER_EVENT_LABEL_MAX_LENGTH = 20;

export function normalizeMessengerEventLabel(value: string) {
  return value.replace(/\s+/g, " ").trim();
}
