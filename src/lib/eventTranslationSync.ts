import { hasEventDescriptionMarkup, renderEventDescriptionHtml } from "./eventDescriptionHtml";
import {
  TRANSLATABLE_EVENT_FIELDS, eventContentFingerprint, eventTextFingerprint,
  type EventContent, type EventLocalizations, type EventTranslation, type EventTranslationField, type TranslationBlocks,
} from "./eventLocalization";

export const initialEventTranslation: EventTranslation = { fields: {}, sourceFingerprint: "", published: false };

export function publishFirstGeneratedEventTranslation(previous: EventTranslation, next: EventTranslation): EventTranslation {
  if (previous.published || previous.sourceFingerprint || previous.publishedFields ||
      Object.values(previous.fields).some(value => value.trim()) ||
      Object.keys(next.suggestions ?? {}).length ||
      !Object.values(next.fields).some(value => value.trim())) {
    return next;
  }
  return { ...next, published: true, publishedFields: { ...next.fields } };
}

export function eventTranslationTargets(primary: string, translations: EventLocalizations): [string, EventTranslation][] {
  if (!primary) return [];
  const configured = Object.entries(translations).filter(([locale]) => locale !== primary);
  if (!configured.length) return [[primary.split("-")[0] === "en" ? "th" : "en", initialEventTranslation]];
  return configured.filter(([, record]) => record.autoUpdate !== false);
}

function translationContentNodes(nodes: NodeListOf<ChildNode>) {
  return Array.from(nodes).filter(node =>
    node.nodeType === Node.ELEMENT_NODE || (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()),
  );
}

function descriptionNodes(value: string) {
  const template = document.createElement("template");
  template.innerHTML = value;
  return translationContentNodes(template.content.childNodes);
}

export function splitTranslationField(field: EventTranslationField, value = "") {
  if (!value.trim()) return [];
  if (field !== "event_description") return [value];
  const html = hasEventDescriptionMarkup(value) ? value : renderEventDescriptionHtml(value);
  const nodes = descriptionNodes(html);
  if (nodes.length > 250) return [html];
  return nodes.map(node => {
    if (node.nodeType === Node.ELEMENT_NODE) return (node as Element).outerHTML;
    const container = document.createElement("div");
    container.append(node.cloneNode());
    return container.innerHTML;
  });
}

function preserveDescriptionMarkup(source: string, translated: string) {
  const replaceText = (original: Node[], output: Node[]) => {
    if (original.length !== output.length) throw Error("คำแปลเปลี่ยนโครงสร้าง Description");
    original.forEach((node, index) => {
      const match = output[index];
      if (node.nodeType !== match.nodeType || node.nodeName !== match.nodeName) throw Error("คำแปลเปลี่ยนโครงสร้าง Description");
      if (node.nodeType === Node.TEXT_NODE) node.textContent = match.textContent;
      else replaceText(translationContentNodes(node.childNodes), translationContentNodes(match.childNodes));
    });
  };
  const template = document.createElement("template");
  template.innerHTML = source;
  replaceText(translationContentNodes(template.content.childNodes), descriptionNodes(translated));
  return template.innerHTML;
}

export function matchTranslationBlocks(before: string[], after: string[]) {
  const retained = Array.from({ length: before.length + 1 }, () => new Uint16Array(after.length + 1));
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      retained[i][j] = before[i] === after[j] ? retained[i + 1][j + 1] + 1 :
        Math.max(retained[i + 1][j], retained[i][j + 1]);
    }
  }
  const anchors: [number, number][] = [[-1, -1]];
  for (let i = 0, j = 0; i < before.length && j < after.length;) {
    if (before[i] === after[j]) anchors.push([i++, j++]);
    else if (retained[i + 1][j] >= retained[i][j + 1]) i++;
    else j++;
  }
  const sourceIndex = new Map(anchors.slice(1).map(([i, j]) => [j, i]));
  const used = new Set(sourceIndex.values());
  after.forEach((value, j) => {
    if (sourceIndex.has(j)) return;
    const i = before.findIndex((block, index) => block === value && !used.has(index));
    if (i >= 0) {
      sourceIndex.set(j, i);
      used.add(i);
    }
  });
  anchors.push([before.length, after.length]);
  let ambiguous = false;
  for (let anchor = 1; anchor < anchors.length; anchor++) {
    const [prevI, prevJ] = anchors[anchor - 1];
    const [nextI, nextJ] = anchors[anchor];
    const oldGap = before.map((_, i) => i).slice(prevI + 1, nextI).filter(i => !used.has(i));
    const newGap = after.map((_, j) => j).slice(prevJ + 1, nextJ).filter(j => !sourceIndex.has(j));
    if (oldGap.length === newGap.length) newGap.forEach((j, index) => sourceIndex.set(j, oldGap[index]));
    else if (oldGap.length && newGap.length) ambiguous = true;
  }
  return { sourceIndex, ambiguous };
}

export function saveManualTranslation(current: EventTranslation, fields: EventContent): EventTranslation {
  const locks = { ...current.locks };
  const suggestions = { ...current.suggestions };
  const suggestionBlocks = { ...current.suggestionBlocks };
  const suggestionLocks = { ...current.suggestionLocks };
  const sourceBlocks = { ...current.sourceBlocks };
  for (const field of TRANSLATABLE_EVENT_FIELDS) {
    if (fields[field] === current.fields[field]) continue;
    delete suggestions[field];
    delete suggestionBlocks[field];
    delete suggestionLocks[field];
    const before = splitTranslationField(field, current.fields[field]);
    const after = splitTranslationField(field, fields[field]);
    const previous = locks[field];
    const proposed = current.suggestionBlocks?.[field];
    if (proposed && proposed.length === after.length) {
      sourceBlocks[field] = proposed;
      locks[field] = "all";
      continue;
    }
    if (previous === "all" || before.length !== after.length || before.length !== current.sourceBlocks?.[field]?.length) {
      locks[field] = "all";
      continue;
    }
    const changed = after.flatMap((block, index) => block === before[index] ? [] : [index]);
    locks[field] = [...new Set([...(previous ?? []), ...changed])];
  }
  return { ...current, fields, locks, suggestions, suggestionBlocks, suggestionLocks, ...(current.sourceBlocks ? { sourceBlocks } : {}) };
}

export function resolveEventTranslationSuggestion(current: EventTranslation, field: EventTranslationField, accept: boolean): EventTranslation {
  const proposal = current.suggestions?.[field];
  if (proposal === undefined) return current;
  const suggestions = { ...current.suggestions };
  const suggestionBlocks = { ...current.suggestionBlocks };
  const suggestionLocks = { ...current.suggestionLocks };
  const sourceBlocks = { ...current.sourceBlocks };
  const locks = { ...current.locks };
  const nextValue = accept ? proposal : current.fields[field] ?? "";
  const reviewedBlocks = suggestionBlocks[field];
  const nextBlocks = splitTranslationField(field, nextValue);
  if (reviewedBlocks && nextBlocks.length === reviewedBlocks.length) {
    sourceBlocks[field] = reviewedBlocks;
    if (accept) {
      locks[field] = suggestionLocks[field] ?? [];
    } else if (locks[field] !== "all") {
      const proposed = splitTranslationField(field, proposal);
      const retained = nextBlocks.flatMap((block, index) => block === proposed[index] ? [] : [index]);
      locks[field] = [...new Set([...(locks[field] ?? []), ...retained])];
    }
  } else {
    locks[field] = "all";
    // This manually chosen structure cannot be aligned with the original.
    if (reviewedBlocks) sourceBlocks[field] = reviewedBlocks;
  }
  delete suggestions[field];
  delete suggestionBlocks[field];
  delete suggestionLocks[field];
  return {
    ...current, sourceBlocks, locks, suggestions, suggestionBlocks, suggestionLocks,
    fields: { ...current.fields, [field]: nextValue },
    ...(accept && current.published ? {
      publishedFields: { ...(current.publishedFields ?? current.fields), [field]: nextValue },
    } : {}),
  };
}

type TranslateSegments = (segments: Record<string, string>) => Promise<Record<string, string>>;

export async function syncEventTranslation(input: {
  source: EventContent;
  previousSource: EventContent;
  sourceLanguage: string;
  previousLanguage: string;
  current: EventTranslation;
  translate: TranslateSegments;
}) {
  const { source, previousSource, sourceLanguage, previousLanguage, current, translate } = input;
  const sourceFingerprint = eventContentFingerprint(source);
  const fields = { ...current.fields };
  const publishedFields = current.publishedFields ?? current.fields;
  const nextPublishedFields = { ...publishedFields };
  const locks = { ...current.locks };
  const suggestions = { ...current.suggestions };
  const sourceBlocks: TranslationBlocks = {};
  const payload: Record<string, string> = {};
  const languageMatches = current.sourceLanguage ? current.sourceLanguage === sourceLanguage : sourceLanguage === previousLanguage;
  const legacySource = languageMatches && current.sourceFingerprint === sourceFingerprint ? source :
    languageMatches && current.sourceFingerprint === eventContentFingerprint(previousSource) ? previousSource : null;

  const suggestionBlocks = { ...current.suggestionBlocks };
  const suggestionLocks = { ...current.suggestionLocks };
  const plans = TRANSLATABLE_EVENT_FIELDS.flatMap(field => {
    const blocks = splitTranslationField(field, source[field]);
    const fingerprints = blocks.map(eventTextFingerprint);
    const currentValue = fields[field] ?? "";
    const reference = splitTranslationField(field, currentValue);
    const old = languageMatches && current.sourceBlocks ? current.sourceBlocks[field] :
      legacySource ? splitTranslationField(field, legacySource[field]).map(eventTextFingerprint) : undefined;
    const sameBlocks = (keys?: string[]) => keys?.length === fingerprints.length && keys.every((key, index) => key === fingerprints[index]);
    if (sameBlocks(old) && (reference.length || !fingerprints.length)) {
      sourceBlocks[field] = fingerprints;
      if (!current.sourceBlocks && currentValue) {
        locks[field] ??= reference.length === fingerprints.length ? reference.map((_, index) => index) : "all";
      }
      delete suggestions[field];
      delete suggestionBlocks[field];
      delete suggestionLocks[field];
      return [];
    }
    const previousSuggestion = languageMatches && suggestions[field] !== undefined ? suggestionBlocks[field] : undefined;
    if (sameBlocks(previousSuggestion)) {
      if (old) sourceBlocks[field] = old;
      return [];
    }
    const proposed = splitTranslationField(field, suggestions[field]);
    const cached = new Map(
      previousSuggestion?.length === proposed.length ? previousSuggestion.map((key, index) => [key, proposed[index]]) : [],
    );
    const comparable = Boolean(old && old.length === reference.length);
    const { sourceIndex, ambiguous } = matchTranslationBlocks(comparable ? old ?? [] : [], fingerprints);
    const legacyProtected = !current.sourceBlocks && currentValue ? reference.map((_, index) => index) : [];
    const manual = locks[field] ?? legacyProtected;
    const manualIndices = new Set(Array.isArray(manual) ? manual : []);
    const used = new Set(sourceIndex.values());
    const holdField = Boolean(currentValue) && (!comparable || ambiguous || manual === "all" ||
      [...manualIndices].some(index => !used.has(index)));
    const liveHashes = [...fingerprints];
    const liveLocks: number[] = [];
    const acceptedLocks: number[] = [];
    const text = blocks.map((block, index) => {
      const previous = sourceIndex.get(index);
      const pinned = previous !== undefined && manualIndices.has(previous);
      if (pinned) liveLocks.push(index);
      if (previous !== undefined && fingerprints[index] === old?.[previous]) {
        if (pinned) acceptedLocks.push(index);
        return { value: reference[previous] };
      }
      const keptValue = pinned && previous !== undefined ? reference[previous] : undefined;
      if (keptValue !== undefined && previous !== undefined && old) liveHashes[index] = old[previous];
      const cachedValue = cached.get(fingerprints[index]);
      if (cachedValue !== undefined) return { value: cachedValue, keptValue };
      if (field === "event_description" && !descriptionNodes(block).some(node => node.textContent?.trim())) {
        return { value: block, keptValue };
      }
      const id = field + "_" + index;
      payload[id] = block;
      return { id, keptValue };
    });
    return [{ field, old, currentValue, fingerprints, holdField, text, liveHashes, liveLocks, acceptedLocks }];
  });

  const translated = Object.keys(payload).length ? await translate(payload) : {};
  for (const plan of plans) {
    const proposals = plan.text.map(piece => {
      if (!piece.id) return piece.value;
      const output = translated[piece.id];
      if (!output?.trim()) throw Error("Translation was incomplete");
      return plan.field === "event_description" ? preserveDescriptionMarkup(payload[piece.id], output) : output;
    });
    const proposal = proposals.join("");
    const value = plan.holdField ? plan.currentValue : proposals.map((piece, index) => plan.text[index].keptValue ?? piece).join("");
    const field = plan.field;
    if (proposal.length > 60000 || value.length > 60000) throw Error("Translated field exceeds the maximum length");
    if (value !== proposal) {
      suggestions[field] = proposal;
      suggestionBlocks[field] = plan.fingerprints;
      suggestionLocks[field] = plan.holdField && locks[field] === "all" ? "all" : plan.acceptedLocks;
    } else {
      delete suggestions[field];
      delete suggestionBlocks[field];
      delete suggestionLocks[field];
    }
    if (plan.holdField && value !== proposal) {
      if (plan.old) sourceBlocks[field] = plan.old;
    } else {
      sourceBlocks[field] = value === proposal ? plan.fingerprints : plan.liveHashes;
      if (plan.liveLocks.length) locks[field] = plan.liveLocks;
      else if (!plan.holdField) delete locks[field];
    }
    if (value || plan.currentValue) fields[field] = value;
    if (current.published && (publishedFields[field] ?? "") === plan.currentValue && (value || plan.currentValue)) {
      nextPublishedFields[field] = value;
    }
  }
  return {
    ...current, fields, sourceLanguage, sourceFingerprint, sourceBlocks, locks, suggestions, suggestionBlocks, suggestionLocks,
    ...(current.published ? { publishedFields: nextPublishedFields } : {}),
  } satisfies EventTranslation;
}
