export type ScheduleException = {
  status: "cancelled" | "changed";
  date?: string;
  start?: string;
  end?: string;
};

export type EventSchedule = {
  weekday: number;
  start: string;
  end: string;
  exceptions: Record<string, ScheduleException>;
};

export type EventSession = {
  originalDate: string;
  date: string;
  start: string;
  end: string;
  status: "scheduled" | "cancelled" | "changed";
};

export const MAX_SCHEDULE_EXCEPTIONS = 500;

const validTime = (value: unknown): value is string =>
  typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);

export function isScheduleDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const instant = new Date(value + "T00:00:00Z");
  return Number.isFinite(+instant) && instant.toISOString().slice(0, 10) === value;
}

export function parseEventSchedule(raw: string): EventSchedule | null {
  try {
    const input = JSON.parse(raw);
    if (!input || !Number.isInteger(input.weekday) || input.weekday < 0 || input.weekday > 6 ||
      !validTime(input.start) || !validTime(input.end) || input.end <= input.start) return null;
    const exceptions: Record<string, ScheduleException> = {};
    const entries = Object.entries(input.exceptions ?? {});
    if (entries.length > MAX_SCHEDULE_EXCEPTIONS) return null;
    for (const [original, value] of entries) {
      if (!isScheduleDate(original) || !value || typeof value !== "object") return null;
      const item = value as ScheduleException;
      if (item.status === "cancelled") {
        exceptions[original] = { status: "cancelled" };
      } else if (item.status === "changed" && isScheduleDate(item.date) && validTime(item.start) &&
        validTime(item.end) && item.end > item.start) {
        exceptions[original] = { status: "changed", date: item.date, start: item.start, end: item.end };
      } else {
        return null;
      }
    }
    return { weekday: input.weekday, start: input.start, end: input.end, exceptions };
  } catch {
    return null;
  }
}

export function getEventSchedule(settings: { event_type?: string; event_schedule_json?: string }) {
  return settings.event_type === "campaign" || settings.event_type === "recurring"
    ? parseEventSchedule(settings.event_schedule_json || "")
    : null;
}

export function addScheduleDays(date: string, days: number) {
  const instant = new Date(date + "T00:00:00Z");
  instant.setUTCDate(instant.getUTCDate() + days);
  return instant.toISOString().slice(0, 10);
}

export function scheduleWeekday(date: string) {
  return new Date(date + "T00:00:00Z").getUTCDay();
}

export function getScheduleClock(now: Date, timeZone: string) {
  let formatter: Intl.DateTimeFormat;
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  };
  try {
    formatter = new Intl.DateTimeFormat("en-CA", { ...options, timeZone });
  } catch {
    formatter = new Intl.DateTimeFormat("en-CA", { ...options, timeZone: "Asia/Bangkok" });
  }
  const p = Object.fromEntries(formatter.formatToParts(now).map(part => [part.type, part.value]));
  return { date: [p.year, p.month, p.day].join("-"), time: p.hour + ":" + p.minute };
}

export function getEventSessions(schedule: EventSchedule, from: string, through: string): EventSession[] {
  const sessions: EventSession[] = [];
  const first = addScheduleDays(from, (schedule.weekday - scheduleWeekday(from) + 7) % 7);
  for (let date = first; date <= through; date = addScheduleDays(date, 7)) {
    if (!schedule.exceptions[date]) {
      sessions.push({ originalDate: date, date, start: schedule.start, end: schedule.end, status: "scheduled" });
    }
  }
  for (const [originalDate, item] of Object.entries(schedule.exceptions)) {
    const date = item.date ?? originalDate;
    if ((date >= from && date <= through) || (originalDate >= from && originalDate <= through)) {
      sessions.push({ originalDate, date, start: item.start ?? schedule.start, end: item.end ?? schedule.end, status: item.status });
    }
  }
  return sessions.sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
}

export function formatEventSession(session: EventSession, locale: string) {
  const label = new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", {
    timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(new Date(session.date + "T00:00:00Z"));
  return label + " · " + session.start + "–" + session.end;
}
