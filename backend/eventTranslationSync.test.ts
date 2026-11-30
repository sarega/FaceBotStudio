import assert from "node:assert/strict";
import test from "node:test";
import { eventContentFingerprint, localizeEventSettings, parseEventLocalizations } from "../src/lib/eventLocalization";
import {
  eventTranslationTargets, initialEventTranslation, matchTranslationBlocks, publishFirstGeneratedEventTranslation,
  resolveEventTranslationSuggestion, saveManualTranslation, syncEventTranslation,
} from "../src/lib/eventTranslationSync";

test("a first save can generate all the populated fields in the default or configured languages", async () => {
  const source = { event_name: "ชื่อ", event_public_summary: "สรุป", event_travel: "วิธีเดินทาง" };
  const [[locale, current]] = eventTranslationTargets("th", {});
  assert.equal(locale, "en");
  const translated = await syncEventTranslation({
    source, previousSource: {}, sourceLanguage: "th", previousLanguage: "", current,
    translate: async segments => {
      assert.deepEqual(segments, { event_name_0: "ชื่อ", event_public_summary_0: "สรุป", event_travel_0: "วิธีเดินทาง" });
      return { event_name_0: "Title", event_public_summary_0: "Summary", event_travel_0: "Travel directions" };
    },
  });
  assert.deepEqual(translated.fields, { event_name: "Title", event_public_summary: "Summary", event_travel: "Travel directions" });
  const published = publishFirstGeneratedEventTranslation(current, translated);
  const settings = { ...source, event_content_language: "th", event_translations_json: JSON.stringify({ en: published }) };
  const english = localizeEventSettings(settings, "en");
  assert.equal(english.event_name, "Title");
  assert.equal(english.event_public_summary, "Summary");
  assert.equal(english.event_travel, "Travel directions");
  assert.equal(localizeEventSettings(settings, "th").event_name, source.event_name);
  assert.equal(publishFirstGeneratedEventTranslation(translated, translated), translated);
  assert.equal(publishFirstGeneratedEventTranslation(current, { ...translated, fields: {} }).published, false);
  const configured = { en: translated, zh: initialEventTranslation, ja: { ...initialEventTranslation, autoUpdate: false } };
  assert.deepEqual(eventTranslationTargets("th", configured).map(([target]) => target), ["en", "zh"]);
  assert.deepEqual(eventTranslationTargets("en", {}).map(([target]) => target), ["th"]);
  assert.deepEqual(eventTranslationTargets("th", { en: { ...initialEventTranslation, autoUpdate: false } }), []);
});

test("description alignment distinguishes insertions, replacements, reorderings and ambiguous gaps", () => {
  const mapping = (a: string[], b: string[]) => [...matchTranslationBlocks(a, b).sourceIndex].sort((x, y) => x[0] - y[0]);
  assert.deepEqual(mapping(["a", "b"], ["a", "new", "b"]), [[0, 0], [2, 1]]);
  assert.deepEqual(mapping(["a", "b"], ["a", "edited"]), [[0, 0], [1, 1]]);
  assert.deepEqual(mapping(["a", "b", "c"], ["c", "a", "b"]), [[0, 2], [1, 0], [2, 1]]);
  assert.equal(matchTranslationBlocks(["a", "b", "c"], ["a", "edit", "new", "c"]).ambiguous, true);
});

test("manual override stays live while other fields update and the proposed change is reusable", async () => {
  const initial = { event_name: "ชื่อ", event_public_summary: "สรุป" };
  const request = (source: typeof initial, previousSource: typeof initial, current = initialEventTranslation,
    translate = async (segments: Record<string, string>) => Object.fromEntries(
      Object.entries(segments).map(([id, value]) => [id, "AI " + value]),
    )) => syncEventTranslation({ source, previousSource, sourceLanguage: "th", previousLanguage: "th", current, translate });
  const generated = await request(initial, initial);
  const manual = saveManualTranslation(generated, { ...generated.fields, event_name: "Hand-edited title" });
  const published = { ...manual, published: true, publishedFields: manual.fields };
  const step = { event_name: "ชื่อใหม่", event_public_summary: "สรุปใหม่" };
  const updated = await request(step, initial, published);
  assert.equal(updated.publishedFields?.event_name, "Hand-edited title");
  assert.equal(updated.publishedFields?.event_public_summary, "AI สรุปใหม่");
  assert.equal(updated.suggestions.event_name, "AI ชื่อใหม่");
  const saved = parseEventLocalizations(JSON.stringify({ en: updated })).en;
  const after = await request({ ...step, event_public_summary: "รอบถัดไป" }, step, saved, async segments => {
    assert.deepEqual(Object.keys(segments), ["event_public_summary_0"]);
    return { event_public_summary_0: "Next session" };
  });
  const accepted = resolveEventTranslationSuggestion(after, "event_name", true);
  assert.equal(accepted.publishedFields?.event_name, "AI ชื่อใหม่");
  assert.equal(accepted.suggestions?.event_name, undefined);
});

test("unchanged legacy wording can be adopted without a provider call and drafts stay unpublished", async () => {
  const source = { event_name: "ชื่อ" };
  const record = await syncEventTranslation({
    source, previousSource: source, sourceLanguage: "th", previousLanguage: "th",
    current: { fields: { event_name: "Existing title" }, sourceFingerprint: eventContentFingerprint(source), published: false },
    translate: async () => { throw Error("Unexpected provider request"); },
  });
  assert.equal(record.fields.event_name, "Existing title");
  assert.deepEqual(record.locks.event_name, [0]);
  const settings = { ...source, event_content_language: "th", event_translations_json: JSON.stringify({ en: record }) };
  assert.equal(localizeEventSettings(settings, "en").event_name, "ชื่อ");
});
