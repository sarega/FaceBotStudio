export type PublicBrandMode = "hidden" | "subtle" | "full";

export const DEFAULT_PUBLIC_BRAND_LABEL = "Jad108";
export const DEFAULT_PUBLIC_THEME_COLOR = "#2563eb";

export type PublicSponsorEntry = {
  name: string;
  tier: string;
  logoUrl: string;
  linkUrl: string;
};

function normalizeText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function resolvePublicBrandLabel(value: unknown) {
  const label = normalizeText(value);
  return !label || label.toLowerCase() === "meetrix" ? DEFAULT_PUBLIC_BRAND_LABEL : label;
}

export function resolvePublicThemeColor(value: unknown) {
  const normalized = normalizeText(value).toLowerCase();
  return /^#[0-9a-f]{6}$/.test(normalized) ? normalized : DEFAULT_PUBLIC_THEME_COLOR;
}

type PublicEntryParseOptions = {
  preserveEmpty?: boolean;
};

function normalizeSponsorEntry(value: unknown, options?: PublicEntryParseOptions): PublicSponsorEntry | null {
  if (!value || typeof value !== "object") return null;

  const record = value as Record<string, unknown>;
  const entry = {
    name: normalizeText(record.name),
    tier: normalizeText(record.tier),
    logoUrl: normalizeText(record.logoUrl),
    linkUrl: normalizeText(record.linkUrl),
  };

  const hasAnyContent = Boolean(entry.name || entry.tier || entry.logoUrl || entry.linkUrl);
  if (hasAnyContent || options?.preserveEmpty) {
    return entry;
  }
  return null;
}

export function resolvePublicBrandMode(value: unknown): PublicBrandMode {
  const normalized = normalizeText(value).toLowerCase();
  if (normalized === "hidden" || normalized === "full") {
    return normalized;
  }
  return "subtle";
}

export function parsePublicSponsorEntries(value: unknown, options?: PublicEntryParseOptions): PublicSponsorEntry[] {
  if (typeof value !== "string" || !value.trim()) return [];

  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => normalizeSponsorEntry(entry, options))
      .filter((entry): entry is PublicSponsorEntry => Boolean(entry));
  } catch {
    return [];
  }
}

export function serializePublicSponsorEntries(entries: PublicSponsorEntry[], options?: PublicEntryParseOptions) {
  const normalized = entries
    .map((entry) => normalizeSponsorEntry(entry, options))
    .filter((entry): entry is PublicSponsorEntry => Boolean(entry));

  return normalized.length > 0 ? JSON.stringify(normalized, null, 2) : "";
}

function formatTierLabel(tier: string) {
  const normalized = normalizeText(tier)
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
  if (!normalized) return "";

  return normalized.replace(/\b\w/g, (char) => char.toUpperCase());
}

export function groupPublicSponsorsByTier(entries: PublicSponsorEntry[]) {
  const normalized = entries.filter((entry) => entry.name || entry.logoUrl);
  const hasTierLabels = normalized.some((entry) => entry.tier);

  if (!hasTierLabels) {
    return [
      {
        key: "all",
        label: "",
        items: normalized,
      },
    ];
  }

  const groups = new Map<string, PublicSponsorEntry[]>();
  for (const entry of normalized) {
    const key = entry.tier || "other";
    const items = groups.get(key) || [];
    items.push(entry);
    groups.set(key, items);
  }

  return Array.from(groups.entries()).map(([key, items]) => ({
    key,
    label: key === "other" ? "Partners" : formatTierLabel(key),
    items,
  }));
}

export function resolvePublicHeaderColor(value:unknown):string {
  const color=normalizeText(value).toLowerCase();
  return /^#[0-9a-f]{6}$/.test(color)?color:"";
}
export function resolvePublicLayout(value:unknown):"classic"|"centered"|"compact" {
  return value==="centered"||value==="compact"?value:"classic";
}
export function getPublicHeaderForeground(color:string):string {
  const safe=resolvePublicHeaderColor(color);
  if(!safe)return "#1e293b";
  const linear=(v:number)=>{const n=v/255;return n<=.04045?n/12.92:Math.pow((n+.055)/1.055,2.4);};
  const luminance=.2126*linear(parseInt(safe.slice(1,3),16))+.7152*linear(parseInt(safe.slice(3,5),16))+.0722*linear(parseInt(safe.slice(5,7),16));
  return luminance>.179?"#000000":"#ffffff";
}
