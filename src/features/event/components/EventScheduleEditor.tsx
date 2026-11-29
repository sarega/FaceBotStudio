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
      <h3 className="font-semibold">ปฏิทินรอบกิจกรรม</h3>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={Boolean(schedule)} onChange={event => {
          if (event.target.checked) update(defaultSchedule);
          else if (Object.keys(schedule?.exceptions ?? {}).length === 0 ||
            window.confirm("ปิดปฏิทินและลบข้อยกเว้นทั้งหมดของอีเวนต์นี้?")) onChange("");
        }} />
        ใช้ปฏิทินรายสัปดาห์
      </label>
    </div>
    {schedule && <>
      <div className="flex flex-wrap gap-3">
        <label className="text-xs">วันประจำ
          <select className={inputClass} value={schedule.weekday} onChange={event => update({ ...schedule, weekday: Number(event.target.value) })}>
            {dayNames.map((name, index) => <option key={name} value={index}>{name}</option>)}
          </select>
        </label>
        <label className="text-xs">เริ่ม <input className={inputClass} type="time" value={schedule.start} onChange={event => update({ ...schedule, start: event.target.value })} /></label>
        <label className="text-xs">สิ้นสุด <input className={inputClass} type="time" value={schedule.end} onChange={event => update({ ...schedule, end: event.target.value })} /></label>
        <span className="self-end pb-2 text-xs text-slate-600">{timezone}</span>
      </div>
      <div className="flex flex-wrap items-end gap-3 border-t pt-3">
        <label className="text-xs">วันที่ของรอบเดิม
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
        <label className="text-xs">ข้อยกเว้น
          <select className={inputClass} value={status} onChange={event => setStatus(event.target.value as ScheduleException["status"])}>
            <option value="cancelled">งด</option><option value="changed">เลื่อนหรือเปลี่ยนเวลา</option>
          </select>
        </label>
        {status === "changed" && <>
          <label className="text-xs">วันใหม่ <input className={inputClass} type="date" value={newDate} onChange={event => setNewDate(event.target.value)} /></label>
          <label className="text-xs">เริ่ม <input className={inputClass} type="time" value={start} onChange={event => setStart(event.target.value)} /></label>
          <label className="text-xs">สิ้นสุด <input className={inputClass} type="time" value={end} onChange={event => setEnd(event.target.value)} /></label>
        </>}
        <button type="button" disabled={!validException} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50" onClick={() => {
          const exception: ScheduleException = status === "cancelled" ? { status } : { status, date: newDate, start, end };
          update({ ...schedule, exceptions: { ...schedule.exceptions, [date]: exception } });
          setDate("");
        }}>ใช้ข้อยกเว้น</button>
      </div>
      {date && isScheduleDate(date) && scheduleWeekday(date) !== schedule.weekday &&
        <p className="text-xs text-amber-800">เลือกวันที่ตรงกับวันจัดประจำ</p>}
      {Object.entries(schedule.exceptions).sort(([a], [b]) => b.localeCompare(a)).map(([original, item]) =>
        <div key={original} className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>{original} {item.status === "cancelled" ? "งด" : "→ " + item.date + " " + item.start + "–" + item.end}</span>
          <button type="button" className="text-blue-700 underline" onClick={() => {
            const exceptions = { ...schedule.exceptions };
            delete exceptions[original];
            update({ ...schedule, exceptions });
            if (date === original) setDate("");
          }}>คืนตารางปกติ</button>
        </div>
      )}
      {schedule.end > schedule.start && <p className="text-xs text-slate-600">
        รอบถัดไป · {getEventSessions(schedule, today, addScheduleDays(today, 56))
          .filter(item => item.status !== "cancelled" && item.date >= today && (item.date !== today || item.end > clock.time))
          .slice(0, 3).map(item => formatEventSession(item, "th")).join(" / ") || "ยังไม่มีรอบใน 8 สัปดาห์ข้างหน้า"}
      </p>}
    </>}
  </section>;
}
