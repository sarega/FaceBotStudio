import { useAdminCopy } from "../../../lib/adminWorkspaceCopy";
import { AIManagement } from "./AIManagement";
import { StaffProfileCard } from "./StaffProfileCard";
import { MessengerEventLabels } from "./MessengerEventLabels";
import { useEffect, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Bot,
  CheckCircle2,
  Copy,
  Globe2,
  History,
  Link2,
  PencilLine,
  Plus,
  Power,
  RefreshCw,
  Save,
  ShieldCheck,
  Settings as SettingsIcon,
} from "lucide-react";

import {
  ActionButton,
  ChannelPlatformLogo,
  CollapseIconButton,
  HelpPopover,
  InlineWarning,
  PageBanner,
  SelectionMarker,
  StatusBadge,
  StatusLine,
  type BannerTone,
} from "../../../components/shared/AppUi";
import { RELEASE_NOTES } from "../../../lib/releaseNotes";
import type { AuthUser, ChannelAccountRecord, EventRecord, Settings } from "../../../types";
import { translate, type AppLanguage } from "../../../lib/i18n";

type LlmModelOption = {
  id: string;
  context_length?: number;
};

type WebhookConfigKey = string;

type WebhookConfigItem = {
  key: WebhookConfigKey;
  label: string;
  value: string;
  help?: ReactNode;
};

type ChannelTokenStatusMeta = {
  label: string;
  className: string;
  icon: ReactNode;
};

export type SettingsSection = "general" | "bot" | "system" | "ai";

type SettingsScreenProps = {
  section: SettingsSection;
  onSectionChange: (section: SettingsSection) => void;
  language: AppLanguage;
  onLanguageChange: (language: AppLanguage) => void;
  authUser: AuthUser | null;
  onProfileSaved: (user: AuthUser) => void;
  userTimezone: string;
  onTimezoneSaved: (timezone: string) => void;
  apiFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  canEditSettings: boolean;
  canManageUsers: boolean;
  themeMode: "light" | "dark" | "system";
  onThemeModeChange: (mode: "light" | "dark" | "system") => void;
  showHelpBubble: boolean;
  onShowHelpBubbleChange: (visible: boolean) => void;
  onOpenTeamAccess: () => void;
  settings: Settings;
  onSettingsChange: (nextSettings: Settings) => void;
  aiSettingsDirty: boolean;
  llmModelsLoading: boolean;
  onModelsChanged: () => Promise<void>;
  canManageAI: boolean;
  onSaveAiSettings: () => unknown;
  saving: boolean;
  llmModels: LlmModelOption[];
  selectedEvent: EventRecord | null;
  settingsMessage: string;
  llmModelsError: string;
  workspaceChannelCount: number;
  workspaceActiveChannelCount: number;
  workspaceChannelPlatformCount: number;
  workspaceChannelEventCount: number;
  workspaceChannelPreview: ChannelAccountRecord[];
  workspaceOtherEventChannels: ChannelAccountRecord[];
  setupSelectedChannelId: string;
  eventNameById: Map<string, string>;
  messengerPages: ChannelAccountRecord[];
  onFocusSetupChannel: (channel: ChannelAccountRecord) => void;
  onOpenChannelConfigDialog: (channel?: ChannelAccountRecord) => void;
  onAssignChannelToSelectedEvent: (channel: ChannelAccountRecord) => unknown;
  eventLoading: boolean;
  selectedEventChannelWritesLocked: boolean;
  visibleSelectedEventChannels: ChannelAccountRecord[];
  getEventStatusLabel: (status: EventRecord["effective_status"]) => string;
  getRegistrationAvailabilityLabel: (status: EventRecord["registration_availability"]) => string;
  channelsCollapsed: boolean;
  onToggleChannelsCollapsed: () => void;
  eventOperatorGuardTone: BannerTone;
  eventOperatorGuardBody: ReactNode;
  setupSelectedChannel: ChannelAccountRecord | null;
  onSelectSetupChannel: (channel: ChannelAccountRecord) => void;
  getSearchTargetDomId: (kind: "channel", id: string) => string;
  isSearchFocused: (kind: "channel", id: string) => boolean;
  getChannelTokenStatusMeta: (channel: ChannelAccountRecord) => ChannelTokenStatusMeta;
  onUnassignChannelFromSelectedEvent: (channel: ChannelAccountRecord) => unknown;
  onToggleChannel: (channel: ChannelAccountRecord) => unknown;
  webhookConfigCollapsed: boolean;
  onToggleWebhookConfigCollapsed: () => void;
  selectedWebhookConfigKey: WebhookConfigKey;
  onSelectedWebhookConfigKeyChange: (key: WebhookConfigKey) => void;
  setupWebhookItems: WebhookConfigItem[];
  selectedWebhookConfigItem: WebhookConfigItem;
  copied: boolean;
  onCopyToClipboard: (value: string) => unknown;
  buildWebChatEmbedSnippet: (appUrl: string, externalId: string) => string;
  appUrl: string;
  webhookSettingsDirty: boolean;
  onSaveWebhookSettings: () => unknown;
};

export function SettingsScreen({
  section,
  onSectionChange: setSection,
  language,
  onLanguageChange,
  authUser,
  onProfileSaved,
  userTimezone,
  onTimezoneSaved,
  apiFetch,
  canEditSettings,
  canManageUsers,
  themeMode,
  onThemeModeChange,
  showHelpBubble,
  onShowHelpBubbleChange,
  onOpenTeamAccess,
  settings,
  onSettingsChange,
  aiSettingsDirty,
  llmModelsLoading,
  onSaveAiSettings,
  onModelsChanged,
  canManageAI,
  saving,
  llmModels,
  selectedEvent,
  settingsMessage,
  llmModelsError,
  workspaceChannelCount,
  workspaceActiveChannelCount,
  workspaceChannelPlatformCount,
  workspaceChannelEventCount,
  workspaceChannelPreview,
  workspaceOtherEventChannels,
  setupSelectedChannelId,
  eventNameById,
  messengerPages,
  onFocusSetupChannel,
  onOpenChannelConfigDialog,
  onAssignChannelToSelectedEvent,
  eventLoading,
  selectedEventChannelWritesLocked,
  visibleSelectedEventChannels,
  getEventStatusLabel,
  getRegistrationAvailabilityLabel,
  channelsCollapsed,
  onToggleChannelsCollapsed,
  eventOperatorGuardTone,
  eventOperatorGuardBody,
  setupSelectedChannel,
  onSelectSetupChannel,
  getSearchTargetDomId,
  isSearchFocused,
  getChannelTokenStatusMeta,
  onUnassignChannelFromSelectedEvent,
  onToggleChannel,
  webhookConfigCollapsed,
  onToggleWebhookConfigCollapsed,
  selectedWebhookConfigKey,
  onSelectedWebhookConfigKeyChange,
  setupWebhookItems,
  selectedWebhookConfigItem,
  copied,
  onCopyToClipboard,
  buildWebChatEmbedSnippet,
  appUrl,
  webhookSettingsDirty,
  onSaveWebhookSettings,
}: SettingsScreenProps) {
  const ui = useAdminCopy();
  const [timezoneDraft, setTimezoneDraft] = useState(userTimezone);
  const [preferencesSaving, setPreferencesSaving] = useState(false);
  const [preferencesMessage, setPreferencesMessage] = useState("");
  const label = (key: string, fallback: string) => translate(language, key, fallback);
  const isAdmin = authUser?.role === "admin";
  useEffect(() => { setTimezoneDraft(userTimezone); }, [userTimezone]);
  const savePreferences = async () => {
    setPreferencesSaving(true); setPreferencesMessage("");
    try {
      const response = await apiFetch("/api/auth/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, timezone: timezoneDraft }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Failed to save preferences");
      onTimezoneSaved(String(data.timezone));
      setPreferencesMessage(label("settings.preferencesSaved", "Preferences saved"));
    } catch (error) {
      setPreferencesMessage(error instanceof Error ? error.message : "Failed to save preferences");
    } finally {
      setPreferencesSaving(false);
    }
  };
  const roleAccess = {
    owner: ["All organization settings", "Manage admins and users", "All events and operations"],
    admin: ["Organization and event settings", "Manage operators/checkers/viewers", "All events and operations"],
    operator: ["Assigned event operations", "Registrations, tickets, and messages", "No user administration"],
    cashier: ["Assigned event ticket counter", "Sell direct tickets and check in guests", "No setup or user administration"],
    checker: ["Assigned event check-in", "Read attendee status", "No settings changes"],
    viewer: ["Read assigned event data", "View operational logs", "No data changes"],
  }[authUser?.role || "viewer"];
  const assignedEventIds = (channel: ChannelAccountRecord) =>
    channel.event_ids || (channel.event_id ? [channel.event_id] : []);
  const assignedEventNames = (channel: ChannelAccountRecord) =>
    assignedEventIds(channel).map((eventId) => eventNameById.get(eventId) || eventId);

  return (
    <motion.div
      key="settings"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="space-y-4"
    >
      <div className="surface-panel rounded-2xl p-2">
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <button type="button" onClick={() => setSection("general")} className={`rounded-xl px-4 py-2 text-sm font-semibold ${section === "general" ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{label("settings.profile", "My profile")}</button>
          {canManageAI&&<button type="button" onClick={()=>setSection("ai")} className={`rounded-xl px-4 py-2 text-sm font-semibold ${section==="ai"?"bg-blue-600 text-white":"text-slate-600 hover:bg-slate-100"}`}>{ui("AI Management")}</button>}
          {canEditSettings && <button type="button" onClick={() => setSection("bot")} className={`rounded-xl px-4 py-2 text-sm font-semibold ${section === "bot" ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{label("settings.bot", "Bot & Channels")}</button>}
          {(!isAdmin || section === "system") && <button type="button" onClick={() => setSection("system")} className={`rounded-xl px-4 py-2 text-sm font-semibold ${section === "system" ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{label("settings.system", "Version & Updates")}</button>}
          {!isAdmin && canManageUsers && <button type="button" onClick={onOpenTeamAccess} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">{label("settings.access", "Admin & Access")}</button>}
        </div>
      </div>

      {section==="ai"&&canManageAI&&<AIManagement apiFetch={apiFetch} language={language} llmModels={llmModels} onModelsChanged={onModelsChanged}/>}
      {section === "general" && (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          {authUser && <StaffProfileCard key={authUser.id} user={authUser} language={language} timezone={userTimezone}
            apiFetch={apiFetch} onSaved={onProfileSaved} />}
          <div className="surface-panel rounded-2xl p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div><h2 className="flex items-center gap-2 text-lg font-semibold"><Globe2 className="h-5 w-5 text-blue-600" />{label("settings.generalTitle", "General preferences")}</h2><p className="mt-1 text-sm text-slate-500">{label("settings.generalDescription", "Personal display preferences for this account.")}</p></div>
              <ActionButton onClick={() => void savePreferences()} disabled={preferencesSaving} tone="blue" active className="text-sm">{preferencesSaving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{label("settings.save", "Save")}</ActionButton>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-bold uppercase tracking-[.12em] text-slate-500">{label("settings.language", "Language")}<select value={language} onChange={event => onLanguageChange(event.target.value === "en" ? "en" : "th")} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal"><option value="th">ไทย</option><option value="en">English</option></select></label>
              <label className="text-xs font-bold uppercase tracking-[.12em] text-slate-500">{label("settings.timezone", "Time zone")}<input list="settings-timezones" value={timezoneDraft} onChange={event => setTimezoneDraft(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal" /><datalist id="settings-timezones"><option value="Asia/Bangkok" /><option value="Asia/Singapore" /><option value="Asia/Tokyo" /><option value="Europe/London" /><option value="America/New_York" /></datalist></label>
              <label className="text-xs font-bold uppercase tracking-[.12em] text-slate-500 sm:col-span-2">{label("settings.appearance", "Appearance")}<select value={themeMode} onChange={(event) => onThemeModeChange(event.target.value as "light" | "dark" | "system")} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal"><option value="system">{label("settings.systemSetting", "Use system setting")}</option><option value="light">{label("user.light", "Light")}</option><option value="dark">{label("user.dark", "Dark")}</option></select></label>
              <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-slate-700 sm:col-span-2">
                <input type="checkbox" checked={showHelpBubble} onChange={event => onShowHelpBubbleChange(event.target.checked)}
                  className="h-4 w-4 accent-blue-600" />
                {label("settings.showHelpBubble", "Show Help bubble in this browser")}
              </label>
            </div>
            {preferencesMessage && <p className={`mt-4 text-sm ${/failed|valid/i.test(preferencesMessage) ? "text-rose-600" : "text-emerald-600"}`}>{ui(preferencesMessage)}</p>}
          </div>

          {!isAdmin && (
            <div className="surface-panel rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="flex items-center gap-2 text-lg font-semibold"><ShieldCheck className="h-5 w-5 text-emerald-600" />{label("settings.permissions", "Access & permissions")}</h2><p className="mt-1 text-sm text-slate-500">{label("settings.effectiveAccess", "Effective access for the current {role} account.").replace("{role}", ui(authUser?.role || "user"))}</p></div>{canManageUsers && <ActionButton onClick={onOpenTeamAccess} tone="neutral" className="text-sm">{label("settings.manageTeam", "Manage team")}</ActionButton>}</div>
              <ul className="mt-4 space-y-2">{roleAccess.map((item) => <li key={item} className="flex items-center gap-2 text-sm text-slate-700"><CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />{ui(item)}</li>)}</ul>
            </div>
          )}
        </div>
      )}

      {section === "system" && (
        <div className="space-y-5">
          <div className="surface-panel rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="flex items-center gap-2 text-lg font-semibold"><History className="h-5 w-5 text-blue-600" />{ui("System version & feature log")}</h2><p className="mt-1 text-sm text-slate-500">{ui("Central history of deployed features and changes.")}</p></div><div className="flex gap-2"><StatusBadge tone="blue">v{authUser?.system_version || "—"}</StatusBadge><StatusBadge tone="neutral">{authUser?.system_revision === "local" ? ui("Local build") : String(authUser?.system_revision || "—").slice(0, 8)}</StatusBadge></div></div>
          </div>
          <div className="space-y-4">
            {RELEASE_NOTES.map((release, index) => <article key={release.version} className="surface-panel rounded-2xl p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><StatusBadge tone={index === 0 ? "emerald" : "neutral"}>v{release.version}</StatusBadge><h3 className="font-semibold text-slate-900">{release.title}</h3></div><time className="text-xs text-slate-500" dateTime={release.date}>{new Date(`${release.date}T00:00:00+07:00`).toLocaleDateString(language === "th" ? "th-TH" : "en-US", { dateStyle: "medium" })}</time></div><ul className="mt-4 space-y-2">{release.features.map((feature) => <li key={feature} className="flex gap-2 text-sm text-slate-700"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />{feature}</li>)}</ul></article>)}
          </div>
        </div>
      )}

      {isAdmin && section !== "system" && <button type="button" onClick={() => setSection("system")}
        className="text-sm text-slate-500 underline underline-offset-2 hover:text-blue-600">
        {label("settings.system", "Version & Updates")}
      </button>}

      {section === "bot" && <>
        {canEditSettings && <MessengerEventLabels pages={messengerPages} eventNames={eventNameById}
          language={language} apiFetch={apiFetch} />}
      <PageBanner tone="blue" icon={<SettingsIcon className="h-4 w-4" />}>
        {ui("Bot defaults and webhook settings apply workspace-wide. A Facebook Page can serve several events and asks each visitor to choose first.")}
      </PageBanner>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <div className="surface-panel rounded-2xl p-4 sm:p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="flex items-center gap-2 text-lg font-semibold">
                    <Bot className="h-5 w-5 text-blue-600" />
                    {ui("AI Defaults")}
                  </h3>
                  <HelpPopover label={ui("Open note for AI Defaults")}>
                    {ui("Organization-wide prompt policy and baseline model are configured here. Only create per-event overrides when a workspace genuinely needs different behavior than the shared default.")}
                  </HelpPopover>
                </div>
                <p className="text-sm text-slate-500">{ui("Organization-wide prompt and baseline model.")}</p>
                <StatusLine
                  className="mt-1"
                  items={[
                    aiSettingsDirty ? ui("Unsaved changes") : ui("All changes saved"),
                    llmModelsLoading ? ui("Syncing model list") : null,
                  ]}
                />
              </div>
              <ActionButton
                onClick={() => void onSaveAiSettings()}
                disabled={saving}
                tone="blue"
                active
                className="w-full text-sm sm:w-auto"
              >
                {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {ui("Save AI Policy")}
              </ActionButton>
            </div>
            <div className="space-y-4">
              <div className="surface-subpanel space-y-4 rounded-2xl p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Organization Defaults")}</p>
                      <HelpPopover label={ui("Open note for Organization Defaults")}>
                        {ui("Every event inherits these settings unless an event-specific override is enabled. Keep universal tone, model choice, and escalation behavior here rather than repeating it on each event.")}
                      </HelpPopover>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">{ui("Inherited unless an event override is enabled.")}</p>
                  </div>
                  <StatusLine items={[ui("Organization-wide"), ui("Not event facts")]} />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="block text-xs font-bold uppercase text-slate-500">{ui("Organization System Prompt")}</label>
                    <HelpPopover label={ui("Open note for Organization System Prompt")}>
                      {ui("Organization-wide tone, safety rules, and escalation behavior belong here. Event-specific content should stay in Context.")}
                    </HelpPopover>
                  </div>
                  <textarea
                    value={settings.global_system_prompt}
                    onChange={(event) => onSettingsChange({ ...settings, global_system_prompt: event.target.value })}
                    className="h-40 w-full resize-none rounded-xl border border-slate-200 bg-white p-4 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder={ui("Shared tone, safety rules, escalation behavior, and operating style. Do not put event schedules, prices, venue details, or event-specific FAQs here.")}
                  />
                  <InlineWarning tone="amber" className="mt-2 text-xs">
                    {ui("Keep event-specific facts in the selected event Context. Anything saved here is inherited by every event in this organizer.")}
                  </InlineWarning>
                </div>

                <p className="text-sm text-slate-500">{ui("Model selection: Settings Center → AI Management.")}</p>
              </div>

              {llmModelsError && <p className="text-xs text-rose-600">{llmModelsError}</p>}
              {settingsMessage && (
                <p className={`text-xs ${settingsMessage.toLowerCase().includes("failed") || settingsMessage.toLowerCase().includes("error") ? "text-rose-600" : "text-emerald-600"}`}>
                  {ui(settingsMessage)}
                </p>
              )}
            </div>
          </div>

          <div className="surface-panel space-y-4 rounded-2xl p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="flex items-center gap-2 text-lg font-semibold">
                    <Link2 className="h-5 w-5 text-blue-600" />
                    {ui("Bot Connection Library")}
                  </h3>
                  <HelpPopover label={ui("Open note for Bot Connection Library")}>
                    {ui("These are reusable bot and channel credentials owned by the same workspace as the selected event.")}
                  </HelpPopover>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  {ui("Connections not currently routed to the selected event.")}
                </p>
              </div>
            </div>

            <InlineWarning tone="amber">
              {ui("Facebook Pages can link several events. Other channel types still route to one event at a time.")}
            </InlineWarning>

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <div className="surface-tile rounded-xl px-3 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Connections")}</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{workspaceChannelCount}</p>
              </div>
              <div className="surface-tile rounded-xl px-3 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Active")}</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{workspaceActiveChannelCount}</p>
              </div>
              <div className="surface-tile rounded-xl px-3 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Platforms")}</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{workspaceChannelPlatformCount}</p>
              </div>
              <div className="surface-tile rounded-xl px-3 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Events linked")}</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{workspaceChannelEventCount}</p>
              </div>
            </div>

            {workspaceChannelPreview.length === 0 ? (
              <div className="surface-dashed rounded-xl border border-dashed p-4 text-sm text-slate-400">
                {workspaceChannelCount === 0
                  ? ui("No bot connections have been configured yet.")
                  : ui("All bot connections are currently routed to the selected event. Manage them in Selected Event Channels below.")}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {workspaceChannelPreview.map((channel) => {
                  const isSelected = setupSelectedChannelId === channel.id;
                  return (
                    <div
                      key={`workspace-${channel.id}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => onFocusSetupChannel(channel)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onFocusSetupChannel(channel);
                        }
                      }}
                      className={`cursor-pointer rounded-2xl border p-3 transition ${
                        isSelected
                          ? "border-blue-200 bg-blue-50"
                          : "border-slate-200 bg-slate-50 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <ChannelPlatformLogo platform={channel.platform} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold leading-snug text-slate-900">{channel.display_name}</p>
                            {isSelected && <SelectionMarker label={ui("Selected")} />}
                          </div>
                          <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                            {channel.platform_label || channel.platform}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-500">
                            {assignedEventIds(channel).length
                              ? `Linked to ${assignedEventNames(channel).join(", ")}`
                              : ui("Not routed to any event")}
                          </p>
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <ActionButton
                              onClick={(event) => {
                                event.stopPropagation();
                                onOpenChannelConfigDialog(channel);
                              }}
                              tone="blue"
                              className="px-3 text-sm"
                            >
                              <PencilLine className="h-3.5 w-3.5" />
                              {ui("Configure")}
                            </ActionButton>
                            <ActionButton
                              onClick={(event) => {
                                event.stopPropagation();
                                void onAssignChannelToSelectedEvent(channel);
                              }}
                              disabled={eventLoading || selectedEventChannelWritesLocked}
                              tone="neutral"
                              className="px-3 text-sm"
                            >
                              <Link2 className="h-3.5 w-3.5" />
                              {channel.platform === "facebook"
                                ? ui("Add This Event")
                                : assignedEventIds(channel).length
                                  ? ui("Move Route to This Event")
                                  : ui("Route to This Event")}
                            </ActionButton>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {workspaceOtherEventChannels.length > workspaceChannelPreview.length && (
              <p className="text-xs text-slate-500">
                {ui("Showing")} {workspaceChannelPreview.length} {ui("of")} {workspaceOtherEventChannels.length} {ui("bot connections not currently routed to the selected event.")}
              </p>
            )}
          </div>

          <div className="surface-panel space-y-4 rounded-2xl p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="flex items-center gap-2 text-lg font-semibold">
                    <Link2 className="h-5 w-5 text-blue-600" />
                    {ui("Selected Event Channels")}
                  </h3>
                  <HelpPopover label={ui("Open note for Selected Event Channels")}>
                    {ui("Only channels listed here can route incoming messages to the selected event. Use this section for event routing, channel health checks, and event-specific enable or disable actions.")}
                  </HelpPopover>
                </div>
                <StatusLine
                  className="mt-1"
                  items={[
                    `${visibleSelectedEventChannels.length} linked`,
                    selectedEvent ? getEventStatusLabel(selectedEvent.effective_status) : null,
                    selectedEvent?.registration_availability && selectedEvent.registration_availability !== "open"
                      ? getRegistrationAvailabilityLabel(selectedEvent.registration_availability)
                      : null,
                  ]}
                />
                {!channelsCollapsed && (
                  <p className="text-sm text-slate-500">{ui("Assignments that apply only to the selected event.")}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {!channelsCollapsed && (
                  <ActionButton
                    onClick={() => onOpenChannelConfigDialog()}
                    disabled={selectedEventChannelWritesLocked}
                    tone="blue"
                    active
                    className="px-3 text-sm"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {ui("New Connection")}
                  </ActionButton>
                )}
                <CollapseIconButton collapsed={channelsCollapsed} onClick={onToggleChannelsCollapsed} />
              </div>
            </div>

            {!channelsCollapsed && (
              <>
                {selectedEvent && selectedEvent.registration_availability && selectedEvent.registration_availability !== "open" ? (
                  <InlineWarning tone="amber">
                    {ui("Channels remain connected, but closed-registration guardrails are active.")}
                  </InlineWarning>
                ) : (
                  <InlineWarning tone={eventOperatorGuardTone}>
                    {eventOperatorGuardBody}
                  </InlineWarning>
                )}

                {visibleSelectedEventChannels.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-4 text-sm text-slate-400">
                    {ui("No channels are routed to this event yet. Use New Connection to create one, or route an existing connection from Bot Connection Library above.")}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    {visibleSelectedEventChannels.map((channel) => {
                      const isSelected = setupSelectedChannel?.id === channel.id;
                      const isFocused = isSearchFocused("channel", channel.id);
                      const disableToggle = selectedEventChannelWritesLocked && !channel.is_active;
                      const tokenStatusMeta = getChannelTokenStatusMeta(channel);
                      const toggleLabel = disableToggle ? "Locked" : channel.is_active ? "Disable" : "Enable";

                      return (
                        <div
                          key={channel.id}
                          id={getSearchTargetDomId("channel", channel.id)}
                          role="button"
                          tabIndex={0}
                          onClick={() => onSelectSetupChannel(channel)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              onSelectSetupChannel(channel);
                            }
                          }}
                          className={`cursor-pointer rounded-2xl border p-3 transition ${
                            isSelected ? "border-blue-200 bg-blue-50" : "border-slate-200 bg-slate-50 hover:border-slate-300"
                          } ${isFocused ? "ring-2 ring-blue-200 ring-offset-2" : ""}`}
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-start gap-3">
                              <ChannelPlatformLogo platform={channel.platform} />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-sm font-semibold leading-snug text-slate-900">{channel.display_name}</p>
                                  {isSelected && <SelectionMarker label={ui("Selected")} />}
                                </div>
                                <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                                  {channel.platform_label || channel.platform}
                                </p>
                                <p className="mt-1 break-all font-mono text-[11px] text-slate-500">{channel.external_id}</p>
                              </div>
                            </div>
                            <StatusLine
                              items={[
                                channel.connection_status ? `Connected ${channel.connection_status}` : ui("Connection incomplete"),
                                channel.is_active ? ui("Channel active") : ui("Channel inactive"),
                                <span className={`inline-flex items-center gap-1.5 ${tokenStatusMeta.className}`}>
                                  {tokenStatusMeta.icon}
                                  {ui(tokenStatusMeta.label)}
                                </span>,
                              ]}
                            />
                            {channel.missing_requirements && channel.missing_requirements.length > 0 && (
                              <p className="text-xs text-amber-700">{ui("Missing:")} {channel.missing_requirements.join(", ")}</p>
                            )}
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <ActionButton
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onOpenChannelConfigDialog(channel);
                                }}
                                tone="blue"
                                className="px-3 text-sm"
                              >
                                <PencilLine className="h-3.5 w-3.5" />
                                {ui("Configure")}
                              </ActionButton>
                              <ActionButton
                                onClick={(event) => {
                                  event.stopPropagation();
                                  void onUnassignChannelFromSelectedEvent(channel);
                                }}
                                disabled={eventLoading}
                                tone="neutral"
                                className="px-3 text-sm"
                              >
                                <Link2 className="h-3.5 w-3.5" />
                                {ui("Remove from Event")}
                              </ActionButton>
                              <ActionButton
                                onClick={(event) => {
                                  event.stopPropagation();
                                  void onToggleChannel(channel);
                                }}
                                disabled={eventLoading || disableToggle}
                                tone={disableToggle ? "neutral" : channel.is_active ? "amber" : "emerald"}
                                className="px-3 text-sm"
                              >
                                <Power className="h-3.5 w-3.5" />
                                {ui(toggleLabel)}
                              </ActionButton>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {selectedEvent && selectedEventChannelWritesLocked && (
                  <p className="text-xs text-amber-700">
                    {ui("Archived, closed, or cancelled events cannot link or re-enable channels. You can still remove an assignment or disable an active channel if you want to stop replies entirely.")}
                  </p>
                )}
                {selectedEvent && !selectedEventChannelWritesLocked && selectedEvent.registration_availability && selectedEvent.registration_availability !== "open" && (
                  <p className="text-xs text-slate-500">
                    {ui("Channel wiring stays available, but this event currently responds with guardrails for")} <span className="font-semibold">{getRegistrationAvailabilityLabel(selectedEvent.registration_availability)}</span> {ui("instead of accepting normal registrations.")}
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        <div className="space-y-4 xl:col-span-4">
          <div className={`surface-panel rounded-2xl ${webhookConfigCollapsed ? "p-3 sm:p-3" : "space-y-4 p-4 sm:p-5"}`}>
            <div className={`${webhookConfigCollapsed ? "mb-0" : "mb-4"} flex items-center justify-between gap-2`}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="flex items-center gap-2 text-lg font-semibold">
                    <SettingsIcon className="h-5 w-5 text-blue-600" />
                    {ui("Webhook & Sync")}
                  </h3>
                  <HelpPopover label={ui("Open note for Webhook & Sync")}>
                    {ui("Organization-level endpoints live here. Selecting a channel card only changes which event assignment you are inspecting, not the underlying shared endpoint configuration.")}
                  </HelpPopover>
                </div>
                {!webhookConfigCollapsed && (
                  <p className="text-sm text-slate-500">{ui("Shared endpoints and sync secrets for connected channels.")}</p>
                )}
              </div>
              <CollapseIconButton collapsed={webhookConfigCollapsed} onClick={onToggleWebhookConfigCollapsed} />
            </div>
            {!webhookConfigCollapsed && (
              <div className="space-y-4">
                <div className="surface-subpanel rounded-2xl p-4">
                  {setupSelectedChannel ? (
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <ChannelPlatformLogo platform={setupSelectedChannel.platform} className="h-11 w-11 rounded-2xl" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900">{setupSelectedChannel.display_name}</p>
                            <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                              {setupSelectedChannel.platform_label || setupSelectedChannel.platform}
                            </p>
                            <p className="mt-1 break-all font-mono text-xs text-slate-500">{setupSelectedChannel.external_id}</p>
                          </div>
                        </div>
                        <ActionButton
                          onClick={() => onOpenChannelConfigDialog(setupSelectedChannel)}
                          tone="blue"
                          className="px-3 text-sm"
                        >
                          <PencilLine className="h-3.5 w-3.5" />
                          {ui("Configure")}
                        </ActionButton>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusLine
                          items={[
                            setupSelectedChannel.connection_status || "incomplete",
                            setupSelectedChannel.is_active ? ui("active") : ui("inactive"),
                          ]}
                        />
                      </div>
                      {setupSelectedChannel.platform_description && (
                        <p className="text-xs text-slate-600">{setupSelectedChannel.platform_description}</p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-sm font-semibold text-slate-900">{ui("No channel selected")}</p>
                      <p className="text-xs text-slate-500">{ui("Assign the first event channel to load endpoint setup details here.")}</p>
                      <ActionButton
                        onClick={() => onOpenChannelConfigDialog()}
                        tone="blue"
                        active
                        className="px-3 text-sm"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {ui("Assign Channel")}
                      </ActionButton>
                    </div>
                  )}
                </div>
                <div className="surface-subpanel rounded-2xl p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Webhook Endpoint")}</label>
                      <div className="mt-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                        <Link2 className="h-4 w-4 shrink-0 text-slate-400" />
                        <select
                          value={selectedWebhookConfigKey}
                          onChange={(event) => onSelectedWebhookConfigKeyChange(event.target.value)}
                          className="min-w-0 w-full bg-transparent text-sm font-medium outline-none"
                        >
                          {setupWebhookItems.map((item) => (
                            <option key={item.key} value={item.key}>
                              {ui(item.label)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <button
                      onClick={() => void onCopyToClipboard(selectedWebhookConfigItem.value)}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                      aria-label={`${ui("Copy")}: ${ui(selectedWebhookConfigItem.label)}`}
                    >
                      {copied ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4 text-slate-400" />}
                      <span>{ui("Copy URL")}</span>
                    </button>
                  </div>
                  <div className="mt-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Selected Endpoint")}</p>
                    <p className="mt-2 text-sm font-semibold text-slate-900">{ui(selectedWebhookConfigItem.label)}</p>
                  </div>
                  <textarea
                    readOnly
                    value={selectedWebhookConfigItem.value}
                    rows={4}
                    className="mt-3 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 font-mono text-sm leading-relaxed outline-none"
                  />
                  {selectedWebhookConfigItem.help ? (
                    <div className="mt-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs leading-relaxed text-slate-600">
                      {selectedWebhookConfigItem.help}
                    </div>
                  ) : null}
                  {setupSelectedChannel?.platform === "web_chat" && (
                    <div className="mt-3 space-y-2 rounded-2xl border border-violet-100 bg-violet-50 p-3">
                      <p className="text-xs font-semibold text-violet-800">{ui("Web Chat Embed Snippet")}</p>
                      <pre className="overflow-x-auto rounded-lg border border-violet-100 bg-white p-3 text-[11px] leading-relaxed text-slate-700">
                        <code>{buildWebChatEmbedSnippet(appUrl, setupSelectedChannel.external_id)}</code>
                      </pre>
                      <div className="flex flex-wrap items-center gap-2">
                        <ActionButton
                          onClick={() => void onCopyToClipboard(buildWebChatEmbedSnippet(appUrl, setupSelectedChannel.external_id))}
                          tone="violet"
                        >
                          {ui("Copy Embed")}
                        </ActionButton>
                        <ActionButton
                          onClick={() => void onCopyToClipboard(`${appUrl}/api/webchat/config/${encodeURIComponent(setupSelectedChannel.external_id)}`)}
                          tone="neutral"
                        >
                          {ui("Copy Config URL")}
                        </ActionButton>
                      </div>
                    </div>
                  )}
                  <p className="mt-3 text-xs text-slate-500">{ui("Endpoint list auto-filters by the selected channel platform.")}</p>
                </div>
                <div className="surface-subpanel rounded-2xl p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <label className="block text-xs font-bold uppercase tracking-[0.18em] text-slate-500">{ui("Verify Token")}</label>
                    <StatusLine items={[webhookSettingsDirty ? ui("Unsaved") : ui("Saved")]} />
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={settings.verify_token}
                      onChange={(event) => onSettingsChange({ ...settings, verify_token: event.target.value })}
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <ActionButton
                      onClick={() => void onSaveWebhookSettings()}
                      tone="blue"
                      active
                      className="px-3"
                    >
                      <Save className="h-5 w-5" />
                      {ui("Save")}
                    </ActionButton>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      </>}
    </motion.div>
  );
}
