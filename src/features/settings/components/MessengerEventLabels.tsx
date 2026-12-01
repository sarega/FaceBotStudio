import { useEffect, useRef, useState, type FormEvent } from "react";
import { ActionButton } from "../../../components/shared/AppUi";
import type { AppLanguage } from "../../../lib/i18n";
import { MESSENGER_EVENT_LABEL_MAX_LENGTH, normalizeMessengerEventLabel } from "../../../lib/messengerEventLabel";
import type { ChannelAccountRecord } from "../../../types";

type Props = {
  pages: ChannelAccountRecord[];
  eventNames: Map<string, string>;
  language: AppLanguage;
  apiFetch: typeof fetch;
};

export function MessengerEventLabels({ pages, eventNames, language, apiFetch }: Props) {
  const [pageId, setPageId] = useState("");
  if (!pages.length) return null;
  const page = pages.find(item => item.id === pageId) ?? pages[0];
  const eventIds = page.event_ids ?? (page.event_id ? [page.event_id] : []);
  const th = language === "th";

  return (
    <section className="surface-panel space-y-3 rounded-2xl p-4 sm:p-5">
      <h3 className="text-lg font-semibold">{th ? "ปุ่มเลือกอีเวนต์ใน Messenger" : "Messenger event buttons"}</h3>
      <p className="text-sm text-slate-500">{th
        ? "บอตจะแสดงเฉพาะงานที่เปิดใช้งานและเชื่อมกับเพจนี้ ชื่อสั้นที่บันทึกไว้จะใช้กับทุกเพจที่เชื่อมกับอีเวนต์นั้น"
        : "The bot offers active events linked to this page. Each event’s short label is used on all its linked pages."}</p>
      <label className="block max-w-md text-sm font-semibold">
        {th ? "เพจ Facebook" : "Facebook Page"}
        <select className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          value={page.id} onChange={event => setPageId(event.target.value)}>
          {pages.map(item => <option key={item.id} value={item.id}>{item.display_name}</option>)}
        </select>
      </label>
      {eventIds.length ? (
        <div className="divide-y divide-slate-200">
          {eventIds.map(eventId => <MessengerEventLabelRow key={`${page.id}:${eventId}`}
            eventId={eventId} eventName={eventNames.get(eventId) ?? eventId} language={language} apiFetch={apiFetch} />)}
        </div>
      ) : <p className="text-sm text-slate-500">{th ? "เพจนี้ยังไม่ได้เชื่อมอีเวนต์" : "No events are linked to this page."}</p>}
    </section>
  );
}

function MessengerEventLabelRow({ eventId, eventName, language, apiFetch }: {
  eventId: string;
  eventName: string;
  language: AppLanguage;
  apiFetch: typeof fetch;
}) {
  const api = useRef(apiFetch);
  useEffect(() => { api.current = apiFetch; }, [apiFetch]);
  const [saved, setSaved] = useState<string>();
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<"loading" | "unavailable" | "saved" | "failed">("loading");
  const th = language === "th";
  const value = normalizeMessengerEventLabel(draft);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await api.current(`/api/settings?event_id=${encodeURIComponent(eventId)}`, {
          signal: controller.signal, cache: "no-store",
        });
        if (!response.ok) throw new Error("Could not read the event");
        const data = await response.json();
        if (controller.signal.aborted) return;
        const label = typeof data.event_messenger_label === "string" ? data.event_messenger_label : "";
        setSaved(label);
        setDraft(label);
      } catch {
        if (!controller.signal.aborted) setMessage("unavailable");
      }
    })();
    return () => controller.abort();
  }, [eventId]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await api.current("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_id: eventId, event_messenger_label: value }),
      });
      if (!response.ok) throw new Error("Could not save the label");
      setSaved(value);
      setDraft(value);
      setMessage("saved");
    } catch {
      setMessage("failed");
    } finally {
      setSaving(false);
    }
  }

  const status = message === "unavailable" ? (th ? "เปิดการตั้งค่างานนี้ไม่ได้" : "Event settings could not be loaded.")
    : message === "failed" ? (th ? "บันทึกไม่สำเร็จ" : "Save failed.")
    : message === "saved" && value === saved ? (th ? "บันทึกแล้ว" : "Saved.")
    : saved === undefined ? (th ? "กำลังโหลด…" : "Loading…") : "";
  return (
    <form className="space-y-2 py-3" onSubmit={save}>
      <p className="break-words text-sm font-semibold">{eventName}</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1 text-xs text-slate-600 sm:max-w-sm">
          {th ? "ชื่อสั้นบนปุ่ม" : "Short button label"}
          <input className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            value={draft} maxLength={MESSENGER_EVENT_LABEL_MAX_LENGTH}
            placeholder={th ? "เว้นว่างเพื่อใช้ชื่องาน" : "Leave blank to use the event name"}
            disabled={saved === undefined || saving} onChange={event => setDraft(event.target.value)} />
        </label>
        <ActionButton tone="blue" type="submit" disabled={saved === undefined || value === saved || saving}>
          {th ? "บันทึก" : "Save"}
        </ActionButton>
      </div>
      <p role="status" className="text-xs text-slate-500">
        {saved !== undefined && `${value.length}/${MESSENGER_EVENT_LABEL_MAX_LENGTH}`}{status && ` ${status}`}
      </p>
    </form>
  );
}
