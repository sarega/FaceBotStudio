import { addScheduleDays, formatEventSession, getEventSchedule, getEventSessions, getScheduleClock, type EventSession } from "../src/lib/eventSchedule";
import { normalizeTimeZone } from "./datetime";

function readSessions(settings: Record<string, string>, now: Date) {
  const schedule = getEventSchedule(settings);
  if (!schedule) return null;
  const timeZone = normalizeTimeZone(settings.event_timezone);
  const clock = getScheduleClock(now, timeZone);
  const from = addScheduleDays(clock.date, -7);
  const through = addScheduleDays(clock.date, 56);
  const sessions = getEventSessions(schedule, from, through).filter(session => {
    const start = session.date + "T" + session.start;
    const end = session.date + "T" + session.end;
    return (!settings.event_date || end >= settings.event_date) &&
      (!settings.event_end_date || start <= settings.event_end_date);
  });
  const next = sessions.find(session => session.status !== "cancelled" && session.date <= through &&
    (session.date > clock.date || (session.date === clock.date && session.end > clock.time)));
  return { sessions, next, clock, from, through, timeZone };
}

const originalLabel = (session: EventSession, locale: string) =>
  formatEventSession({ ...session, date: session.originalDate }, locale).split(" · ")[0];

export function describePublicSchedule(settings: Record<string, string>, locale: string, now = new Date()) {
  const result = readSessions(settings, now);
  if (!result) return null;
  const thai = locale === "th";
  const notices = result.sessions
    .filter(session => session.status !== "scheduled" && (
      session.originalDate >= result.clock.date && session.originalDate <= addScheduleDays(result.clock.date, 28) ||
      session.status === "changed" && session.date >= result.clock.date && session.date <= addScheduleDays(result.clock.date, 28)
    ))
    .map(session => session.status === "cancelled"
      ? (thai ? "งดรอบ " : "Cancelled: ") + originalLabel(session, locale)
      : (thai ? "เปลี่ยนรอบ " : "Changed: ") + originalLabel(session, locale) + " → " + formatEventSession(session, locale));
  return {
    label: result.next
      ? (thai ? "รอบถัดไป " : "Next session: ") + formatEventSession(result.next, locale)
      : (thai ? "ยังไม่มีรอบใน 8 สัปดาห์ข้างหน้า" : "No session in the next 8 weeks"),
    notices,
  };
}

export function buildEventScheduleFacts(settings: Record<string, string>, now: Date) {
  const result = readSessions(settings, now);
  if (!result) return "";
  const rows = result.sessions.map(session => {
    const current = formatEventSession(session, "en");
    if (session.status === "cancelled") return "Cancelled: " + originalLabel(session, "en");
    if (session.status === "changed") return "Changed: original " + originalLabel(session, "en") + " → " + current;
    return "Scheduled: " + current;
  });
  return [
    "Authoritative session calendar for this event (" + result.timeZone + ", " + result.from + " through " + result.through + ").",
    "Next session: " + (result.next ? formatEventSession(result.next, "en") : "none in this window"),
    ...rows,
    "Use these sessions and exceptions over free text, generic weekly rules and earlier replies. A cancelled or moved original slot does not take place. If asked about dates outside this calendar window, say the schedule for that date cannot be confirmed.",
  ].join("\n");
}
