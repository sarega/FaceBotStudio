import type { getEventState } from "./datetime";

const months = [
  "january jan มกราคม ม.ค.", "february feb กุมภาพันธ์ ก.พ.", "march mar มีนาคม มี.ค.",
  "april apr เมษายน เม.ย.", "may พฤษภาคม พ.ค.", "june jun มิถุนายน มิ.ย.",
  "july jul กรกฎาคม ก.ค.", "august aug สิงหาคม ส.ค.", "september sep sept กันยายน ก.ย.",
  "october oct ตุลาคม ต.ค.", "november nov พฤศจิกายน พ.ย.", "december dec ธันวาคม ธ.ค.",
];
const monthNumbers = new Map(months.flatMap((names, index) =>
  names.split(" ").map(name => [name.replace(/\./g, ""), index + 1] as const),
));
const monthPattern = "(" + months.join(" ").split(" ").map(name => name.replace(/\./g, "\\.")).join("|") + ")";
const yearPattern = "(?:(พ\\.?\\s*ศ\\.?|ค\\.?\\s*ศ\\.?|B\\.?E\\.?|A\\.?D\\.?)\\s*)?(\\d{4})(?!\\d)";
const dayFirst = new RegExp("(?<![\\d/])(\\d{1,2})(?:st|nd|rd|th)?\\s*" + monthPattern + "\\.?[,\\s]*" + yearPattern, "gi");
const monthFirst = new RegExp("(?<![a-z])" + monthPattern + "\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+" + yearPattern, "gi");
const weekdays = [
  ["Sunday", "อาทิตย์"], ["Monday", "จันทร์"], ["Tuesday", "อังคาร"],
  ["Wednesday", "พุธ"], ["Thursday", "พฤหัสบดี", "พฤหัส"], ["Friday", "ศุกร์"], ["Saturday", "เสาร์"],
];
const englishWeekdays = weekdays.map(([english]) => english).join("|");
const thaiWeekdays = weekdays.flatMap(([, ...thai]) => thai).join("|");
const weekdayName = "(?:\\b(" + englishWeekdays + ")\\b|วัน(" + thaiWeekdays + "))";
const weekdayBeforeDate = new RegExp(weekdayName + "(?:\\s*(?:ที่|,|the))?\\s*$", "i");
const weekdayAfterDate = new RegExp("^\\s*\\(\\s*" + weekdayName + "\\s*\\)", "i");

function calendarYear(value: string, era?: string) {
  const year = Number(value);
  return (era ? /^(พ|b)/i.test(era) : year >= 2443) ? year - 543 : year;
}

function monthNumber(name: string) {
  return monthNumbers.get(name.toLowerCase().replace(/\./g, "")) ?? 0;
}

function lookupDates(text: string) {
  const dates = new Map<string, { date: Date; statedWrongDays: Set<string> }>();
  const normalized = text.replace(/[๐-๙]/g, digit => String(digit.charCodeAt(0) - 0x0e50));
  const add = (match: RegExpMatchArray, year: number, month: number, day: number) => {
    if (year < 1900 || year > 2199 || month < 1 || month > 12 || day < 1 || day > 31) return;
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return;
    const key = date.toISOString().slice(0, 10);
    const entry = dates.get(key) ?? { date, statedWrongDays: new Set<string>() };
    const dateIndex = match.index ?? 0;
    const before = normalized.slice(Math.max(0, dateIndex - 40), dateIndex).match(weekdayBeforeDate);
    const endIndex = dateIndex + match[0].length;
    const after = normalized.slice(endIndex, endIndex + 40).match(weekdayAfterDate);
    for (const statedDay of [before, after]) {
      if (!statedDay) continue;
      const name = (statedDay[1] ?? statedDay[2]).toLowerCase();
      const index = weekdays.findIndex(names => names.some(dayName => dayName.toLowerCase() === name));
      if (index >= 0 && index !== date.getUTCDay()) entry.statedWrongDays.add(weekdays[index][0]);
    }
    dates.set(key, entry);
  };

  for (const match of normalized.matchAll(/(?<![\d/-])(\d{4})-(\d{2})-(\d{2})(?![\d/-])/g)) {
    add(match, Number(match[1]), Number(match[2]), Number(match[3]));
  }
  for (const match of normalized.matchAll(/(?<![\d/])(\d{1,2})\/(\d{1,2})\/(\d{4})(?![\d/])/g)) {
    const first = Number(match[1]);
    const second = Number(match[2]);
    const year = calendarYear(match[3]);
    if (first > 12 || first === second || Number(match[3]) >= 2443) add(match, year, second, first);
    else if (second > 12) add(match, year, first, second);
  }
  for (const match of normalized.matchAll(dayFirst)) {
    add(match, calendarYear(match[4], match[3]), monthNumber(match[2]), Number(match[1]));
  }
  for (const match of normalized.matchAll(monthFirst)) {
    add(match, calendarYear(match[4], match[3]), monthNumber(match[1]), Number(match[2]));
  }
  return dates;
}

export function answerCalendarWeekdayQuestion(message: string) {
  if (!/(?:ตรงกับ|ตก)วันอะไร|(?:ตรงกับ|ตก)วันไหน|what (?:day|weekday)(?: of the week)?/iu.test(message)) return null;
  if (!/[0-9๐-๙]/u.test(message)) return null;
  const thaiShortYear = new RegExp("(\\d{1,2}\\s*(?:" +
    months.flatMap(names => names.split(" ").filter(name => /[ก-๙]/u.test(name)))
      .map(name => name.replace(/\./g, "\\.")).join("|") + ")\\s*)(\\d{2})(?!\\d)", "gu");
  const normalized = message.replace(/[๐-๙]/g, digit => String(digit.charCodeAt(0) - 0x0e50))
    .replace(thaiShortYear, (_match, prefix: string, year: string) => prefix + "25" + year);
  const [date, ...others] = [...lookupDates(normalized).values()];
  if (!date || others.length) return "ขอวันที่และปีที่ต้องการตรวจให้ชัดอีกนิดครับ";
  const thai = /[ก-๙]/u.test(message);
  const label = new Intl.DateTimeFormat(thai ? "th-TH" : "en-GB", {
    timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(date.date);
  return thai ? label + " ครับ" : label + ".";
}

export function buildEventChatCalendar(
  event: ReturnType<typeof getEventState>,
  textSources: readonly string[],
) {
  const dateFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: event.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const weekday = new Intl.DateTimeFormat("en", { timeZone: "UTC", weekday: "long" });
  const localDate = (instant: Date) => {
    const parts = Object.fromEntries(dateFormatter.formatToParts(instant).map(part => [part.type, part.value]));
    return new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
  };
  const describe = (date: Date) => date.toISOString().slice(0, 10) + " (" + weekday.format(date) + ")";
  const today = localDate(event.now);
  const nearbyDates = ["Yesterday", "Today", "Tomorrow", "Day after tomorrow"].map((label, index) => {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() + index - 1);
    return label + ": " + describe(date);
  });
  const mentions = new Map<string, string>();
  const conflicts = new Set<string>();
  for (const source of textSources) {
    for (const [key, { date, statedWrongDays }] of lookupDates(source)) {
      if (mentions.size < 24) mentions.set(key, describe(date));
      for (const day of statedWrongDays) {
        if (conflicts.size < 12) conflicts.add(describe(date) + " was also described as " + day);
      }
    }
  }
  return [
    "Verified calendar facts (" + event.timeZone + ", Gregorian ISO dates):",
    ...nearbyDates,
    event.eventDate && "Configured event start: " + describe(localDate(event.eventDate)),
    event.eventEndDate && "Configured event end: " + describe(localDate(event.eventEndDate)),
    mentions.size > 0 && "Calendar weekdays for mentioned dates: " + [...mentions.values()].join(", "),
    conflicts.size > 0 && "Conflicting weekday labels detected: " + [...conflicts].join("; "),
  ].filter(Boolean).join("\n");
}
