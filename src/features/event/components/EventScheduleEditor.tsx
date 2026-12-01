import { useAdminCopy, useAdminLanguage } from "../../../lib/adminWorkspaceCopy";
import { useState } from "react";
import { formatEventSession, getEventSessions, getScheduleClock, addScheduleDays, isScheduleDate, MAX_SCHEDULE_EXCEPTIONS, scheduleWeekday, type EventSchedule, type ScheduleException } from "../../../lib/eventSchedule";

const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const defaultSchedule: EventSchedule = { weekday: 0, start: "14:00", end: "16:30", exceptions: {} };
const inputClass = "block rounded-lg border p-2 text-sm";

function readScheduleDraft(raw: string): EventSchedule | null {
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && parsed.exceptions && Number.isInteger(parsed.weekday) ? parsed : null;
  } catch {
    return null;
  }
}

export function EventScheduleEditor({ raw, timezone, onChange }: {
  raw: string;
  timezone: string;
  onChange: (value: string) => void;
}) {
  const ui = useAdminCopy();
  const language = useAdminLanguage();
  const [date, setDate] = useState("");
  const [status, setStatus] = useState<ScheduleException["status"]>("cancelled");
  const [newDate, setNewDate] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const schedule = readScheduleDraft(raw);
  const update = (next: EventSchedule) => onChange(JSON.stringify(next));
  const clock = getScheduleClock(new Date(), timezone);
  const today = clock.date;
  const validException = !!schedule && isScheduleDate(date) && scheduleWeekday(date) === schedule.weekday &&
    (status === "cancelled" || (isScheduleDate(newDate) && start && end > start)) &&
    (Boolean(schedule.exceptions[date]) || Object.keys(schedule.exceptions).length < MAX_SCHEDULE_EXCEPTIONS);

  return <section className="mt-4 space-y-3 rounded-xl border border-slate-200 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">{ui("Session calendar")}</h3>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={Boolean(schedule)} onChange={event => {
          if (event.target.checked) update(defaultSchedule);
          else if (Object.keys(schedule?.exceptions ?? {}).length === 0 ||
            window.confirm(ui("Disable the calendar and remove all exceptions for this event?"))) onChange("");
        }} />
        {ui("Use weekly calendar")}
      </label>
    </div>
    {schedule && <>
      <div className="flex flex-wrap gap-3">
        <label className="text-xs">{ui("Weekly day")}
          <select className={inputClass} value={schedule.weekday} onChange={event => update({ ...schedule, weekday: Number(event.target.value) })}>
            {dayNames.map((name, index) => <option key={name} value={index}>{ui(name)}</option>)}
          </select>
        </label>
        <label className="text-xs">{ui("Start")} <input className={inputClass} type="time" value={schedule.start} onChange={event => update({ ...schedule, start: event.target.value })} /></label>
        <label className="text-xs">{ui("End")} <input className={inputClass} type="time" value={schedule.end} onChange={event => update({ ...schedule, end: event.target.value })} /></label>
        <span className="self-end pb-2 text-xs text-slate-600">{timezone}</span>
      </div>
      <div className="flex flex-wrap items-end gap-3 border-t pt-3">
        <label className="text-xs">{ui("Original session date")}
          <input className={inputClass} type="date" value={date} onChange={event => {
            const value = event.target.value;
            const existing = schedule.exceptions[value];
            setDate(value);
            setStatus(existing?.status ?? "cancelled");
            setNewDate(existing?.date ?? value);
            setStart(existing?.start ?? schedule.start);
            setEnd(existing?.end ?? schedule.end);
          }} />
        </label>
        <label className="text-xs">{ui("Exception")}
          <select className={inputClass} value={status} onChange={event => setStatus(event.target.value as ScheduleException["status"])}>
            <option value="cancelled">{ui("Cancel session")}</option><option value="changed">{ui("Reschedule")}</option>
          </select>
        </label>
        {status === "changed" && <>
          <label className="text-xs">{ui("New date")} <input className={inputClass} type="date" value={newDate} onChange={event => setNewDate(event.target.value)} /></label>
          <label className="text-xs">{ui("Start")} <input className={inputClass} type="time" value={start} onChange={event => setStart(event.target.value)} /></label>
          <label className="text-xs">{ui("End")} <input className={inputClass} type="time" value={end} onChange={event => setEnd(event.target.value)} /></label>
        </>}
        <button type="button" disabled={!validException} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50" onClick={() => {
          const exception: ScheduleException = status === "cancelled" ? { status } : { status, date: newDate, start, end };
          update({ ...schedule, exceptions: { ...schedule.exceptions, [date]: exception } });
          setDate("");
        }}>{ui("Apply exception")}</button>
      </div>
      {date && isScheduleDate(date) && scheduleWeekday(date) !== schedule.weekday &&
        <p className="text-xs text-amber-800">{ui("Choose a date on the regular session day.")}</p>}
      {Object.entries(schedule.exceptions).sort(([a], [b]) => b.localeCompare(a)).map(([original, item]) =>
        <div key={original} className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>{original} {item.status === "cancelled" ? ui("Cancel session") : "→ " + item.date + " " + item.start + "–" + item.end}</span>
          <button type="button" className="text-blue-700 underline" onClick={() => {
            const exceptions = { ...schedule.exceptions };
            delete exceptions[original];
            update({ ...schedule, exceptions });
            if (date === original) setDate("");
          }}>{ui("Restore regular schedule")}</button>
        </div>
      )}
      {schedule.end > schedule.start && <p className="text-xs text-slate-600">
        {ui("Next session ·")} {getEventSessions(schedule, today, addScheduleDays(today, 56))
          .filter(item => item.status !== "cancelled" && item.date >= today && (item.date !== today || item.end > clock.time))
          .slice(0, 3).map(item => formatEventSession(item, language)).join(" / ") || ui("No sessions in the next 8 weeks")}
      </p>}
    </>}
  </section>;
}
