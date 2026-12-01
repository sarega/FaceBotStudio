import { useAdminCopy } from "../../../lib/adminWorkspaceCopy";
import { useState } from "react";
import { Globe, RefreshCw } from "lucide-react";
import { EventDescriptionHtmlEditor } from "../../../components/EventDescriptionHtmlEditor";
import { ActionButton } from "../../../components/shared/AppUi";
import { renderEventDescriptionHtml } from "../../../lib/eventDescriptionHtml";
import type { Settings } from "../../../types";
import {
  TRANSLATABLE_EVENT_FIELDS, extractEventContent, parseEventLocalizations, normalizeLocale, eventContentFingerprint,
  type EventTranslation, type EventTranslationDrafts, type EventTranslationField,
} from "../../../lib/eventLocalization";
import { eventTranslationTargets, initialEventTranslation, resolveEventTranslationSuggestion, saveManualTranslation } from "../../../lib/eventTranslationSync";

const languages = [["th", "ไทย"], ["en", "English"], ["zh", "中文"], ["ja", "日本語"], ["fr", "Français"]];
const labels: Record<EventTranslationField, string> = {
  event_name: "Event name", event_public_summary: "Public summary", event_description: "Description",
  event_venue_name: "Venue", event_room_detail: "Room", event_location: "Address", event_travel: "Travel information",
  event_recurring_schedule: "Recurring schedule", event_public_cta_label: "Action button",
  event_public_success_message: "Success message", event_public_privacy_label: "Privacy label",
  event_public_privacy_text: "Privacy text", event_public_contact_intro: "Contact introduction", event_public_contact_hours: "Contact hours",
};
const inputClass = "block w-full rounded-lg border p-2 text-sm";
const buttonClass = "rounded-lg border px-3 py-2 text-xs disabled:opacity-50";

export function EventLocalizationPanel({ settings, onChange, onUploadImage, onSave, onSync, savedLanguage, saving, drafts, updateDrafts }: {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onSave: (updates: Record<string, EventTranslation>) => Promise<void>;
  onSync: (locale: string, translation: EventTranslation) => Promise<void>;
  onUploadImage?: (file: File) => Promise<string | null>;
  savedLanguage: string;
  saving: boolean;
  drafts: EventTranslationDrafts;
  updateDrafts: (update: (drafts: EventTranslationDrafts) => EventTranslationDrafts) => void;
}) {
  const ui = useAdminCopy();
  const [target, setTarget] = useState("original");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const primary = normalizeLocale(settings.event_content_language);
  const translations = parseEventLocalizations(settings.event_translations_json);
  const activeTargets = eventTranslationTargets(primary, translations);
  const locale = target === "original" || target === primary ? "" : target;
  const current = translations[locale] ?? initialEventTranslation;
  const draft = drafts[locale];
  const fields = draft?.fields ?? current.fields;
  const source = extractEventContent(settings);
  const locked = busy || saving;
  const canWrite = Boolean(primary) && primary === normalizeLocale(savedLanguage);
  const options = [...languages, ...Object.keys(translations).filter(code => !languages.some(([id]) => id === code)).map(code => [code, code])];
  const stale = Boolean(current.sourceFingerprint) && current.sourceFingerprint !== eventContentFingerprint(source);
  const reviewFields = Object.keys(current.suggestions ?? {}).length;
  const hasSavedDraftChanges = current.published && current.publishedFields &&
    TRANSLATABLE_EVENT_FIELDS.some(field => (current.fields[field] ?? "") !== (current.publishedFields?.[field] ?? ""));

  const run = async (action: () => Promise<void>, success: string) => {
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(success);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save translation");
    } finally {
      setBusy(false);
    }
  };

  const edit = (field: EventTranslationField, value: string) => updateDrafts(previous => ({
    ...previous, [locale]: { fields: { ...fields, [field]: value }, baseline: draft?.baseline ?? current.fields },
  }));

  const persist = (next: EventTranslation, success: string, clearDraft = false) => void run(async () => {
    await onSave({ [locale]: next });
    if (clearDraft) updateDrafts(previous => {
      const updated = { ...previous };
      delete updated[locale];
      return updated;
    });
  }, success);

  const saveDraft = (publish: boolean) => {
    if (draft && JSON.stringify(draft.baseline) !== JSON.stringify(current.fields)) {
      setMessage("Translation changed while you were editing. Copy your edits, reload the event, and try again.");
      return;
    }
    const next = saveManualTranslation(current, fields);
    const touched = TRANSLATABLE_EVENT_FIELDS.filter(field => fields[field] !== current.fields[field]);
    if (publish) {
      const publishedFields = current.published ? { ...(current.publishedFields ?? current.fields) } : { ...fields };
      for (const field of touched) publishedFields[field] = fields[field];
      next.published = true;
      next.publishedFields = publishedFields;
    }
    persist(next, publish ? "Translation saved and published" : "Draft saved", true);
  };

  const resolve = (field: EventTranslationField, useSuggestion: boolean) => {
    persist(resolveEventTranslationSuggestion(current, field, useSuggestion),
      useSuggestion ? "Proposed translation saved" : "Current translation kept");
  };

  return <section className="md:col-span-2 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
    <h3 className="font-semibold">{ui("Multilingual event content")}</h3>
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="text-xs">{ui("Source language")}
        <select value={primary} disabled={locked} onChange={event => {
          onChange({ event_content_language: event.target.value });
          if (target === event.target.value) setTarget("original");
        }} className={inputClass}>
          <option value="">{ui("Choose source language")}</option>
          {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label className="text-xs">{ui("Editing language")}
        <select value={locale || "original"} disabled={locked} onChange={event => { setTarget(event.target.value); setMessage(""); }} className={inputClass}>
          <option value="original">{ui("Original")}</option>
          {options.filter(([id]) => id !== primary).map(([id, name]) => <option key={id} value={id}>{name}{drafts[id] ? " *" : ""}</option>)}
        </select>
      </label>
    </div>
    {locale && primary && <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <ActionButton tone="blue" disabled={locked || !canWrite || Boolean(draft)}
          onClick={() => void run(() => onSync(locale, current), "Translation checked and updated")}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {ui("Update this language from the saved original")}
        </ActionButton>
        {!current.published && <ActionButton tone="blue" active
          disabled={locked || !canWrite || !Object.values(fields).some(value => value.trim()) || !!reviewFields}
          onClick={() => saveDraft(true)}>
          <Globe className="h-4 w-4" aria-hidden="true" />
          {ui("Publish translation")}
        </ActionButton>}
        {hasSavedDraftChanges && <ActionButton tone="blue" active disabled={locked || Boolean(draft) || !!reviewFields}
          onClick={() => persist({ ...current, publishedFields: { ...current.fields } }, "Saved draft published")}>
          <Globe className="h-4 w-4" aria-hidden="true" />
          {ui("Publish saved draft")}
        </ActionButton>}
        {draft && <ActionButton tone={current.published ? "blue" : "neutral"} active={current.published}
          disabled={locked || !canWrite} onClick={() => saveDraft(current.published)}>
          {current.published ? ui("Save and publish edits") : ui("Save draft")}
        </ActionButton>}
      </div>
      <p className="text-xs text-slate-600">
        {current.published ? ui("Published") : Object.values(current.fields).some(value => value.trim()) ? ui("Draft · Not visible on the public page") : ui("No translation yet")}
        {stale ? " " + ui("· Original has changed") : ""}
        {reviewFields ? ` · ${ui("Awaiting review")} (${reviewFields})` : ""}
        {draft ? " " + ui("· Unsaved") : ""}
      </p>
    </div>}
    {(busy || message) && <p role="status" className="text-xs text-slate-600">{busy ? ui("Working…") : ui(message)}</p>}
    {primary && <fieldset disabled={locked} className="flex flex-wrap gap-x-3 gap-y-2 rounded-lg border px-3 pb-2">
      <legend className="px-1 text-xs">{ui("Languages included in Update All")}</legend>
      {options.filter(([id]) => id !== primary).map(([id, name]) => {
        const record = translations[id];
        return <label className="flex items-center gap-1.5 text-sm" key={id}>
          <input type="checkbox" checked={activeTargets.some(([locale]) => locale === id)} onChange={event => {
            const next = { ...(record ?? initialEventTranslation), autoUpdate: event.target.checked };
            const defaults = Object.fromEntries(activeTargets.filter(([locale]) => !translations[locale]));
            void run(() => onSave({ ...defaults, [id]: next }), "Language selection saved");
          }} />
          {name}
        </label>;
      })}
    </fieldset>}
    {locale && primary && !canWrite && <p className="text-xs text-slate-600">{ui("Choose Save and update all languages to translate the original.")}</p>}
    {!locale && <div className="space-y-3">
      <label className="block text-xs">{ui("Event Title")}<input className={inputClass} value={settings.event_name} onChange={event => onChange({ event_name: event.target.value })} /></label>
      <label className="block text-xs">{ui("Summary")}<textarea className={inputClass} value={settings.event_public_summary} onChange={event => onChange({ event_public_summary: event.target.value })} /></label>
      <div className="text-xs">{ui("Description")}</div>
      <EventDescriptionHtmlEditor key="original" value={settings.event_description} onChange={value => onChange({ event_description: value })} onUploadImage={onUploadImage} />
    </div>}
    {locale && primary && <>
      {TRANSLATABLE_EVENT_FIELDS.filter(field =>
        ["event_name", "event_description", "event_public_summary"].includes(field) ||
        source[field]?.trim() || fields[field] || current.suggestions?.[field] !== undefined,
      ).map(field => <div key={field} className="space-y-1">
        <label htmlFor={"translation-" + field} className="block text-xs font-medium">{ui(labels[field])}</label>
        {field === "event_description"
          ? <EventDescriptionHtmlEditor key={locale} value={fields[field] ?? ""} onChange={value => edit(field, value)}
              readOnly={locked} onUploadImage={onUploadImage} />
          : <textarea id={"translation-" + field} disabled={locked} value={fields[field] ?? ""} onChange={event => edit(field, event.target.value)} rows={2} className={inputClass} />}
        {current.suggestions?.[field] !== undefined && <div className="space-y-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">
          <p className="font-semibold">{ui("Review proposed translation")}</p>
          {field === "event_description" && current.suggestions[field]
            ? <div className="event-description-content max-h-48 overflow-auto" dangerouslySetInnerHTML={{ __html: renderEventDescriptionHtml(current.suggestions[field]) }} />
            : <p className="max-h-48 overflow-auto whitespace-pre-wrap">{current.suggestions[field] || ui("Remove this field as in the original")}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={locked || Boolean(draft)} className={buttonClass} onClick={() => resolve(field, true)}>{ui("Use proposed translation")}</button>
            <button type="button" disabled={locked || Boolean(draft)} className={buttonClass} onClick={() => resolve(field, false)}>{ui("Keep current translation")}</button>
          </div>
        </div>}
      </div>)}
      {(draft || current.published) && <div className="flex flex-wrap gap-2">
        {draft && <button type="button" disabled={locked} className={buttonClass} onClick={() => updateDrafts(previous => {
          const updated = { ...previous };
          delete updated[locale];
          return updated;
        })}>{ui("Discard edits")}</button>}
        {current.published && <button type="button" disabled={locked || Boolean(draft)} className={buttonClass}
          onClick={() => persist({ ...current, published: false, publishedFields: undefined }, "Translation unpublished")}>{ui("Unpublish")}</button>}
      </div>}
    </>}
  </section>;
}
