export const TRANSLATABLE_EVENT_FIELDS = [
  "event_name","event_public_summary","event_description","event_venue_name","event_room_detail","event_location","event_travel","event_recurring_schedule","event_public_cta_label","event_public_success_message","event_public_privacy_label","event_public_privacy_text","event_public_contact_intro","event_public_contact_hours"
] as const;
export type EventTranslationField = typeof TRANSLATABLE_EVENT_FIELDS[number];
export type EventContent = Partial<Record<EventTranslationField,string>>;
export type EventTranslationDrafts = Record<string, { fields: EventContent; baseline: EventContent }>;
export type TranslationBlocks = Partial<Record<EventTranslationField, string[]>>;
export type TranslationLocks = Partial<Record<EventTranslationField, number[] | "all">>;
export type EventTranslation = {
  fields: EventContent;
  sourceFingerprint: string;
  published: boolean;
  publishedFields?: EventContent;
  autoUpdate?: boolean;
  sourceLanguage?: string;
  sourceBlocks?: TranslationBlocks;
  locks?: TranslationLocks;
  suggestions?: EventContent;
  suggestionBlocks?: TranslationBlocks;
  suggestionLocks?: TranslationLocks;
};
export type EventLocalizations = Record<string,EventTranslation>;
export function normalizeLocale(value:unknown):string {
  return typeof value==="string" && /^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,2}$/i.test(value.trim()) ? value.trim().toLowerCase() : "";
}
export function displayEventLanguage(locale: string) {
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(locale) ?? locale;
  } catch {
    return locale;
  }
}
export function extractEventContent<T extends Partial<Record<EventTranslationField, unknown>>>(settings:T):EventContent {
  return Object.fromEntries(TRANSLATABLE_EVENT_FIELDS.map(key=>[key,typeof settings[key]==="string"?settings[key]:""]));
}
export function eventContentFingerprint<T extends Partial<Record<EventTranslationField, unknown>>>(settings:T):string {
  return eventTextFingerprint(JSON.stringify(extractEventContent(settings)));
}
export function eventTextFingerprint(text:string):string {
  let hash=2166136261;
  for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619);}
  return (hash>>>0).toString(16);
}
export function parseEventLocalizations(raw:unknown):EventLocalizations {
  try {
    const obj=typeof raw==="string"?JSON.parse(raw||"{}"):raw;
    if(!obj||typeof obj!=="object"||Array.isArray(obj))return {};
    const result:EventLocalizations=Object.create(null);
    for(const [key,value] of Object.entries(obj).slice(0,20)){
      const locale=normalizeLocale(key);if(!locale||!value||typeof value!=="object")continue;
      const v=value as Record<string,unknown>;const fields:EventContent={};
      if(v.fields&&typeof v.fields==="object")for(const field of TRANSLATABLE_EVENT_FIELDS){
        const val=(v.fields as Record<string,unknown>)[field];if(typeof val==="string")fields[field]=val.slice(0,60000);
      }
      const publishedFields:EventContent={};
      if(v.publishedFields&&typeof v.publishedFields==="object")for(const field of TRANSLATABLE_EVENT_FIELDS){const val=(v.publishedFields as Record<string,unknown>)[field];if(typeof val==="string")publishedFields[field]=val.slice(0,60000);}
      const sourceBlocks: TranslationBlocks = {};
      const locks: TranslationLocks = {};
      const suggestions: EventContent = {};
      const suggestionBlocks: TranslationBlocks = {};
      const suggestionLocks: TranslationLocks = {};
      for (const field of TRANSLATABLE_EVENT_FIELDS) {
        for (const [key, target] of [["sourceBlocks", sourceBlocks], ["suggestionBlocks", suggestionBlocks]] as const) {
          const blocks = (v[key] as Record<string, unknown> | undefined)?.[field];
          if (Array.isArray(blocks) && blocks.length <= 250 && blocks.every(block => typeof block === "string" && /^[0-9a-f]{1,8}$/.test(block))) target[field] = blocks;
        }
        for (const [key, target] of [["locks", locks], ["suggestionLocks", suggestionLocks]] as const) {
          const lock = (v[key] as Record<string, unknown> | undefined)?.[field];
          if (lock === "all") target[field] = lock;
          else if (Array.isArray(lock) && lock.length <= 250 && lock.every(index => Number.isInteger(index) && index >= 0 && index < 250)) target[field] = lock;
        }
        const proposal = (v.suggestions as Record<string, unknown> | undefined)?.[field];
        if (typeof proposal === "string") suggestions[field] = proposal.slice(0, 60000);
      }
      result[locale]={
        fields,
        ...(v.publishedFields&&typeof v.publishedFields==="object"?{publishedFields}:{}),
        sourceFingerprint:typeof v.sourceFingerprint==="string"?v.sourceFingerprint.slice(0,64):"",
        published:v.published===true,
        ...(v.autoUpdate === false ? { autoUpdate: false } : {}),
        ...(normalizeLocale(v.sourceLanguage) ? { sourceLanguage: normalizeLocale(v.sourceLanguage) } : {}),
        ...(v.sourceBlocks && typeof v.sourceBlocks === "object" ? { sourceBlocks } : {}),
        ...(Object.keys(locks).length ? { locks } : {}),
        ...(Object.keys(suggestions).length ? { suggestions } : {}),
        ...(Object.keys(suggestionBlocks).length ? { suggestionBlocks } : {}),
        ...(Object.keys(suggestionLocks).length ? { suggestionLocks } : {}),
      };
    }return result;
  }catch{return {};}
}
export function localizeEventSettings<T extends Record<string,string>>(settings:T,locale:unknown):T {
  const target=normalizeLocale(locale);const primary=normalizeLocale(settings.event_content_language);
  if(!target||!primary||target===primary)return settings;
  const translation=parseEventLocalizations(settings.event_translations_json)[target];
  if(!translation?.published)return settings;
  return {...settings,...Object.fromEntries(Object.entries(translation.publishedFields??translation.fields).filter(([key,value])=>value.trim()))};
}
