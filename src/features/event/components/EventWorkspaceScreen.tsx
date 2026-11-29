import type { EventWorkspaceView } from "../../workspace/session";
import { parseEventLocalizations, normalizeLocale, type EventTranslation, type EventTranslationDrafts } from "../../../lib/eventLocalization";
import { EventScheduleEditor } from "./EventScheduleEditor";
import { resolvePublicHeaderColor, resolvePublicLayout, getPublicHeaderForeground } from "../../../lib/publicEventPageBranding";
import { EventLocalizationPanel } from "./EventLocalizationPanel";
import { EventDescriptionContent } from "../../../components/EventDescriptionContent";
import type { CSSProperties } from "react";
import {
  useState,
  useEffect,
  type ComponentProps,
  type Dispatch,
  type ReactNode,
  type RefObject,
  type SetStateAction,
} from "react";
import {
  Activity,
  AlertCircle,
  Archive,
  ArchiveRestore,
  Bot,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Handshake,
  Link2,
  Mic2,
  Palette,
  PanelRightOpen,
  Pause,
  Play,
  Plus,
  Power,
  QrCode,
  RefreshCw,
  Save,
  Sparkles,
  Send,
  Trash2,
  Upload,
} from "lucide-react";

import { EventDescriptionHtmlEditor } from "../../../components/EventDescriptionHtmlEditor";
import {
  ActionButton,
  CompactStatRow,
  HelpPopover,
  InlineActionsMenu,
  InlineWarning,
  MenuActionItem,
  PageBanner,
  StatusBadge,
  StatusLine,
  type BadgeTone,
} from "../../../components/shared/AppUi";
import {
  PUBLIC_SUMMARY_MAX_CHARS,
  resolveEnglishPublicSlug,
  sanitizeEnglishSlugInput,
  truncatePublicSummary,
} from "../../../lib/publicEventPage";
import {
  parsePublicSponsorEntries,
  resolvePublicBrandMode,
  resolvePublicThemeColor,
  serializePublicSponsorEntries,
  type PublicSponsorEntry,
} from "../../../lib/publicEventPageBranding";
import {
  PUBLIC_EVENT_SECTION_CATALOG,
  parsePublicEventSections,
  parsePublicSpeakerEntries,
  serializePublicEventSections,
  serializePublicSpeakerEntries,
  type PublicEventSectionConfig,
  type PublicEventSectionId,
  type PublicSpeakerEntry,
} from "../../../lib/publicEventPageLayout";
import type {
  AdminEmailStatusResponse,
  EventRecord,
  EventStatus,
  OrganizerProfileRecord,
  Settings,
} from "../../../types";

type PublicSetupPanel = "essentials" | "design" | "people" | "support" | "preview";

const PUBLIC_SETUP_PANELS: Array<{ id: PublicSetupPanel; label: string }> = [
  { id: "essentials", label: "Essentials" },
  { id: "design", label: "Design" },
  { id: "people", label: "People" },
  { id: "support", label: "Support" },
  { id: "preview", label: "Preview" },
];

type TimingInfo = {
  eventCloseLabel: string;
  nowLabel: string;
  registrationLabel: string;
  timeZone: string;
  eventDateLabel: string;
  startLabel: string;
  endLabel: string;
  registrationStatus: string;
  eventScheduleStatus: string;
};

type EventLocationSummary = {
  title: string;
  address: string;
  addressLine: string;
  travelInfo: string;
};

type RegistrationCapacityInfo = {
  limit: number | null;
  isFull: boolean;
};

type MutableEventStatus = Exclude<EventStatus, "closed">;

type EventStatusToggle = {
  nextStatus: MutableEventStatus;
  disabled: boolean;
  tone: ComponentProps<typeof ActionButton>["tone"];
  label: string;
};

type EventWorkspaceScreenProps = {
  channelAssignments?: ReactNode;
  eventWorkspaceView: EventWorkspaceView;
  selectedEvent: EventRecord | null;
  getEventStatusTone: (status: EventRecord["effective_status"]) => BadgeTone;
  getEventStatusLabel: (status: EventRecord["effective_status"] | EventRecord["status"]) => string;
  getRegistrationAvailabilityLabel: (status: EventRecord["registration_availability"]) => string;
  eventSetupDirty: boolean;
  saveEventDetails: () => unknown;
  saveEventLocalization: (updates: Record<string, EventTranslation>) => Promise<void>;
  syncEventLocalization: (locale: string, current: EventTranslation) => Promise<void>;
  savedEventContentLanguage: string;
  translationDrafts: EventTranslationDrafts;
  updateTranslationDrafts: (update: (drafts: EventTranslationDrafts) => EventTranslationDrafts) => void;
  saveEventAndUpdateLanguages: (view: "setup" | "public") => Promise<void>;
  updatingEventTranslations: boolean;
  eventTranslationStatus: string;
  saving: boolean;
  handleUpdateEvent: (changes: {
    status?: MutableEventStatus;
    name?: string;
    successMessage?: string;
    silent?: boolean;
  }) => unknown;
  handleEnableWebRegistration: () => unknown;
  handleSetEventBotEnabled: (enabled: boolean) => unknown;
  eventStatusToggle: EventStatusToggle;
  eventBotRunning: boolean;
  eventLoading: boolean;
  handleCloneEvent: () => unknown;
  handleDeleteEvent: () => unknown;
  timingInfo: TimingInfo;
  eventMessage: string;
  settingsMessage: string;
  settings: Settings;
  setSettings: Dispatch<SetStateAction<Settings>>;
  handleEventDateChange: (value: string) => void;
  eventLocationSummary: EventLocationSummary;
  resolvedEventMapUrl: string;
  eventMapIsGenerated: boolean;
  eventMapEmbedUrl: string;
  registrationCapacity: RegistrationCapacityInfo;
  activeAttendeeCount: number;
  apiFetch?: (input:RequestInfo|URL,init?:RequestInit)=>Promise<Response>;
  handleNavigateToTab: (tabId: string) => void;
  emailReadinessLabel: string;
  emailStatus: AdminEmailStatusResponse | null;
  publicPageEnabled: boolean;
  publicRegistrationEnabled: boolean;
  publicShowSeatAvailability: boolean;
  publicBotEnabled: boolean;
  publicPrivacyEnabled: boolean;
  publicContactEnabled: boolean;
  eventPublicDirty: boolean;
  saveEventPublicPage: () => unknown;
  publicPosterFileInputRef: RefObject<HTMLInputElement | null>;
  handlePublicEventMediaUpload: (file: File, kind: "speaker_photo" | "sponsor_logo" | "cover_image" | "description_image") => Promise<string | null>;
  handlePublicPosterFileUpload: (file: File | null) => unknown;
  publicPosterUploading: boolean;
  publicPagePosterUrl: string;
  selectedEventId: string;
  publicPagePreviewPath: string;
  publicPageAutoSummary: string;
  publicPageSummaryCharCount: number;
  publicTicketRecoveryMode: string;
  publicContactHasContent: boolean;
  publicPageAbsoluteUrl: string;
  copyPublicPageUrlToClipboard: () => unknown;
  publicPageLinkCopied: boolean;
  handleDownloadPublicPageQrPng: () => void;
  publicPageQrDataUrl: string;
  handleDownloadPublicPageQrSvg: () => void;
  publicPageQrSvgMarkup: string;
  publicPageQrError: string;
  publicPageSummary: string;
  attendeeLocationLabel: string;
  organizerProfile: OrganizerProfileRecord | null;
  organizerProfiles: OrganizerProfileRecord[];
  onOrganizerProfileChange: (profileId: string) => void;
  initialSettings: Pick<
    Settings,
    | "event_public_brand_label"
    | "event_public_cta_label"
    | "event_public_privacy_label"
    | "event_public_privacy_text"
    | "event_public_success_message"
  >;
  publicContactIntro: string;
  publicContactMessengerHref: string;
  publicContactLineHref: string;
  publicContactPhoneHref: string;
  eventWorkspacePanel: ReactNode;
  eventWorkspacePanelCollapsed: boolean;
  onToggleEventWorkspacePanelCollapsed: () => void;
};

type PublicEventMediaUploadKind = "speaker_photo" | "sponsor_logo" | "cover_image" | "description_image";

type UploadableImageFieldProps = {
  label: string;
  value: string;
  placeholder: string;
  previewAlt: string;
  uploading: boolean;
  onChange: (value: string) => void;
  onUploadFile: (file: File) => void;
};

function UploadableImageField({
  label,
  value,
  placeholder,
  previewAlt,
  uploading,
  onChange,
  onUploadFile,
}: UploadableImageFieldProps) {
  return (
    <div>
      <label className="mb-1 block text-xs font-bold uppercase text-slate-500">{label}</label>
      <div className="space-y-3">
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          placeholder={placeholder}
        />

        <div className="flex flex-wrap items-center gap-2">
          <label
            className={`inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 ${
              uploading ? "cursor-wait opacity-70" : "cursor-pointer"
            }`}
          >
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0] || null;
                event.currentTarget.value = "";
                if (file) {
                  onUploadFile(file);
                }
              }}
            />
            {uploading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            {uploading ? "Uploading..." : "Upload Image"}
          </label>

          {value ? (
            <ActionButton onClick={() => onChange("")} tone="neutral" className="px-3 text-xs">
              Clear
            </ActionButton>
          ) : null}
        </div>

        {value ? (
          <div className="rounded-[1.25rem] border border-slate-200 bg-slate-50 p-3">
            <div className="flex h-24 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
              <img
                key={value}
                src={value}
                alt={previewAlt}
                className="h-full w-full object-contain"
                loading="lazy"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            </div>
            <p className="mt-2 truncate text-[11px] text-slate-500">{value}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

type SponsorEditorRowProps = {
  entry: PublicSponsorEntry;
  index: number;
  uploading: boolean;
  onChange: (field: keyof PublicSponsorEntry, value: string) => void;
  onUploadFile: (file: File) => void;
  onRemove: () => void;
};

function SponsorEditorRow({ entry, index, uploading, onChange, onUploadFile, onRemove }: SponsorEditorRowProps) {
  return (
    <div className="rounded-[1.5rem] border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">Sponsor {index + 1}</p>
          <p className="mt-1 text-xs text-slate-500">Name or logo is enough to render a sponsor card on the public page.</p>
        </div>
        <ActionButton onClick={onRemove} tone="rose" className="px-3 text-xs">
          <Trash2 className="h-3.5 w-3.5" />
          Remove
        </ActionButton>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Sponsor Name</label>
          <input
            value={entry.name}
            onChange={(event) => onChange("name", event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Brand A"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Tier</label>
          <input
            value={entry.tier}
            onChange={(event) => onChange("tier", event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="main, partner, community"
          />
        </div>

        <UploadableImageField
          label="Logo URL"
          value={entry.logoUrl}
          placeholder="/uploads/sponsors/brand-a.png"
          previewAlt={`${entry.name || `Sponsor ${index + 1}`} logo`}
          uploading={uploading}
          onChange={(value) => onChange("logoUrl", value)}
          onUploadFile={onUploadFile}
        />

        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Link URL</label>
          <input
            value={entry.linkUrl}
            onChange={(event) => onChange("linkUrl", event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="https://example.com"
          />
        </div>
      </div>
    </div>
  );
}

type SpeakerEditorRowProps = {
  entry: PublicSpeakerEntry;
  index: number;
  uploading: boolean;
  onChange: (field: keyof PublicSpeakerEntry, value: string) => void;
  onUploadFile: (file: File) => void;
  onRemove: () => void;
};

function SpeakerEditorRow({ entry, index, uploading, onChange, onUploadFile, onRemove }: SpeakerEditorRowProps) {
  return (
    <div className="rounded-[1.5rem] border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">Speaker {index + 1}</p>
          <p className="mt-1 text-xs text-slate-500">A simple profile card with name, role, company, photo, and short bio.</p>
        </div>
        <ActionButton onClick={onRemove} tone="rose" className="px-3 text-xs">
          <Trash2 className="h-3.5 w-3.5" />
          Remove
        </ActionButton>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Name</label>
          <input
            value={entry.name}
            onChange={(event) => onChange("name", event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Speaker name"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Role / Title</label>
          <input
            value={entry.title}
            onChange={(event) => onChange("title", event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="CEO, Keynote speaker"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Company / Organization</label>
          <input
            value={entry.company}
            onChange={(event) => onChange("company", event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Jad108"
          />
        </div>

        <UploadableImageField
          label="Photo URL"
          value={entry.photoUrl}
          placeholder="/uploads/speakers/jane-doe.jpg"
          previewAlt={entry.name || `Speaker ${index + 1}`}
          uploading={uploading}
          onChange={(value) => onChange("photoUrl", value)}
          onUploadFile={onUploadFile}
        />

        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Bio</label>
          <textarea
            value={entry.bio}
            onChange={(event) => onChange("bio", event.target.value)}
            rows={4}
            className="min-h-[7rem] w-full resize-y rounded-xl border border-slate-200 bg-white p-4 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Short bio or why this speaker matters for the event."
          />
        </div>
      </div>
    </div>
  );
}

export function EventWorkspaceScreen({
  channelAssignments,
  eventWorkspaceView,
  selectedEvent,
  getEventStatusTone,
  getEventStatusLabel,
  getRegistrationAvailabilityLabel,
  eventSetupDirty,
  saveEventDetails,
  saveEventLocalization,
  syncEventLocalization,
  savedEventContentLanguage,
  translationDrafts,
  updateTranslationDrafts,
  saveEventAndUpdateLanguages,
  updatingEventTranslations,
  eventTranslationStatus,
  saving,
  handleUpdateEvent,
  handleEnableWebRegistration,
  handleSetEventBotEnabled,
  eventStatusToggle,
  eventBotRunning,
  eventLoading,
  handleCloneEvent,
  handleDeleteEvent,
  timingInfo,
  eventMessage,
  settingsMessage,
  settings,
  setSettings,
  handleEventDateChange,
  eventLocationSummary,
  resolvedEventMapUrl,
  eventMapIsGenerated,
  eventMapEmbedUrl,
  registrationCapacity,
  activeAttendeeCount,
  apiFetch,
  handleNavigateToTab,
  emailReadinessLabel,
  emailStatus,
  publicPageEnabled,
  publicRegistrationEnabled,
  publicShowSeatAvailability,
  publicBotEnabled,
  publicPrivacyEnabled,
  publicContactEnabled,
  eventPublicDirty,
  saveEventPublicPage,
  publicPosterFileInputRef,
  handlePublicEventMediaUpload,
  handlePublicPosterFileUpload,
  publicPosterUploading,
  publicPagePosterUrl,
  selectedEventId,
  publicPagePreviewPath,
  publicPageAutoSummary,
  publicPageSummaryCharCount,
  publicTicketRecoveryMode,
  publicContactHasContent,
  publicPageAbsoluteUrl,
  copyPublicPageUrlToClipboard,
  publicPageLinkCopied,
  handleDownloadPublicPageQrPng,
  publicPageQrDataUrl,
  handleDownloadPublicPageQrSvg,
  publicPageQrSvgMarkup,
  publicPageQrError,
  publicPageSummary,
  attendeeLocationLabel,
  organizerProfile,
  organizerProfiles,
  onOrganizerProfileChange,
  initialSettings,
  publicContactIntro,
  publicContactMessengerHref,
  publicContactLineHref,
  publicContactPhoneHref,
  eventWorkspacePanel,
  eventWorkspacePanelCollapsed,
  onToggleEventWorkspacePanelCollapsed,
}: EventWorkspaceScreenProps) {
  const [paidSeats,setPaidSeats]=useState<{eventId:string;capacity:number;occupied:number}|null>(null);
  useEffect(()=>{
    if(!apiFetch || !selectedEventId)return;
    const controller=new AbortController();
    apiFetch("/api/events/"+encodeURIComponent(selectedEventId)+"/paid-registration/summary",
      {signal:controller.signal}).then(async response=>{
      if(!response.ok)throw new Error("No paid summary");
      return response.json();
    }).then(data=>{
      if(controller.signal.aborted)return;
      const summary=data.summary;
      setPaidSeats(summary ? {eventId:selectedEventId,
        capacity:Number(summary.capacity),
        occupied:Number(summary.confirmed_attendees)+Number(summary.held_attendees)} : null);
    }).catch(()=>{if(!controller.signal.aborted)setPaidSeats(null);});
    return () => controller.abort();
  }, [apiFetch, selectedEventId]);
  const canUpdateLanguages = !!normalizeLocale(savedEventContentLanguage) &&
    Object.entries(parseEventLocalizations(settings.event_translations_json)).some(([locale, record]) =>
      locale !== normalizeLocale(settings.event_content_language) && record.autoUpdate !== false,
    );
  const currentPaidSeats=paidSeats?.eventId===selectedEventId?paidSeats:null;
  const [mobileWorkspaceBrowserOpen, setMobileWorkspaceBrowserOpen] = useState(false);
  const [publicMediaUploadKey, setPublicMediaUploadKey] = useState("");
  const [publicSetupPanel, setPublicSetupPanel] = useState<PublicSetupPanel>("essentials");
  const publicBrandMode = resolvePublicBrandMode(settings.event_public_brand_mode);
  const publicThemeColor = resolvePublicThemeColor(settings.event_public_theme_color);
  const publicHeaderColor = resolvePublicHeaderColor(settings.event_public_header_color);
  const publicLayout = resolvePublicLayout(settings.event_public_layout);
  const [previewDevice,setPreviewDevice]=useState<"desktop"|"mobile">("desktop");
  const publicBrandVisible = publicBrandMode !== "hidden";
  const publicBrandLabel = settings.event_public_brand_label.trim() || initialSettings.event_public_brand_label;
  const publicSectionEntries = parsePublicEventSections(settings.event_public_sections_json);
  const publicSpeakerEntries = parsePublicSpeakerEntries(settings.event_public_speakers_json, { preserveEmpty: true });
  const publicSponsorEntries = parsePublicSponsorEntries(settings.event_public_sponsors_json, { preserveEmpty: true });
  const organizerVisible = Boolean(
    settings.event_public_organizer_name.trim()
    || settings.event_public_organizer_logo_url.trim()
    || settings.event_public_organizer_description.trim()
    || settings.event_public_organizer_contact_text.trim(),
  );
  const publicBrandModeLabel = publicBrandMode === "full" ? "Full" : publicBrandMode === "hidden" ? "Hidden" : "Subtle";
  const activeMainSectionLabels = publicSectionEntries
    .filter((section) => section.enabled)
    .map((section) => PUBLIC_EVENT_SECTION_CATALOG.find((item) => item.id === section.id)?.label || section.id);

  const updatePublicSponsorEntries = (updater: (entries: PublicSponsorEntry[]) => PublicSponsorEntry[]) => {
    setSettings((current) => ({
      ...current,
      event_public_sponsors_json: serializePublicSponsorEntries(
        updater(parsePublicSponsorEntries(current.event_public_sponsors_json, { preserveEmpty: true })),
        { preserveEmpty: true },
      ),
    }));
  };
  const updatePublicSpeakerEntries = (updater: (entries: PublicSpeakerEntry[]) => PublicSpeakerEntry[]) => {
    setSettings((current) => ({
      ...current,
      event_public_speakers_json: serializePublicSpeakerEntries(
        updater(parsePublicSpeakerEntries(current.event_public_speakers_json, { preserveEmpty: true })),
        { preserveEmpty: true },
      ),
    }));
  };
  const updatePublicSectionEntries = (updater: (entries: PublicEventSectionConfig[]) => PublicEventSectionConfig[]) => {
    setSettings((current) => ({
      ...current,
      event_public_sections_json: serializePublicEventSections(
        updater(parsePublicEventSections(current.event_public_sections_json)).map((entry, index) => ({
          ...entry,
          order: (index + 1) * 10,
        })),
      ),
    }));
  };
  const uploadPublicEventMediaForField = async ({
    file,
    kind,
    uploadKey,
    applyUrl,
  }: {
    file: File;
    kind: PublicEventMediaUploadKind;
    uploadKey: string;
    applyUrl: (url: string) => void;
  }) => {
    setPublicMediaUploadKey(uploadKey);
    try {
      const uploadedUrl = await handlePublicEventMediaUpload(file, kind);
      if (uploadedUrl) {
        applyUrl(uploadedUrl);
      }
    } finally {
      setPublicMediaUploadKey((current) => (current === uploadKey ? "" : current));
    }
  };

  return (
    <div className="space-y-3 overflow-x-hidden">
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12 xl:items-start">
        <div className={`min-w-0 space-y-3 xl:self-start ${eventWorkspacePanelCollapsed ? "xl:col-span-12" : "xl:col-span-7"}`}>
          {eventWorkspaceView === "setup" ? (
            <>
              <div className="surface-panel surface-panel-blue rounded-2xl p-3 sm:p-4">
                <div className="mb-3 flex flex-col gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="flex items-center gap-2 text-lg font-semibold">
                        <Bot className="h-5 w-5 text-blue-600" />
                        Event Information
                      </h3>
                      <HelpPopover label="Open note for Event Information">
                        Core event identity, timing, and venue details live here. Keep the canonical schedule and location clean so public page, chat, tickets, and email all render the same source of truth.
                      </HelpPopover>
                      {selectedEvent && (
                        <StatusBadge tone={getEventStatusTone(selectedEvent.effective_status)}>
                          {getEventStatusLabel(selectedEvent.effective_status)}
                        </StatusBadge>
                      )}
                    </div>
                    <StatusLine
                      className="mt-1"
                      items={[
                        selectedEvent ? <>Mode {getEventStatusLabel(selectedEvent.status)}</> : null,
                        selectedEvent?.registration_availability && selectedEvent.registration_availability !== "open"
                          ? <>Registration {getRegistrationAvailabilityLabel(selectedEvent.registration_availability)}</>
                          : "Registration open",
                        selectedEvent?.effective_status === "active"
                          ? eventBotRunning ? "Bot running" : "Bot paused"
                          : "Bot stopped",
                        eventSetupDirty ? "Unsaved changes" : "All changes saved",
                      ]}
                    />
                  </div>
                  <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-start">
                    <ActionButton
                      onClick={() => void saveEventDetails()}
                      disabled={saving || updatingEventTranslations}
                      tone={canUpdateLanguages ? "neutral" : "blue"}
                      active={!canUpdateLanguages}
                      className="text-sm shrink-0"
                    >
                      {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      Save Event Setup
                    </ActionButton>
                    {canUpdateLanguages && <ActionButton
                      onClick={() => void saveEventAndUpdateLanguages("setup")}
                      disabled={saving || updatingEventTranslations}
                      tone="blue" active className="text-sm shrink-0"
                    >
                      <RefreshCw className={updatingEventTranslations ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
                      บันทึกและอัปเดตทุกภาษา
                    </ActionButton>}
                    {eventTranslationStatus && <p role="status" className="w-full self-center text-xs text-slate-600">{eventTranslationStatus}</p>}
                    <ActionButton
                      onClick={() => void handleUpdateEvent({ status: eventStatusToggle.nextStatus })}
                      disabled={eventStatusToggle.disabled}
                      tone={eventStatusToggle.tone}
                      active={eventStatusToggle.nextStatus === "active"}
                      className="text-sm shrink-0"
                    >
                      {eventLoading
                        ? <RefreshCw className="h-4 w-4 animate-spin" />
                        : eventStatusToggle.nextStatus === "active"
                        ? <Power className="h-4 w-4" />
                        : <Activity className="h-4 w-4" />}
                      {eventStatusToggle.label}
                    </ActionButton>
                    <ActionButton
                      onClick={() => void handleSetEventBotEnabled(!eventBotRunning)}
                      disabled={!selectedEvent || selectedEvent.effective_status !== "active" || eventLoading || saving}
                      tone={eventBotRunning ? "amber" : "emerald"}
                      active={!eventBotRunning}
                      className="text-sm shrink-0"
                    >
                      {eventBotRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      {eventBotRunning ? "Pause Bot" : "Resume Bot"}
                    </ActionButton>
                    {selectedEvent && (
                      <InlineActionsMenu label="Event Actions" tone="neutral">
                        <MenuActionItem
                          onClick={() => void handleCloneEvent()}
                          disabled={!selectedEvent || eventLoading}
                          tone="neutral"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span className="font-medium">Clone Event</span>
                        </MenuActionItem>
                        {!selectedEvent.is_default && selectedEvent.status !== "inactive" && selectedEvent.status !== "archived" && (
                          <MenuActionItem
                            onClick={() => void handleUpdateEvent({ status: "inactive" })}
                            disabled={!selectedEvent || eventLoading}
                            tone="neutral"
                            className="mt-1"
                          >
                            <Power className="h-3.5 w-3.5" />
                            <span className="font-medium">Stop Event</span>
                          </MenuActionItem>
                        )}
                        {!selectedEvent.is_default && selectedEvent.status !== "archived" && (
                          <MenuActionItem
                            onClick={() => void handleUpdateEvent({ status: "archived" })}
                            disabled={!selectedEvent || eventLoading}
                            tone="neutral"
                            className="mt-1"
                          >
                            <Archive className="h-3.5 w-3.5" />
                            <span className="font-medium">Archive Event</span>
                          </MenuActionItem>
                        )}
                        {!selectedEvent.is_default && selectedEvent.status === "archived" && (
                          <MenuActionItem
                            onClick={() => void handleUpdateEvent({ status: "inactive" })}
                            disabled={!selectedEvent || eventLoading}
                            tone="neutral"
                            className="mt-1"
                          >
                            <ArchiveRestore className="h-3.5 w-3.5" />
                            <span className="font-medium">Restore Archived</span>
                          </MenuActionItem>
                        )}
                        {!selectedEvent.is_default && selectedEvent.status === "archived" && (
                          <MenuActionItem
                            onClick={() => void handleDeleteEvent()}
                            disabled={!selectedEvent || eventLoading}
                            tone="rose"
                            className="mt-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span className="font-medium">Delete Event</span>
                          </MenuActionItem>
                        )}
                        {!selectedEvent.is_default && selectedEvent.status !== "cancelled" && selectedEvent.status !== "archived" && (
                          <MenuActionItem
                            onClick={() => void handleUpdateEvent({ status: "cancelled" })}
                            disabled={!selectedEvent || eventLoading}
                            tone="rose"
                            className="mt-1"
                          >
                            <AlertCircle className="h-3.5 w-3.5" />
                            <span className="font-medium">Cancel Event</span>
                          </MenuActionItem>
                        )}
                      </InlineActionsMenu>
                    )}
                    {eventWorkspacePanelCollapsed && (
                      <button
                        type="button"
                        onClick={onToggleEventWorkspacePanelCollapsed}
                        className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-blue-300 hover:text-blue-600 xl:inline-flex"
                        title="Show Event Workspace"
                        aria-label="Show Event Workspace"
                      >
                        <PanelRightOpen className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {selectedEvent?.effective_status === "closed" && (
                  <PageBanner tone="amber" icon={<AlertCircle className="h-4 w-4" />} className="mb-4">
                    Registration closed automatically when the event window ended at {timingInfo.eventCloseLabel}. Current system time is {timingInfo.nowLabel}.
                  </PageBanner>
                )}
                {selectedEvent
                  && selectedEvent.effective_status !== "closed"
                  && selectedEvent.effective_status !== "cancelled"
                  && selectedEvent.effective_status !== "archived"
                  && selectedEvent.registration_availability
                  && selectedEvent.registration_availability !== "open" && (
                    <PageBanner tone="amber" icon={<AlertCircle className="h-4 w-4" />} className="mb-4">
                      Registration {getRegistrationAvailabilityLabel(selectedEvent.registration_availability).toLowerCase()}. Existing attendees can still check in.
                    </PageBanner>
                )}

                {(eventMessage || settingsMessage) && (
                  <div className="mb-4 space-y-1">
                    {eventMessage && (
                      <p className={`text-xs ${eventMessage.toLowerCase().includes("failed") || eventMessage.toLowerCase().includes("error") ? "text-rose-600" : "text-emerald-600"}`}>
                        {eventMessage}
                      </p>
                    )}
                    {settingsMessage && (
                      <p className={`text-xs ${settingsMessage.toLowerCase().includes("failed") || settingsMessage.toLowerCase().includes("error") ? "text-rose-600" : "text-emerald-600"}`}>
                        {settingsMessage}
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <EventLocalizationPanel key={selectedEventId} settings={settings}
                    onChange={patch => setSettings(current => ({ ...current, ...patch }))}
                    onSave={saveEventLocalization} onSync={syncEventLocalization} savedLanguage={savedEventContentLanguage}
                    drafts={translationDrafts} updateDrafts={updateTranslationDrafts}
                    saving={saving || updatingEventTranslations} onUploadImage={file => handlePublicEventMediaUpload(file, "description_image")} />

                  <div className="md:col-span-2">
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Event type</label>
                    <select value={settings.event_type} onChange={(event) => setSettings({ ...settings, event_type: event.target.value as typeof settings.event_type })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                      <option value="single">Single Event</option><option value="recurring">Recurring Event</option><option value="campaign">Ongoing Campaign</option>
                    </select>
                    {settings.event_type === "campaign" && <p className="mt-1 text-xs text-slate-500">Agent scope: This Campaign Only. The existing Global System Prompt is inherited. Add campaign-specific instructions in Event Context. No booking tools.</p>}
                    {settings.event_type !== "single" && <EventScheduleEditor key={selectedEventId} raw={settings.event_schedule_json}
                      timezone={settings.event_timezone} onChange={value => setSettings(current => ({ ...current, event_schedule_json: value }))} />}
                    {settings.event_type !== "single" && !settings.event_schedule_json && <label className="mt-3 block text-xs font-bold uppercase text-slate-500">Recurring schedule (local time)<textarea value={settings.event_recurring_schedule} onChange={(event) => setSettings({ ...settings, event_recurring_schedule: event.target.value })} placeholder="Every Sunday, 10:00–12:00" className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm normal-case font-normal" /></label>}
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Organizer</label>
                            {organizerProfiles.length > 0 ? (
                              <select
                                aria-label="Event organizer"
                                value={settings.event_public_organizer_profile_id}
                                onChange={(event) => onOrganizerProfileChange(event.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="">Default organizer</option>
                                {organizerProfiles.map((profile) => {
                                  const profileId = profile.organizer_profile_id || profile.id || "";
                                  return <option key={profileId} value={profileId}>{profile.name || profile.display_name || profile.organization_name || "Organizer"}</option>;
                                })}
                              </select>
                            ) : (
                              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">ยังไม่มี Organizer ใน directory</div>
                            )}
                    <p className="mt-1 text-xs text-slate-500">เลือกผู้จัดงาน แล้วกด Save เพื่อบันทึก Event นี้</p>
                  </div>

                  <div className="md:col-span-2">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Event Starts</label>
                        <input
                          type="datetime-local"
                          value={settings.event_date}
                          onChange={(event) => handleEventDateChange(event.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Event Ends (Optional)</label>
                        <input
                          type="datetime-local"
                          value={settings.event_end_date}
                          onChange={(event) => setSettings({ ...settings, event_end_date: event.target.value })}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {settings.event_type !== "single" ? "Leave the end date blank to keep this recurring activity or campaign active indefinitely." : "Event Ends auto-fills to 2 hours later after you set Event Starts. Adjust it if the session runs longer."}
                    </p>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Time Zone</label>
                    <input
                      value={settings.event_timezone}
                      onChange={(event) => setSettings({ ...settings, event_timezone: event.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="e.g. Asia/Bangkok"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <div className="border-t border-slate-200 pt-4">
                      <div className="mb-4 flex items-start justify-between gap-3">
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900">Location Details</h4>
                          <p className="mt-1 text-xs text-slate-500">Venue, room, map link, and travel guidance.</p>
                        </div>
                        <HelpPopover label="Open note for Location Details">
                          Separate venue name, room detail, address, map URL, and travel instructions so attendee-facing previews stay consistent across ticket delivery, public page, bot answers, and mail templates.
                        </HelpPopover>
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Venue Name</label>
                          <input
                            value={settings.event_venue_name}
                            onChange={(event) => setSettings({ ...settings, event_venue_name: event.target.value })}
                            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="e.g. Dhakbwan Resort"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Room / Floor / Hall</label>
                          <input
                            value={settings.event_room_detail}
                            onChange={(event) => setSettings({ ...settings, event_room_detail: event.target.value })}
                            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="e.g. Main Hall, 3rd Floor"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Address / Location</label>
                          <input
                            value={settings.event_location}
                            onChange={(event) => setSettings({ ...settings, event_location: event.target.value })}
                            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="e.g. Tech Plaza, Bangkok"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Google Maps URL</label>
                          <input
                            value={settings.event_map_url}
                            onChange={(event) => setSettings({ ...settings, event_map_url: event.target.value })}
                            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="https://maps.app.goo.gl/..."
                          />
                          <p className="mt-1 text-[11px] text-slate-500">
                            Leave blank to auto-generate a Google Maps search link from Venue Name and Address.
                          </p>
                        </div>

                        <div className="md:col-span-2">
                          <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Travel Instructions</label>
                          <textarea
                            value={settings.event_travel}
                            onChange={(event) => setSettings({ ...settings, event_travel: event.target.value })}
                            rows={4}
                            className="min-h-[6.5rem] w-full resize-y rounded-xl border border-slate-200 bg-white p-4 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="How to get there?"
                          />
                        </div>

                        <div className="surface-frame md:col-span-2 rounded-2xl p-4">
                          <div className="mb-3 flex items-center justify-between gap-3">
                            <div>
                              <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Attendee Preview</p>
                              <p className="mt-1 text-sm font-semibold text-slate-900">
                                {eventLocationSummary.title || eventLocationSummary.address || "Location details will appear here"}
                              </p>
                              {eventLocationSummary.title && eventLocationSummary.addressLine && (
                                <p className="mt-1 text-xs text-slate-500">{eventLocationSummary.addressLine}</p>
                              )}
                            </div>
                            {resolvedEventMapUrl && (
                              <a
                                href={resolvedEventMapUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-blue-200 hover:text-blue-600"
                              >
                                <Link2 className="h-3.5 w-3.5" />
                                {eventMapIsGenerated ? "Generated Map" : "Map Link"}
                              </a>
                            )}
                          </div>

                          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                            {eventMapEmbedUrl ? (
                              <iframe
                                title="Event location map preview"
                                src={eventMapEmbedUrl}
                                className="h-80 w-full border-0"
                                loading="lazy"
                                referrerPolicy="no-referrer-when-downgrade"
                                allowFullScreen
                              />
                            ) : (
                              <div className="flex h-80 flex-col items-center justify-center gap-2 px-6 text-center text-sm text-slate-500">
                                <Link2 className="h-5 w-5 text-slate-400" />
                                <p>Add Venue Name and Address to preview a map here.</p>
                              </div>
                            )}
                          </div>

                          {eventLocationSummary.travelInfo && (
                            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Travel Info</p>
                              <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-600">{eventLocationSummary.travelInfo}</p>
                            </div>
                          )}

                          {resolvedEventMapUrl && (
                            <div className="surface-tile mt-3 rounded-xl px-3 py-2 text-xs text-slate-600">
                              <span className="font-semibold text-slate-700">
                                {eventMapIsGenerated ? "Auto-generated map link:" : "Saved map link:"}
                              </span>{" "}
                              <a
                                href={resolvedEventMapUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="break-all text-blue-600 hover:text-blue-700"
                              >
                                {resolvedEventMapUrl}
                              </a>
                            </div>
                          )}
                          {eventMapIsGenerated && (
                            <p className="mt-2 text-[11px] text-slate-500">
                              The preview and outgoing map links currently use a Google Maps search built from your venue and address.
                            </p>
                          )}
                          {!resolvedEventMapUrl && (
                            <p className="mt-2 text-[11px] text-slate-500">
                              Add a venue and address, or paste a Google Maps URL, to enable map preview and outbound map sharing.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="surface-panel surface-panel-emerald rounded-2xl p-3 sm:p-4">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="flex items-center gap-2 text-lg font-semibold">
                        <Activity className="h-5 w-5 text-blue-600" />
                        Registration Rules
                      </h3>
                      <HelpPopover label="Open note for Registration Rules">
                        Registration availability depends on the event time zone, registration open/close range, event window, and capacity guardrails. Use this section to define exactly when attendees can register and how duplicate handling should behave.
                      </HelpPopover>
                    </div>
                    <StatusLine
                      className="mt-1"
                      items={[
                        <>Window {timingInfo.registrationLabel}</>,
                        currentPaidSeats ?
                          "Paid capacity "+String(activeAttendeeCount+currentPaidSeats.occupied)+"/"+String(currentPaidSeats.capacity) :
                          registrationCapacity.limit === null ? "Unlimited capacity" :
                            "Legacy capacity "+String(activeAttendeeCount)+"/"+String(registrationCapacity.limit),
                        settings.reg_unique_name !== "0" ? "Duplicate guard on" : "Duplicate guard off",
                      ]}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
                      {currentPaidSeats?"Legacy Max Capacity":"Max Capacity"}
                    </label>
                    {currentPaidSeats&&<p className="mb-2 text-xs text-amber-700">
                      Paid Registration: {activeAttendeeCount+currentPaidSeats.occupied}/{currentPaidSeats.capacity} seats.
                      Paid seat capacity is configured under Registration Settings, not this legacy field.
                    </p>}
                    <input
                      type="number"
                      value={settings.reg_limit}
                      onChange={(event) => setSettings({ ...settings, reg_limit: event.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Open Date</label>
                    <input
                      type="datetime-local"
                      value={settings.reg_start}
                      onChange={(event) => setSettings({ ...settings, reg_start: event.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Close Date</label>
                    <input
                      type="datetime-local"
                      value={settings.reg_end}
                      onChange={(event) => setSettings({ ...settings, reg_end: event.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
                  <CircleHelp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>
                    Auto-suggested to 17:00 on the day before the event so registration does not stay open into the event itself.
                  </span>
                </div>
                <div className="mt-3 border-t border-slate-200 pt-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">Duplicate Name Guard</p>
                        <p className="mt-1 text-xs text-slate-500">One ticket per full name, if enabled.</p>
                      </div>
                      <HelpPopover label="Open note for Duplicate Name Guard">
                        When enabled, the event blocks a second registration with the same first and last name. Phone number and email address can still repeat, which is useful for family or shared-contact flows.
                      </HelpPopover>
                    </div>
                    <label className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        checked={settings.reg_unique_name !== "0"}
                        onChange={(event) =>
                          setSettings({
                            ...settings,
                            reg_unique_name: event.target.checked ? "1" : "0",
                          })}
                      />
                      One ticket per full name
                    </label>
                  </div>
                </div>
                <CompactStatRow
                  className="mt-4 rounded-2xl px-4 py-3"
                  stats={[
                    { label: "Current", value: timingInfo.nowLabel },
                    { label: "Time Zone", value: timingInfo.timeZone },
                    { label: "Opens", value: timingInfo.startLabel },
                    { label: "Closes", value: timingInfo.endLabel },
                  ]}
                />
                <div className="surface-dashed mt-4 rounded-2xl border border-dashed px-4 py-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">Transactional Mail</p>
                        <p className="mt-1 text-xs text-slate-500">Mail templates now live in the dedicated workspace.</p>
                      </div>
                      <HelpPopover label="Open note for Transactional Mail">
                        Registration confirmation, ticket delivery, and future event update templates are edited in the Mail workspace so messaging can evolve independently from registration rules and event setup.
                      </HelpPopover>
                    </div>
                    <ActionButton
                      onClick={() => handleNavigateToTab("mail")}
                      tone="neutral"
                      className="px-3 text-xs"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Open Mail Workspace
                    </ActionButton>
                  </div>
                  <CompactStatRow
                    className="mt-4 rounded-2xl px-4 py-3"
                    stats={[
                      {
                        label: "Registration Email",
                        value: settings.confirmation_email_enabled === "1" ? "On" : "Off",
                        tone: settings.confirmation_email_enabled === "1" ? "emerald" : "neutral",
                      },
                      { label: "Readiness", value: emailReadinessLabel },
                    ]}
                  />
                  <p className="mt-3 break-all text-[11px] text-slate-600">
                    <span className="font-semibold text-slate-700">Sender:</span>{" "}
                    {emailStatus?.fromAddress || "Not set"}
                  </p>
                </div>
                {timingInfo.registrationStatus === "invalid" && (
                  <InlineWarning tone="rose" className="mt-3">
                    Close Date is earlier than Open Date. Fix the range first; otherwise registration will stay unavailable.
                  </InlineWarning>
                )}
                {timingInfo.eventScheduleStatus === "invalid" && (
                  <InlineWarning tone="rose" className="mt-3">
                    Event end time is earlier than Event start time. Fix the event window first so the schedule is clear across chat, tickets, and email.
                  </InlineWarning>
                )}
                {registrationCapacity.isFull && (
                  <InlineWarning tone="amber" className="mt-3">
                    Capacity is full. New registrations are blocked until you increase the limit or cancel an attendee.
                  </InlineWarning>
                )}
              </div>
              {channelAssignments}
            </>
          ) : (
            <>
              <div className="surface-panel surface-panel-violet rounded-2xl p-3 sm:p-4">
                <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="flex items-center gap-2 text-lg font-semibold">
                        <Eye className="h-5 w-5 text-blue-600" />
                        Public Event Page
                      </h3>
                      <HelpPopover label="Open note for Public Event Page">
                        This workspace stages the public-facing route: poster, summary, registration form, ticket recovery, privacy note, contact options, and help chat. Keep attendee-facing language here instead of mixing it into internal event operations.
                      </HelpPopover>
                      <StatusBadge tone={publicPageEnabled ? "emerald" : "neutral"}>
                        {publicPageEnabled ? "enabled" : "draft"}
                      </StatusBadge>
                    </div>
                      <StatusLine
                        className="mt-1"
                        items={[
                          publicPageEnabled ? "Attendee page available" : "Attendee page hidden",
                          settings.event_public_ticketing_mode === "customer"
                            ? "Jad108 seat checkout"
                            : settings.event_public_ticketing_mode === "external"
                            ? "External ticketing"
                            : publicRegistrationEnabled ? "Registration enabled" : "Registration disabled",
                          eventPublicDirty ? "Unsaved changes" : "All changes saved",
                        ]}
                      />
                  </div>
                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-end">
                    <ActionButton
                      onClick={() => window.open(publicPagePreviewPath, "_blank", "noopener,noreferrer")}
                      disabled={!publicPageEnabled}
                      tone="neutral"
                      className="w-full text-sm sm:w-auto sm:shrink-0"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Open Public Page
                    </ActionButton>
                    <ActionButton
                      onClick={() => void saveEventPublicPage()}
                      disabled={saving || updatingEventTranslations}
                      tone={canUpdateLanguages ? "neutral" : "blue"}
                      active={!canUpdateLanguages}
                      className="w-full text-sm sm:w-auto sm:shrink-0"
                    >
                      {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      Save Public Page
                    </ActionButton>
                    {canUpdateLanguages && <ActionButton
                      onClick={() => void saveEventAndUpdateLanguages("public")}
                      disabled={saving || updatingEventTranslations}
                      tone="blue" active className="text-sm shrink-0"
                    >
                      <RefreshCw className={updatingEventTranslations ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
                      บันทึกและอัปเดตทุกภาษา
                    </ActionButton>}
                    {eventTranslationStatus && <p role="status" className="w-full self-center text-xs text-slate-600">{eventTranslationStatus}</p>}
                    {eventWorkspacePanelCollapsed && (
                      <button
                        type="button"
                        onClick={onToggleEventWorkspacePanelCollapsed}
                        className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-blue-300 hover:text-blue-600 xl:inline-flex"
                        title="Show Event Workspace"
                        aria-label="Show Event Workspace"
                      >
                        <PanelRightOpen className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {(eventMessage || settingsMessage) && (
                  <div className="mb-4 space-y-1">
                    {eventMessage && (
                      <p className={`text-xs ${eventMessage.toLowerCase().includes("failed") || eventMessage.toLowerCase().includes("error") ? "text-rose-600" : "text-emerald-600"}`}>
                        {eventMessage}
                      </p>
                    )}
                    {settingsMessage && (
                      <p className={`text-xs ${settingsMessage.toLowerCase().includes("failed") || settingsMessage.toLowerCase().includes("error") ? "text-rose-600" : "text-emerald-600"}`}>
                        {settingsMessage}
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="md:col-span-2 border-t border-slate-200 pt-4">
                    <div className="mb-4 flex items-start justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-semibold text-slate-900">Public Page Builder</h4>
                      </div>
                      <HelpPopover label="Open note for Public Page Builder">
                        Essentials contains the settings needed to publish. Design controls the visual page. People contains profile and partner records. Support contains human contact paths, and Preview shows the final content hierarchy.
                      </HelpPopover>
                    </div>

                    <nav className="public-setup-tabs sticky top-3 z-20 mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-50/95 p-1.5 shadow-sm backdrop-blur sm:grid-cols-5" aria-label="Public page setup areas">
                      {PUBLIC_SETUP_PANELS.map((panel) => (
                        <button
                          key={panel.id}
                          type="button"
                          onClick={() => setPublicSetupPanel(panel.id)}
                          className={`rounded-xl px-3 py-2.5 text-center transition-all ${publicSetupPanel === panel.id ? "bg-white text-blue-700 shadow-sm ring-1 ring-blue-100" : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"}`}
                        >
                          <span className="block text-xs font-bold">{panel.label}</span>
                        </button>
                      ))}
                    </nav>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div className={`${publicSetupPanel === "essentials" ? "flex" : "hidden"} md:col-span-2 flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4`}>
                        <div className="mb-1 w-full">
                          <p className="text-sm font-semibold text-slate-900">Publishing & registration</p>
                          <p className="mt-1 text-xs text-slate-600">Open free web registration without connecting Facebook or displaying the event in the public catalog.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleEnableWebRegistration()}
                          disabled={eventLoading}
                          className="w-full rounded-xl border border-blue-300 bg-blue-50 px-4 py-3 text-left text-sm font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
                        >
                          Enable web registration + AI chat now (Free Event)
                        </button>
                        <label className="block w-full rounded-xl border border-blue-200 bg-white p-3 text-sm font-semibold">
                          Event visibility
                          <select className="mt-2 block w-full rounded-lg border border-slate-200 p-2" value={!publicPageEnabled ? "private" : settings.event_catalog_visible === "1" ? "public" : "unlisted"}
                            onChange={(event) => setSettings({ ...settings, event_public_page_enabled: event.target.value === "private" ? "0" : "1", event_catalog_visible: event.target.value === "public" ? "1" : "0" })}>
                            <option value="public">Public — show in All Events when Live</option>
                            <option value="unlisted">Unlisted — direct link only</option>
                            <option value="private">Private — public page disabled</option>
                          </select>
                          <span className="mt-1 block text-xs font-normal text-slate-500">Registration and ticketing are optional. Save Publishing settings to apply visibility.</span>
                        </label>
                        {settings.event_public_ticketing_mode === "inline" && <label className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            checked={publicRegistrationEnabled}
                            onChange={(event) =>
                              setSettings({
                                ...settings,
                                event_public_registration_enabled: event.target.checked ? "1" : "0",
                              })}
                          />
                          Inline registration
                        </label>}
                        <label className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            checked={settings.direct_ticketing_public_enabled === "1"}
                            disabled={!publicPageEnabled}
                            onChange={(event) => setSettings({ ...settings, direct_ticketing_public_enabled: event.target.checked ? "1" : "0" })}
                          />
                          Public seat inventory enabled
                        </label>
                        <label className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            checked={settings.customer_ticketing_enabled === "1"}
                            disabled={settings.direct_ticketing_public_enabled !== "1" || !publicPageEnabled}
                            onChange={(event) => setSettings({
                              ...settings,
                              customer_ticketing_enabled: event.target.checked ? "1" : "0",
                              event_public_ticketing_mode: event.target.checked
                                ? "customer"
                                : settings.event_public_ticketing_mode === "customer" ? "inline" : settings.event_public_ticketing_mode,
                            })}
                          />
                          Customer account checkout
                        </label>
                        {settings.customer_ticketing_enabled === "1" && <div className="ticketing-settings-card w-full rounded-xl border border-blue-100 bg-blue-50/60 p-3">
                          <div className="grid gap-3 md:grid-cols-4">
                            <label>
                              <span className="ticketing-settings-label mb-1 block text-xs font-bold uppercase">Max seats / order</span>
                              <input type="number" min="1" max="12" value={settings.customer_ticket_max_seats || "6"} onChange={(event) => setSettings({ ...settings, customer_ticket_max_seats: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500" />
                            </label>
                            <label>
                              <span className="ticketing-settings-label mb-1 block text-xs font-bold uppercase">Platform fee %</span>
                              <input type="number" min="0" max="100" step="0.01" value={settings.platform_fee_value || "0"} onChange={(event) => setSettings({ ...settings, platform_fee_value: event.target.value, platform_fee_type: "percent" })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500" />
                            </label>
                            <label>
                              <span className="ticketing-settings-label mb-1 block text-xs font-bold uppercase">Payment fee (THB)</span>
                              <input type="number" min="0" step="0.01" value={settings.payment_fee_value || "0"} onChange={(event) => setSettings({ ...settings, payment_fee_value: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500" />
                            </label>
                            <label>
                              <span className="ticketing-settings-label mb-1 block text-xs font-bold uppercase">Tax rate %</span>
                              <input type="number" min="0" max="100" step="0.01" value={settings.tax_rate_percent || "0"} onChange={(event) => setSettings({ ...settings, tax_rate_percent: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500" />
                            </label>
                          </div>
                          <p className="ticketing-settings-hint mt-2 text-xs">Select “Sell seats on Jad108” below to make this the public event CTA. Checkout stays gated by deployment flags and requires a verified customer account. PromptPay QR is used for the pilot.</p>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-blue-100/70 pt-3">
                            <p className="ticketing-settings-hint text-xs">Rounds, prices, and seats are sourced from Direct Ticketing.</p>
                            <ActionButton type="button" onClick={() => handleNavigateToTab("direct_tickets")} tone="neutral" className="px-3 text-xs">
                              <QrCode className="h-3.5 w-3.5" />
                              Manage Direct Tickets
                            </ActionButton>
                          </div>
                        </div>}
                        <label className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            checked={publicShowSeatAvailability}
                            onChange={(event) =>
                              setSettings({
                                ...settings,
                                event_public_show_seat_availability: event.target.checked ? "1" : "0",
                              })}
                          />
                          Show seat counts
                        </label>
                        <div className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3">
                          <div className="grid gap-3 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] md:items-end">
                            <label>
                              <span className="mb-1 block text-xs font-bold uppercase text-slate-500">Ticketing</span>
                              <select
                                value={settings.event_public_ticketing_mode}
                                onChange={(event) => {
                                  const mode = event.target.value === "customer" || event.target.value === "external" ? event.target.value : "inline";
                                  setSettings({
                                    ...settings,
                                    event_public_ticketing_mode: mode,
                                    customer_ticketing_enabled: mode === "customer" ? "1" : "0",
                                    direct_ticketing_public_enabled: mode === "customer" ? "1" : settings.direct_ticketing_public_enabled,
                                  });
                                }}
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="inline">Register on Jad108</option>
                                <option value="customer">Sell seats on Jad108</option>
                                <option value="external">Send to ticket URL</option>
                              </select>
                            </label>
                            {settings.event_public_ticketing_mode === "external" && <label>
                              <span className="mb-1 block text-xs font-bold uppercase text-slate-500">Ticket URL</span>
                              <input
                                value={settings.event_public_external_ticket_url}
                                onChange={(event) => setSettings({ ...settings, event_public_external_ticket_url: event.target.value })}
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                placeholder="https://ticketmelon.com/..."
                                type="url"
                              />
                            </label>}
                          </div>
                          {settings.event_public_ticketing_mode === "customer" && <p className="mt-2 text-xs text-slate-500">The public CTA opens Jad108 checkout. Performance rounds, prices, and available seats are read from Direct Ticketing.</p>}
                          {settings.event_public_ticketing_mode === "external" && <p className="mt-2 text-xs text-slate-500">The public CTA opens this URL in a new tab. Jad108 registration and ticket recovery are hidden.</p>}
                        </div>
                        <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                          <Bot className="h-4 w-4" />
                          Event bot {publicBotEnabled ? "running" : "paused"} · controlled from Event Information
                        </span>
                        <label className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            checked={publicPrivacyEnabled}
                            onChange={(event) =>
                              setSettings({
                                ...settings,
                                event_public_privacy_enabled: event.target.checked ? "1" : "0",
                              })}
                          />
                          Privacy note
                        </label>
                        <label className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            checked={publicContactEnabled}
                            onChange={(event) =>
                              setSettings({
                                ...settings,
                                event_public_contact_enabled: event.target.checked ? "1" : "0",
                              })}
                          />
                          Contact options
                        </label>
                      </div>

                      <div className={`${publicSetupPanel === "design" ? "block" : "hidden"} md:col-span-2`}>
                        <div className="mb-4 flex items-start justify-between gap-3">
                          <div>
                            <h5 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                              <Palette className="h-4 w-4 text-blue-600" />
                              Event Appearance
                            </h5>
                          </div>
                          <HelpPopover label="Open note for Event Appearance">
                            The accent is applied to the main calls to action, links, icons, and focus states. For the cover, use a wide image around 1600 × 600 px; the event poster remains a separate portrait asset.
                          </HelpPopover>
                        </div>

                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                          <div>
                            <label className="mb-2 block text-xs font-bold uppercase text-slate-500">Theme Color</label>
                            <div className="flex items-center gap-3">
                              <input
                                type="color"
                                value={publicThemeColor}
                                onChange={(event) => setSettings({ ...settings, event_public_theme_color: event.target.value })}
                                className="h-11 w-14 cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
                                aria-label="Custom public page theme color"
                              />
                              <input
                                value={settings.event_public_theme_color}
                                onChange={(event) => setSettings({ ...settings, event_public_theme_color: event.target.value })}
                                onBlur={() => setSettings((current) => ({ ...current, event_public_theme_color: resolvePublicThemeColor(current.event_public_theme_color) }))}
                                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                placeholder="#2563eb"
                              />
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {[
                                ["Ocean", "#2563eb"],
                                ["Indigo", "#4f46e5"],
                                ["Orchid", "#9333ea"],
                                ["Rose", "#e11d48"],
                                ["Amber", "#d97706"],
                                ["Forest", "#059669"],
                              ].map(([label, color]) => (
                                <button
                                  key={color}
                                  type="button"
                                  onClick={() => setSettings({ ...settings, event_public_theme_color: color })}
                                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold transition-colors ${publicThemeColor === color ? "border-slate-400 bg-slate-100 text-slate-900" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
                                >
                                  <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: color }} />
                                  {label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-3">
                            <label className="block text-xs font-bold uppercase text-slate-500">Header background</label>
                            <div className="flex items-center gap-2">
                              <input aria-label="Header background color" type="color" value={publicHeaderColor||"#ffffff"} onChange={e=>setSettings(current=>({...current,event_public_header_color:e.target.value}))} className="h-10 w-14 rounded-lg border p-1"/>
                              <input aria-label="Header color hex" value={settings.event_public_header_color} placeholder="Default / auto" onChange={e=>setSettings(current=>({...current,event_public_header_color:e.target.value}))} onBlur={()=>setSettings(current=>({...current,event_public_header_color:resolvePublicHeaderColor(current.event_public_header_color)}))} className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm"/>
                              <button type="button" onClick={()=>setSettings(current=>({...current,event_public_header_color:""}))} className="rounded-lg border px-2 py-2 text-xs">Auto</button>
                            </div>
                            <label className="block text-xs font-bold uppercase text-slate-500">Page layout</label>
                            <div className="grid grid-cols-3 gap-1">{(["classic","centered","compact"] as const).map(value=><button type="button" key={value} aria-pressed={publicLayout===value} onClick={()=>setSettings(current=>({...current,event_public_layout:value}))} className={`rounded-lg border p-2 text-xs capitalize ${publicLayout===value?"border-blue-500 bg-blue-50 font-semibold text-blue-700":"border-slate-200"}`}><div aria-hidden="true" className="mx-auto mb-2 grid h-8 w-10 gap-1 rounded border p-1">{value==="classic"?<div className="grid grid-cols-[1fr_2fr] gap-1"><span className="bg-slate-300"/><span className="bg-slate-400"/></div>:<><span className={`mx-auto bg-slate-300 ${value==="compact"?"w-2":"w-4"}`}/><span className="bg-slate-400"/></>}</div>{value}</button>)}</div>
                          </div>
                          <UploadableImageField label="Event Logo (separate from platform and organizer)" value={settings.event_public_event_logo_url} placeholder="/uploads/event-public-assets/... or https://..." previewAlt="Event logo" uploading={publicMediaUploadKey==="event-logo"} onChange={value=>setSettings(current=>({...current,event_public_event_logo_url:value}))} onUploadFile={file=>void uploadPublicEventMediaForField({file,kind:"cover_image",uploadKey:"event-logo",applyUrl:url=>setSettings(current=>({...current,event_public_event_logo_url:url}))})}/>
                          <UploadableImageField
                            label="Header Cover Image"
                            value={settings.event_public_cover_url}
                            placeholder="/uploads/event-public-assets/... or https://.../cover.jpg"
                            previewAlt="Public event header cover"
                            uploading={publicMediaUploadKey === "cover-image"}
                            onChange={(value) => setSettings({ ...settings, event_public_cover_url: value })}
                            onUploadFile={(file) => void uploadPublicEventMediaForField({
                              file,
                              kind: "cover_image",
                              uploadKey: "cover-image",
                              applyUrl: (url) => setSettings((current) => ({ ...current, event_public_cover_url: url })),
                            })}
                          />
                        </div>
                      </div>

                      <div className={`${publicSetupPanel==="design"?"block":"hidden"} md:col-span-2`}>
                        <div className="flex flex-wrap items-center gap-2">
                          <ActionButton tone="neutral" onClick={()=>setPublicSetupPanel("preview")}>Live appearance preview</ActionButton>
                          <ActionButton tone="neutral" onClick={()=>{if(window.confirm("Reset header color, accent, layout, event logo and cover to defaults? Poster, branding and registration are unchanged."))setSettings(current=>({...current,event_public_header_color:"",event_public_theme_color:"#2563eb",event_public_layout:"classic",event_public_event_logo_url:"",event_public_cover_url:""}));}}>Reset appearance</ActionButton>
                        </div>
                        <p className="mt-2 text-xs text-slate-500">Changes are local until Save Publishing. Platform branding is managed separately.</p>
                      </div>
                      <div className={`${publicSetupPanel === "design" ? "block" : "hidden"} md:col-span-2 border-t border-slate-200 pt-5`}>
                        <div className="mb-4 flex items-start justify-between gap-3">
                          <div>
                            <h5 className="text-sm font-semibold text-slate-900">Page Sections</h5>
                          </div>
                          <HelpPopover label="Open note for Page Sections">
                            Hero, sticky brand pane, footer branding, and the registration sidebar stay fixed. Only the main reading column is reorderable here.
                          </HelpPopover>
                        </div>

                        <div className="space-y-3">
                          {publicSectionEntries.map((section, index) => {
                            const meta = PUBLIC_EVENT_SECTION_CATALOG.find((item) => item.id === section.id);
                            return (
                              <div
                                key={section.id}
                                className="flex flex-col gap-3 rounded-[1.5rem] border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-sm font-semibold text-slate-900">{meta?.label || section.id}</p>
                                    <StatusBadge tone={section.enabled ? "emerald" : "neutral"}>
                                      {section.enabled ? "shown" : "hidden"}
                                    </StatusBadge>
                                  </div>
                                  <p className="mt-1 text-xs text-slate-500">{meta?.description || "Section"}</p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <label className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                                    <input
                                      type="checkbox"
                                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                      checked={section.enabled}
                                      onChange={(event) =>
                                        updatePublicSectionEntries((entries) =>
                                          entries.map((current) =>
                                            current.id === section.id ? { ...current, enabled: event.target.checked } : current,
                                          ),
                                        )}
                                    />
                                    Enabled
                                  </label>
                                  <ActionButton
                                    onClick={() =>
                                      updatePublicSectionEntries((entries) => {
                                        const next = [...entries];
                                        if (index === 0) return next;
                                        [next[index - 1], next[index]] = [next[index], next[index - 1]];
                                        return next;
                                      })}
                                    disabled={index === 0}
                                    tone="neutral"
                                    className="px-3 text-xs"
                                  >
                                    <ChevronUp className="h-3.5 w-3.5" />
                                    Up
                                  </ActionButton>
                                  <ActionButton
                                    onClick={() =>
                                      updatePublicSectionEntries((entries) => {
                                        const next = [...entries];
                                        if (index >= next.length - 1) return next;
                                        [next[index], next[index + 1]] = [next[index + 1], next[index]];
                                        return next;
                                      })}
                                    disabled={index >= publicSectionEntries.length - 1}
                                    tone="neutral"
                                    className="px-3 text-xs"
                                  >
                                    <ChevronDown className="h-3.5 w-3.5" />
                                    Down
                                  </ActionButton>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className={`${publicSetupPanel === "essentials" ? "block" : "hidden"} md:col-span-2 border-t border-slate-200 pt-5`}>
                        <div className="mb-4 flex items-start justify-between gap-3">
                          <div>
                            <h5 className="text-sm font-semibold text-slate-900">Poster, Link & QR</h5>
                          </div>
                          <HelpPopover label="Open note for Poster, Link, and QR">
                            Keep the poster, public slug, full link, and QR asset in one workflow because these are the main publish outputs for the public route. This is the fastest place to prepare something that can be shared on chat, print, or signage.
                          </HelpPopover>
                        </div>
                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,22rem)]">
                          <div className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                              <div>
                                <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Poster Image URL</label>
                                <div className="flex flex-col gap-2">
                                  <input
                                    value={settings.event_public_poster_url}
                                    onChange={(event) => setSettings({ ...settings, event_public_poster_url: event.target.value })}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                    placeholder="/uploads/event-posters/... or https://.../event-poster.jpg"
                                  />
                                  <input
                                    ref={publicPosterFileInputRef}
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    className="hidden"
                                    onChange={(event) => void handlePublicPosterFileUpload(event.target.files?.[0] || null)}
                                  />
                                  <ActionButton
                                    onClick={() => publicPosterFileInputRef.current?.click()}
                                    disabled={publicPosterUploading}
                                    tone="blue"
                                    className="w-full px-3 text-xs sm:w-auto"
                                  >
                                    {publicPosterUploading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                                    Upload Poster
                                  </ActionButton>
                                </div>
                                <p className="mt-1 text-[11px] text-slate-500">
                                  Upload PNG, JPG, or WebP up to 2 MB, or paste a hosted image URL manually.
                                </p>
                              </div>

                              <div>
                                <div className="mb-1 flex items-center justify-between gap-2">
                                  <label className="block text-xs font-bold uppercase text-slate-500">Public Slug</label>
                                  <HelpPopover label="Open note for Public Slug">
                                    Use lowercase English letters, numbers, and hyphens only. Keep it short and stable so the public URL is easy to share and print.
                                  </HelpPopover>
                                </div>
                                <input
                                  value={settings.event_public_slug}
                                  onChange={(event) => setSettings({ ...settings, event_public_slug: sanitizeEnglishSlugInput(event.target.value) })}
                                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                  placeholder={publicPagePreviewPath || "event-page"}
                                />
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                  <ActionButton
                                    onClick={() =>
                                      setSettings({
                                        ...settings,
                                        event_public_slug: resolveEnglishPublicSlug({
                                          eventName: settings.event_name || selectedEvent?.name || "",
                                          eventSlug: selectedEvent?.slug || "",
                                          eventId: selectedEvent?.id || selectedEventId,
                                        }),
                                      })}
                                    tone="neutral"
                                    className="px-3 text-xs"
                                  >
                                    Generate English Slug
                                  </ActionButton>
                                </div>
                                <p className="mt-2 text-[11px] text-slate-500">
                                  Target route: <span className="font-mono text-slate-700">{publicPagePreviewPath}</span>
                                </p>
                              </div>
                            </div>

                            <div className="surface-frame rounded-2xl px-4 py-4">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Full Public URL</p>
                                  <p className="mt-2 break-all font-mono text-xs leading-6 text-slate-700">{publicPageAbsoluteUrl}</p>
                                  <p className="mt-2 text-[11px] leading-5 text-slate-500">
                                    Use the full link for chat or email, then export the QR asset for posters, printouts, or signage.
                                  </p>
                                </div>
                                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-blue-600 shadow-sm">
                                  <QrCode className="h-5 w-5" />
                                </span>
                              </div>

                              <div className="mt-4 flex flex-wrap gap-2">
                                <ActionButton
                                  onClick={() => void copyPublicPageUrlToClipboard()}
                                  tone="neutral"
                                  className="px-3 text-xs"
                                >
                                  {publicPageLinkCopied ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                                  {publicPageLinkCopied ? "Copied" : "Copy Full URL"}
                                </ActionButton>
                                <ActionButton
                                  onClick={handleDownloadPublicPageQrPng}
                                  disabled={!publicPageQrDataUrl}
                                  tone="blue"
                                  className="px-3 text-xs"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  Download PNG
                                </ActionButton>
                                <ActionButton
                                  onClick={handleDownloadPublicPageQrSvg}
                                  disabled={!publicPageQrSvgMarkup}
                                  tone="neutral"
                                  className="px-3 text-xs"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  Download SVG
                                </ActionButton>
                              </div>

                              {!publicPageEnabled && (
                                <p className="mt-3 text-[11px] leading-5 text-amber-700">
                                  QR can be prepared now, but the public page must be enabled before attendees can open it successfully.
                                </p>
                              )}
                              {publicPageQrError && (
                                <p className="mt-3 text-[11px] leading-5 text-rose-600">
                                  {publicPageQrError}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="surface-frame rounded-2xl p-3">
                            <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_8.75rem]">
                              <div>
                                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Poster Preview</p>
                                <div className="mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                                  {publicPagePosterUrl ? (
                                    <img
                                      src={publicPagePosterUrl}
                                      alt={settings.event_name || selectedEvent?.name || "Event poster"}
                                      className="aspect-[800/1132] w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex aspect-[800/1132] w-full flex-col items-center justify-center gap-3 px-4 text-center text-slate-400">
                                      <Eye className="h-7 w-7" />
                                      <div>
                                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Poster Preview</p>
                                        <p className="mt-1 text-[11px] text-slate-500">Recommended size 800 x 1132 px</p>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div>
                                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">QR Preview</p>
                                <div className="mt-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                                  {publicPageQrDataUrl ? (
                                    <img
                                      src={publicPageQrDataUrl}
                                      alt={`QR code for ${publicPageAbsoluteUrl}`}
                                      className="mx-auto w-full max-w-[7rem]"
                                    />
                                  ) : (
                                    <div className="flex aspect-square w-full items-center justify-center rounded-[1rem] bg-slate-50 text-slate-400">
                                      <RefreshCw className="h-5 w-5 animate-spin" />
                                    </div>
                                  )}
                                </div>
                                <p className="mt-2 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                                  Scan to register
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className={`${publicSetupPanel === "essentials" ? "block" : "hidden"} md:col-span-2 border-t border-slate-200 pt-5`}>
                        <div className="mb-4 flex items-start justify-between gap-3">
                          <div>
                            <h5 className="text-sm font-semibold text-slate-900">Public Page Copy</h5>
                          </div>
                          <HelpPopover label="Open note for Public Page Copy">
                            These fields control the wording and optional modules that appear lower on the public page. The snapshot below is read-only, so keep actual edits here and use the preview only to sanity-check the stack.
                          </HelpPopover>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Primary CTA Label</label>
                            <input
                              value={settings.event_public_cta_label}
                              onChange={(event) => setSettings({ ...settings, event_public_cta_label: event.target.value })}
                              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="Register Now"
                            />
                          </div>

                          <div>
                            <div className="mb-1 flex items-center justify-between gap-2">
                              <label className="block text-xs font-bold uppercase text-slate-500">Ticket Recovery Mode</label>
                              <HelpPopover label="Open note for Ticket Recovery Mode">
                                Shared Contact works best for free or community events where one phone or email may represent several attendees. Verified Recovery is for stricter paid-event flows where release should depend on OTP or order/reference checks later.
                              </HelpPopover>
                            </div>
                            <select
                              value={settings.event_public_ticket_recovery_mode}
                              onChange={(event) => setSettings({ ...settings, event_public_ticket_recovery_mode: event.target.value })}
                              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                            >
                              <option value="shared_contact">Shared Contact (free/community events)</option>
                              <option value="verified_contact">Verified Recovery (paid events, future OTP/reference flow)</option>
                            </select>
                            <p className="mt-1 text-[11px] leading-5 text-slate-500">
                              {publicTicketRecoveryMode === "verified_contact"
                                ? "Prepared for stricter verification."
                                : "Best for shared-contact registrations."}
                            </p>
                          </div>

                          <div className="md:col-span-2">
                            <div className="mb-1 flex items-center justify-between gap-2">
                              <label className="block text-xs font-bold uppercase text-slate-500">Public Summary</label>
                              <HelpPopover label="Open note for Public Summary">
                                This is the short attendee-facing overview shown near the top of the public page. If you leave it blank, the system derives a tighter summary from the event description automatically.
                              </HelpPopover>
                            </div>
                            <textarea
                              value={settings.event_public_summary}
                              onChange={(event) => setSettings({ ...settings, event_public_summary: truncatePublicSummary(event.target.value) })}
                              rows={4}
                              className="min-h-[7rem] w-full resize-y rounded-xl border border-slate-200 bg-white p-4 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="Leave blank to auto-generate a short public summary from the event description."
                            />
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <ActionButton
                                onClick={() => setSettings({ ...settings, event_public_summary: publicPageAutoSummary })}
                                disabled={!publicPageAutoSummary}
                                tone="neutral"
                                className="px-3 text-xs"
                              >
                                Use Auto Summary
                              </ActionButton>
                              <ActionButton
                                onClick={() => setSettings({ ...settings, event_public_summary: "" })}
                                disabled={!settings.event_public_summary.trim()}
                                tone="neutral"
                                className="px-3 text-xs"
                              >
                                Clear Override
                              </ActionButton>
                              <span className="text-[11px] text-slate-500">
                                {settings.event_public_summary.trim()
                                  ? `${publicPageSummaryCharCount}/${PUBLIC_SUMMARY_MAX_CHARS} characters in custom summary`
                                  : `Auto summary stays within ${PUBLIC_SUMMARY_MAX_CHARS} characters`}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-500">
                              Auto preview: <span className="text-slate-700">{publicPageAutoSummary || "Add an event description first."}</span>
                            </p>
                          </div>

                          <div className="md:col-span-2">
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Success Message</label>
                            <textarea
                              value={settings.event_public_success_message}
                              onChange={(event) => setSettings({ ...settings, event_public_success_message: event.target.value })}
                              rows={3}
                              className="min-h-[5.5rem] w-full resize-y rounded-xl border border-slate-200 bg-white p-4 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="Registration complete. Save your ticket image to your phone now."
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Privacy Label</label>
                            <input
                              value={settings.event_public_privacy_label}
                              onChange={(event) => setSettings({ ...settings, event_public_privacy_label: event.target.value })}
                              disabled={!publicPrivacyEnabled}
                              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                              placeholder="Privacy"
                            />
                          </div>

                          <div className="md:col-span-2">
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Privacy Notice Text</label>
                            <textarea
                              value={settings.event_public_privacy_text}
                              onChange={(event) => setSettings({ ...settings, event_public_privacy_text: event.target.value })}
                              disabled={!publicPrivacyEnabled}
                              rows={4}
                              className="min-h-[7rem] w-full resize-y rounded-xl border border-slate-200 bg-white p-4 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                              placeholder="Explain how attendee data is used, retained, and deleted on request."
                            />
                          </div>
                        </div>
                      </div>

                      <div className={`${publicSetupPanel === "design" ? "block" : "hidden"} md:col-span-2 border-t border-slate-200 pt-5`}>
                        <div className="mb-4 flex items-start justify-between gap-3">
                          <div>
                            <h5 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                              <Sparkles className="h-4 w-4 text-blue-600" />
                              Platform Branding
                            </h5>
                          </div>
                          <HelpPopover label="Open note for Platform Branding">
                            This branding layer should stay persistent enough to build platform recall, but always remain secondary to the event identity and registration CTA.
                          </HelpPopover>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Brand Mode</label>
                            <select
                              value={publicBrandMode}
                              onChange={(event) => setSettings({ ...settings, event_public_brand_mode: event.target.value })}
                              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                            >
                              <option value="hidden">Hidden</option>
                              <option value="subtle">Subtle</option>
                              <option value="full">Full</option>
                            </select>
                            <p className="mt-1 text-[11px] leading-5 text-slate-500">
                              {publicBrandMode === "full"
                                ? "Shows logo/label plus optional footer and utility links."
                                : publicBrandMode === "hidden"
                                ? "Removes the sticky brand pane and footer attribution."
                                : "Shows a compact sticky pane and quiet footer mention."}
                            </p>
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Brand Label</label>
                            <input
                              value={settings.event_public_brand_label}
                              onChange={(event) => setSettings({ ...settings, event_public_brand_label: event.target.value })}
                              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder={initialSettings.event_public_brand_label}
                            />
                          </div>

                          <div className="md:col-span-2">
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Brand Logo URL</label>
                            <input
                              value={settings.event_public_brand_logo_url}
                              onChange={(event) => setSettings({ ...settings, event_public_brand_logo_url: event.target.value })}
                              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="/uploads/brands/jad108-wordmark.png"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">About URL</label>
                            <input
                              value={settings.event_public_brand_about_url}
                              onChange={(event) => setSettings({ ...settings, event_public_brand_about_url: event.target.value })}
                              disabled={publicBrandMode !== "full"}
                              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                              placeholder="https://example.com/about"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Privacy URL</label>
                            <input
                              value={settings.event_public_brand_privacy_url}
                              onChange={(event) => setSettings({ ...settings, event_public_brand_privacy_url: event.target.value })}
                              disabled={publicBrandMode !== "full"}
                              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                              placeholder="https://example.com/privacy"
                            />
                          </div>

                          <div className="md:col-span-2">
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Contact URL</label>
                            <input
                              value={settings.event_public_brand_contact_url}
                              onChange={(event) => setSettings({ ...settings, event_public_brand_contact_url: event.target.value })}
                              disabled={publicBrandMode !== "full"}
                              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                              placeholder="https://example.com/contact"
                            />
                          </div>
                        </div>
                      </div>

                      <div className={`${publicSetupPanel === "people" ? "block" : "hidden"} md:col-span-2`}>
                        <div className="mb-3 flex items-start justify-between gap-3">
                          <div>
                            <h5 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                              <Building2 className="h-4 w-4 text-blue-600" />
                              Organizer
                            </h5>
                            <p className="mt-1 text-xs text-slate-500">เลือกผู้จัดงานจาก Organizer directory รายละเอียดและการเงินจัดการที่หน้า Organizer</p>
                          </div>
                          <HelpPopover label="Open note for Organizer Info">
                            An event keeps only the selected organizer. Public profile, logo, payment, tax, and payout settings live on that organizer.
                          </HelpPopover>
                        </div>

                        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                          <div>
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Selected organizer</label>
                            {organizerProfiles.length > 0 ? (
                              <select
                                value={settings.event_public_organizer_profile_id}
                                onChange={(event) => onOrganizerProfileChange(event.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="">Default organizer</option>
                                {organizerProfiles.map((profile) => {
                                  const profileId = profile.organizer_profile_id || profile.id || "";
                                  return <option key={profileId} value={profileId}>{profile.name || profile.display_name || profile.organization_name || "Organizer"}</option>;
                                })}
                              </select>
                            ) : (
                              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">ยังไม่มี Organizer ใน directory</div>
                            )}
                          </div>
                          <div className="flex items-end justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase tracking-[.12em] text-slate-500">Public profile</p>
                              <p className="truncate text-sm font-semibold text-slate-800">{organizerProfile?.display_name || organizerProfile?.organization_name || settings.event_public_organizer_name || "—"}</p>
                              <p className="mt-0.5 truncate text-[11px] text-slate-500">{organizerProfile?.verification_status?.replace(/_/g, " ") || "draft"} · managed centrally</p>
                            </div>
                            <ActionButton type="button" onClick={() => handleNavigateToTab("organizer")} tone="neutral" className="shrink-0 px-2.5 text-xs">Manage organizers</ActionButton>
                          </div>
                        </div>
                      </div>

                      <div className={`${publicSetupPanel === "people" ? "block" : "hidden"} md:col-span-2 border-t border-slate-200 pt-5`}>
                        <div className="mb-4 flex items-start justify-between gap-3">
                          <div>
                            <h5 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                              <Mic2 className="h-4 w-4 text-blue-600" />
                              Speakers
                            </h5>
                          </div>
                          <HelpPopover label="Open note for Speakers">
                            Keep speaker cards concise. This first phase is card-based only, not a full agenda or track system.
                          </HelpPopover>
                        </div>

                        <div className="space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.5rem] border border-slate-200 bg-slate-50 px-4 py-4">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {publicSpeakerEntries.length > 0
                                  ? `${publicSpeakerEntries.length} speaker${publicSpeakerEntries.length === 1 ? "" : "s"} ready`
                                  : "No speakers added yet"}
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                Speaker cards appear only when the Speakers section is enabled in Page Sections.
                              </p>
                            </div>
                            <ActionButton
                              onClick={() =>
                                updatePublicSpeakerEntries((entries) => [
                                  ...entries,
                                  { name: "", title: "", company: "", photoUrl: "", bio: "" },
                                ])}
                              tone="blue"
                              className="px-3 text-xs"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Add Speaker
                            </ActionButton>
                          </div>

                          {publicSpeakerEntries.length > 0 ? (
                            <div className="space-y-3">
                              {publicSpeakerEntries.map((entry, index) => (
                                <SpeakerEditorRow
                                  key={`speaker:${index}`}
                                  entry={entry}
                                  index={index}
                                  uploading={publicMediaUploadKey === `speaker:${index}`}
                                  onChange={(field, value) =>
                                    updatePublicSpeakerEntries((entries) =>
                                      entries.map((current, currentIndex) =>
                                        currentIndex === index ? { ...current, [field]: value } : current,
                                      ),
                                    )}
                                  onUploadFile={(file) =>
                                    void uploadPublicEventMediaForField({
                                      file,
                                      kind: "speaker_photo",
                                      uploadKey: `speaker:${index}`,
                                      applyUrl: (uploadedUrl) =>
                                        updatePublicSpeakerEntries((entries) =>
                                          entries.map((current, currentIndex) =>
                                            currentIndex === index ? { ...current, photoUrl: uploadedUrl } : current,
                                          ),
                                        ),
                                    })}
                                  onRemove={() =>
                                    updatePublicSpeakerEntries((entries) =>
                                      entries.filter((_, currentIndex) => currentIndex !== index),
                                    )}
                                />
                              ))}
                            </div>
                          ) : (
                            <div className="rounded-[1.5rem] border border-dashed border-slate-300 bg-white px-4 py-6 text-sm text-slate-500">
                              Add speaker rows to render profile cards in the main content column.
                            </div>
                          )}
                        </div>
                      </div>

                      <div className={`${publicSetupPanel === "people" ? "block" : "hidden"} md:col-span-2 border-t border-slate-200 pt-5`}>
                        <div className="mb-4 flex items-start justify-between gap-3">
                          <div>
                            <h5 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                              <Handshake className="h-4 w-4 text-blue-600" />
                              Sponsors & Partners
                            </h5>
                          </div>
                          <HelpPopover label="Open note for Sponsors and Partners">
                            Sponsor cards should stay logo-first and clean. This is not a gallery treatment, so keep copy short and prefer contain-safe logos.
                          </HelpPopover>
                        </div>

                        <div className="space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.5rem] border border-slate-200 bg-slate-50 px-4 py-4">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {publicSponsorEntries.length > 0
                                  ? `${publicSponsorEntries.length} sponsor${publicSponsorEntries.length === 1 ? "" : "s"} ready`
                                  : "No sponsors added yet"}
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                Leave tier blank for a simple logo grid. Use tier values when you want grouped sections such as main or partner.
                              </p>
                            </div>
                            <ActionButton
                              onClick={() =>
                                updatePublicSponsorEntries((entries) => [
                                  ...entries,
                                  { name: "", tier: "", logoUrl: "", linkUrl: "" },
                                ])}
                              tone="blue"
                              className="px-3 text-xs"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Add Sponsor
                            </ActionButton>
                          </div>

                          {publicSponsorEntries.length > 0 ? (
                            <div className="space-y-3">
                              {publicSponsorEntries.map((entry, index) => (
                                <SponsorEditorRow
                                  key={`sponsor:${index}`}
                                  entry={entry}
                                  index={index}
                                  uploading={publicMediaUploadKey === `sponsor:${index}`}
                                  onChange={(field, value) =>
                                    updatePublicSponsorEntries((entries) =>
                                      entries.map((current, currentIndex) =>
                                        currentIndex === index ? { ...current, [field]: value } : current,
                                      ),
                                    )}
                                  onUploadFile={(file) =>
                                    void uploadPublicEventMediaForField({
                                      file,
                                      kind: "sponsor_logo",
                                      uploadKey: `sponsor:${index}`,
                                      applyUrl: (uploadedUrl) =>
                                        updatePublicSponsorEntries((entries) =>
                                          entries.map((current, currentIndex) =>
                                            currentIndex === index ? { ...current, logoUrl: uploadedUrl } : current,
                                          ),
                                        ),
                                    })}
                                  onRemove={() =>
                                    updatePublicSponsorEntries((entries) =>
                                      entries.filter((_, currentIndex) => currentIndex !== index),
                                    )}
                                />
                              ))}
                            </div>
                          ) : (
                            <div className="rounded-[1.5rem] border border-dashed border-slate-300 bg-white px-4 py-6 text-sm text-slate-500">
                              Add sponsor rows to render a logo grid or tiered sponsor blocks on the public page.
                            </div>
                          )}
                        </div>
                      </div>

                      <div className={`${publicSetupPanel === "support" ? "block" : "hidden"} md:col-span-2`}>
                        <div className="mb-4 flex items-start justify-between gap-3">
                          <div>
                            <h5 className="text-sm font-semibold text-slate-900">Help & Contact</h5>
                          </div>
                          <HelpPopover label="Open note for Help and Contact">
                            Show fallback contact methods when attendees need a human instead of web chat. Use this for Messenger, LINE, phone, and operating hours so urgent support has a clear path.
                          </HelpPopover>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          <div className="md:col-span-2">
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Contact Intro</label>
                            <textarea
                              value={settings.event_public_contact_intro}
                              onChange={(event) => setSettings({ ...settings, event_public_contact_intro: event.target.value })}
                              disabled={!publicContactEnabled}
                              rows={3}
                              className="min-h-[5.5rem] w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                              placeholder="Need help from our team? Use one of these contact options."
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Messenger URL</label>
                            <input
                              value={settings.event_public_contact_messenger_url}
                              onChange={(event) => setSettings({ ...settings, event_public_contact_messenger_url: event.target.value })}
                              disabled={!publicContactEnabled}
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                              placeholder="https://m.me/yourpage"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">LINE URL</label>
                            <input
                              value={settings.event_public_contact_line_url}
                              onChange={(event) => setSettings({ ...settings, event_public_contact_line_url: event.target.value })}
                              disabled={!publicContactEnabled}
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                              placeholder="https://lin.ee/youraccount"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Phone</label>
                            <input
                              value={settings.event_public_contact_phone}
                              onChange={(event) => setSettings({ ...settings, event_public_contact_phone: event.target.value })}
                              disabled={!publicContactEnabled}
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                              placeholder="+66 8x xxx xxxx"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Support Hours</label>
                            <input
                              value={settings.event_public_contact_hours}
                              onChange={(event) => setSettings({ ...settings, event_public_contact_hours: event.target.value })}
                              disabled={!publicContactEnabled}
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                              placeholder="Mon-Sat, 09:00-18:00"
                            />
                          </div>
                        </div>
                      </div>

                      <div className={`${publicSetupPanel === "preview" ? "block" : "hidden"} md:col-span-2`}>
                        <div className="mb-3 flex flex-wrap items-center gap-2"><span className="text-xs text-slate-500">Live appearance preview (unsaved settings)</span>{(["desktop","mobile"] as const).map(device=><button type="button" key={device} aria-pressed={previewDevice===device} onClick={()=>setPreviewDevice(device)} className={`rounded-lg border px-3 py-1 text-xs capitalize ${previewDevice===device?"bg-blue-50 border-blue-500 text-blue-700":"border-slate-200"}`}>{device}</button>)}</div>
                        <div className={`public-preview-card mx-auto overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm ${previewDevice==="mobile"?"max-w-[375px]":"w-full"}`}>
                          <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs" style={{background:publicHeaderColor||"#ffffff",color:getPublicHeaderForeground(publicHeaderColor)}}><span className="flex items-center gap-2">{settings.event_public_event_logo_url&&<img src={settings.event_public_event_logo_url} alt="Event logo" className="h-8 max-w-24 rounded bg-white object-contain p-0.5"/>}← All events</span><span>🇹🇭 ไทย</span></div>
                          {publicBrandVisible&&<div className="border-b px-3 py-2 text-xs text-slate-500">{publicBrandLabel}</div>}
                          {settings.event_public_cover_url&&<div className={`relative overflow-hidden bg-slate-900 ${publicLayout==="compact"?"h-20":"h-32"}`}><img src={settings.event_public_cover_url} alt="Cover preview" className="absolute inset-0 h-full w-full object-cover"/><div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 text-sm font-semibold text-white ${publicLayout==="centered"?"text-center":""}`}>{settings.event_name}</div></div>}
                          <div className={`grid gap-4 p-4 ${previewDevice==="desktop"&&publicLayout==="classic"?"grid-cols-[5.5rem_minmax(0,1fr)]":""} ${publicLayout==="centered"?"text-center":""}`}>
                            <div className={`overflow-hidden rounded-xl border border-slate-200 bg-slate-50 ${previewDevice==="mobile"||publicLayout!=="classic"?"mx-auto w-full "+(publicLayout==="compact"?"max-w-24":"max-w-40"):""}`}>
                              {publicPagePosterUrl ? (
                                <img src={publicPagePosterUrl} alt="Event poster preview" className="aspect-[4/5] h-full w-full object-cover" />
                              ) : (
                                <div className="flex aspect-[4/5] items-center justify-center text-slate-400"><Eye className="h-5 w-5" /></div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <StatusBadge tone={publicPageEnabled ? "emerald" : "neutral"}>{publicPageEnabled ? "Live" : "Draft"}</StatusBadge>
                                <StatusBadge tone={publicRegistrationEnabled ? "blue" : "neutral"}>{publicRegistrationEnabled ? "Registration" : "No registration"}</StatusBadge>
                                {eventPublicDirty && <StatusBadge tone="amber">Unsaved</StatusBadge>}
                              </div>
                              <h4 className="mt-3 line-clamp-2 text-lg font-semibold text-slate-900">
                                {settings.event_name || selectedEvent?.name || "Event title"}
                              </h4>
                              <p className="mt-1 line-clamp-2 text-sm text-slate-500">{publicPageSummary || "No public summary"}</p>
                              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                                <span>{timingInfo.eventDateLabel}</span>
                                <span className="truncate">{attendeeLocationLabel || "Venue not set"}</span>
                              </div>
                            </div>
                          </div>

                          {publicRegistrationEnabled&&<div className="px-4 pb-3"><div className="rounded-lg px-3 py-2 text-center text-xs font-semibold" style={{background:publicThemeColor,color:getPublicHeaderForeground(publicThemeColor)}}>{settings.event_public_cta_label||"Register Now"}</div></div>}
                          {settings.event_description.trim() && publicSectionEntries.some((section) => section.id === "about" && section.enabled) && (
                            <section className="public-event-themed border-t border-slate-200 p-4" style={{ "--public-theme": publicThemeColor } as CSSProperties}>
                              <h4 className="mb-2 font-semibold text-slate-900">About This Event</h4>
                              <EventDescriptionContent description={settings.event_description} />
                            </section>
                          )}

                          <div className="grid grid-cols-2 border-t border-slate-200 sm:grid-cols-4">
                            {[
                              ["Sections", String(activeMainSectionLabels.length)],
                              ["Speakers", String(publicSpeakerEntries.length)],
                              ["Sponsors", String(publicSponsorEntries.length)],
                              ["Brand", publicBrandVisible ? publicBrandModeLabel : "Off"],
                            ].map(([label, value]) => (
                              <div key={label} className="border-r border-slate-200 px-4 py-3 last:border-r-0">
                                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>
                                <p className="mt-1 text-sm font-semibold text-slate-800">{value}</p>
                              </div>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3">
                            <ActionButton
                              onClick={() => window.open(publicPagePreviewPath, "_blank", "noopener,noreferrer")}
                              disabled={!publicPageEnabled}
                              tone="blue"
                              className="px-3 text-xs"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Open Page
                            </ActionButton>
                            <ActionButton onClick={() => void copyPublicPageUrlToClipboard()} tone="neutral" className="px-3 text-xs">
                              {publicPageLinkCopied ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                              {publicPageLinkCopied ? "Copied" : "Copy Link"}
                            </ActionButton>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="xl:hidden">
          <ActionButton
            onClick={() => setMobileWorkspaceBrowserOpen((open) => !open)}
            tone="neutral"
            active={mobileWorkspaceBrowserOpen}
            className="rounded-full px-3 py-2 text-sm"
            aria-expanded={mobileWorkspaceBrowserOpen}
            aria-controls="mobile-workspace-browser"
          >
            {mobileWorkspaceBrowserOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            {mobileWorkspaceBrowserOpen ? "Hide Workspace Browser" : "Open Workspace Browser"}
          </ActionButton>
          {mobileWorkspaceBrowserOpen && (
            <div id="mobile-workspace-browser" className="mt-3 min-w-0">
              {eventWorkspacePanel}
            </div>
          )}
        </div>

        {!eventWorkspacePanelCollapsed && (
          <div className="hidden min-w-0 space-y-3 xl:col-span-5 xl:self-start xl:block">
            {eventWorkspacePanel}
          </div>
        )}
      </div>
    </div>
  );
}
