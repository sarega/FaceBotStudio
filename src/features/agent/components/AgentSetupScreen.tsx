import { useAdminCopy } from "../../../lib/adminWorkspaceCopy";
import { motion } from "motion/react";
import {
  Bot,
  Copy,
  Link2,
  RefreshCw,
  Save,
} from "lucide-react";

import {
  ActionButton,
  CollapseIconButton,
  HelpPopover,
  StatusBadge,
} from "../../../components/shared/AppUi";
import type { Settings } from "../../../types";

type AgentSetupScreenProps = {
  onSaveAgentSettings: () => unknown;
  saving: boolean;
  canEditSettings: boolean;
  settings: Settings;
  onSettingsChange: (nextSettings: Settings) => void;
  agentRuntimeCollapsed: boolean;
  onToggleAgentRuntimeCollapsed: () => void;
  recommendedAdminAgentPrompt: string;
  desktopNotifyEnabled: boolean;
  onDesktopNotifyEnabledChange: (enabled: boolean) => void;
  desktopNotificationSupported: boolean;
  desktopNotifyPermission: "default" | "granted" | "denied" | "unsupported";
  desktopNotifyPermissionLabel: string;
  onRequestDesktopNotificationPermission: () => unknown;
  selectedEventId: string;
  agentExternalChannelCollapsed: boolean;
  onToggleAgentExternalChannelCollapsed: () => void;
  adminAgentTelegramWebhookUrl: string;
  adminAgentTelegramSetWebhookUrl: string;
  onCopyToClipboard: (value: string) => unknown;
  settingsMessage: string;
};

export function AgentSetupScreen({
  onSaveAgentSettings,
  saving,
  canEditSettings,
  settings,
  onSettingsChange,
  agentRuntimeCollapsed,
  onToggleAgentRuntimeCollapsed,
  recommendedAdminAgentPrompt,
  desktopNotifyEnabled,
  onDesktopNotifyEnabledChange,
  desktopNotificationSupported,
  desktopNotifyPermission,
  desktopNotifyPermissionLabel,
  onRequestDesktopNotificationPermission,
  selectedEventId,
  agentExternalChannelCollapsed,
  onToggleAgentExternalChannelCollapsed,
  adminAgentTelegramWebhookUrl,
  adminAgentTelegramSetWebhookUrl,
  onCopyToClipboard,
  settingsMessage,
}: AgentSetupScreenProps) {
  const ui = useAdminCopy();
  return (
    <motion.div
      key="agent-setup"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="space-y-4 xl:max-w-4xl"
    >
      <div className="flex items-center justify-end">
        <ActionButton
          onClick={() => void onSaveAgentSettings()}
          disabled={saving || !canEditSettings}
          tone="violet"
          active
          className="whitespace-nowrap px-3 text-sm"
        >
          {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {ui("Save Agent Setup")}
        </ActionButton>
      </div>

      <section className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/40 p-3">
        <div>
          <h4 className="text-sm font-semibold text-slate-800">{ui("Public Bot Settings · Current Event")}</h4>
          <p className="text-xs text-slate-500">{ui("Controls the attendee chatbot, separate from the Admin Agent settings below.")}</p>
        </div>
        <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm">
          <input
            type="checkbox"
            role="switch"
            checked={settings.public_bot_sms_consent_enabled === "1"}
            onChange={(event) => onSettingsChange({ ...settings, public_bot_sms_consent_enabled: event.target.checked ? "1" : "0" })}
            disabled={!canEditSettings}
            className="mt-0.5 h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-slate-400 p-1 before:block before:h-4 before:w-4 before:rounded-full before:bg-white checked:bg-violet-600 checked:before:translate-x-5 disabled:opacity-50"
          />
          <span>
            <span className="block font-semibold text-slate-800">{ui("Ask for SMS reminder consent after registration")} · {ui(settings.public_bot_sms_consent_enabled === "1" ? "On" : "Off")}</span>
            <span className="mt-1 block text-xs text-slate-500">
              {ui("OFF by default. When off, the public bot neither asks about SMS nor offers its consent tool. This option does not activate SMS delivery.")}
            </span>
          </span>
        </label>
        <p className="text-xs text-slate-500">
          {ui("The editable public chatbot Organization System Prompt is in Settings → AI Settings. Existing prompt text is preserved.")}
        </p>
      </section>

      <div className={`workspace-section workspace-section-violet rounded-2xl border border-slate-200 bg-white shadow-sm ${agentRuntimeCollapsed ? "p-3" : "space-y-4 p-4"}`}>
        <div className={`flex justify-between gap-3 ${agentRuntimeCollapsed ? "items-center" : "items-start"}`}>
          <button
            type="button"
            onClick={onToggleAgentRuntimeCollapsed}
            className="min-w-0 flex-1 text-left"
            aria-label={ui(agentRuntimeCollapsed ? "Expand Agent Runtime" : "Collapse Agent Runtime")}
          >
            <h3 className="flex items-center gap-2 text-lg font-semibold">
              <Bot className="h-5 w-5 text-violet-600" />
              {ui("Agent Runtime")}
            </h3>
            {!agentRuntimeCollapsed && (
              <p className="text-sm text-slate-500">
                {ui("Configure public chatbot options and the separate Admin Agent prompt, model, and routing.")}
              </p>
            )}
          </button>
          <CollapseIconButton
            collapsed={agentRuntimeCollapsed}
            onClick={onToggleAgentRuntimeCollapsed}
            label={ui("Agent Runtime")}
          />
        </div>

        {!agentRuntimeCollapsed && (
          <>
            <label className="block text-xs font-semibold text-slate-600">
              {ui("Report tone")}
              <select value={settings.admin_agent_report_tone === "concise" ? "concise" : "friendly"}
                onChange={event => onSettingsChange({ ...settings, admin_agent_report_tone: event.target.value })}
                disabled={!canEditSettings}
                className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                <option value="friendly">{ui("Conversational")}</option>
                <option value="concise">{ui("Concise and direct")}</option>
              </select>
            </label>

            <div className="workspace-control-band rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={settings.admin_agent_enabled === "1"}
                  onChange={(event) => onSettingsChange({ ...settings, admin_agent_enabled: event.target.checked ? "1" : "0" })}
                  disabled={!canEditSettings}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                />
                <span>
                  <span className="font-semibold text-slate-800">{ui("Enable Admin Agent")}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">{ui("Controls both in-app Agent console and external Agent endpoints.")}</span>
                </span>
              </label>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="block text-xs font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Agent System Prompt (Admin)")}</label>
                <ActionButton
                  onClick={() => onSettingsChange({ ...settings, admin_agent_system_prompt: recommendedAdminAgentPrompt })}
                  disabled={!canEditSettings}
                  tone="neutral"
                  className="min-h-0 px-2 py-1 text-[11px]"
                >
                  {ui("Use Recommended")}
                </ActionButton>
              </div>
              <textarea
                value={settings.admin_agent_system_prompt}
                onChange={(event) => onSettingsChange({ ...settings, admin_agent_system_prompt: event.target.value })}
                disabled={!canEditSettings}
                className="h-28 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-500"
                placeholder={ui("System prompt for internal admin operations (separate from attendee chat bot)")}
              />
              <p className="mt-1 text-[11px] text-slate-500">{ui("This prompt applies only to Admin Agent and does not affect the public-facing attendee bot.")}</p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Agent Model")}</label>
                <p className="text-sm break-all">{settings.admin_agent_model || ui("Inherit default")}</p><p className="text-xs text-slate-500">{ui("Settings Center → AI Management")}</p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Default Event ID (External)")}</label>
                <div className="flex gap-2">
                  <input
                    value={settings.admin_agent_default_event_id}
                    onChange={(event) => onSettingsChange({ ...settings, admin_agent_default_event_id: event.target.value })}
                    disabled={!canEditSettings}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-violet-500"
                    placeholder="evt_default"
                  />
                  <ActionButton
                    onClick={() => onSettingsChange({ ...settings, admin_agent_default_event_id: selectedEventId })}
                    disabled={!canEditSettings || !selectedEventId}
                    tone="neutral"
                    className="shrink-0 px-2.5 text-[11px]"
                  >
                    {ui("Use Current")}
                  </ActionButton>
                </div>
              </div>
            </div>

            <section className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/40 p-3">
              <h4 className="text-sm font-semibold text-slate-800">{ui("Autonomous Admin Agent · Telegram")}</h4>
              <p className="text-xs text-slate-500">{ui("Background reports require Admin Agent, Telegram, authorized chat IDs, and Redis on the worker. Read-only checks cannot change registrations or events.")}</p>
              {([
                ["admin_agent_autonomous_enabled", "Enable Autonomous Agent"],
                ["admin_agent_daily_report_enabled", "Daily Event Summary"],
                ["admin_agent_critical_alerts_enabled", "Critical issue alerts"],
                ["admin_agent_error_analysis_enabled", "Include error analysis"],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex items-center gap-3 text-sm">
                  <input type="checkbox" checked={settings[key] === "1"}
                    onChange={(event) => onSettingsChange({ ...settings, [key]: event.target.checked ? "1" : "0" })}
                    disabled={!canEditSettings || (key !== "admin_agent_autonomous_enabled" && settings.admin_agent_autonomous_enabled !== "1")}
                    className="h-4 w-4 rounded border border-slate-300 text-violet-600 focus:ring-violet-500" />
                  <span>{ui(label)}</span>
                </label>
              ))}
              <label className="flex flex-wrap items-center gap-3 text-sm">
                {ui("Daily report time (Asia/Bangkok)")}
                <input type="time" value={settings.admin_agent_daily_report_time || "08:00"}
                  onChange={(event) => onSettingsChange({ ...settings, admin_agent_daily_report_time: event.target.value })}
                  disabled={!canEditSettings || settings.admin_agent_autonomous_enabled !== "1"}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1" />
              </label>
              <p className="text-xs text-slate-500">{ui("Default 08:00 Bangkok. Sends to existing Admin Agent Telegram allowed chat IDs. Analysis uses stored event, notification and audit records, not server infrastructure monitoring.")}</p>
            </section>

            <details className="workspace-disclosure rounded-xl border border-slate-200 bg-slate-50">
              <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-semibold text-slate-800">
                {ui("Advanced Action Policy")}
              </summary>
              <div className="space-y-2 border-t border-slate-200 px-3 py-3 text-sm">
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={settings.admin_agent_policy_read_event !== "0"}
                    onChange={(event) => onSettingsChange({ ...settings, admin_agent_policy_read_event: event.target.checked ? "1" : "0" })}
                    disabled={!canEditSettings}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span><span className="font-medium">{ui("Event Read")}</span> <span className="text-xs text-slate-500">{ui("find_event, event overview")}</span></span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={settings.admin_agent_policy_manage_event_setup === "1"}
                    onChange={(event) => onSettingsChange({ ...settings, admin_agent_policy_manage_event_setup: event.target.checked ? "1" : "0" })}
                    disabled={!canEditSettings}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span><span className="font-medium">{ui("Event Setup Write")}</span> <span className="text-xs text-slate-500">{ui("create event + set detail/rules")}</span></span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={settings.admin_agent_policy_manage_event_status === "1"}
                    onChange={(event) => onSettingsChange({ ...settings, admin_agent_policy_manage_event_status: event.target.checked ? "1" : "0" })}
                    disabled={!canEditSettings}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span><span className="font-medium">{ui("Event Status Write")}</span> <span className="text-xs text-slate-500">{ui("set pending/active/inactive/cancelled/archived")}</span></span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={settings.admin_agent_policy_manage_event_context === "1"}
                    onChange={(event) => onSettingsChange({ ...settings, admin_agent_policy_manage_event_context: event.target.checked ? "1" : "0" })}
                    disabled={!canEditSettings}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span><span className="font-medium">{ui("Event Context Write")}</span> <span className="text-xs text-slate-500">{ui("update context knowledge")}</span></span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={settings.admin_agent_policy_manage_outreach !== "0"}
                    onChange={(event) => onSettingsChange({ ...settings, admin_agent_policy_manage_outreach: event.target.checked ? "1" : "0" })}
                    disabled={!canEditSettings}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span><span className="font-medium">{ui("Outreach Setup")}</span> <span className="text-xs text-slate-500">{ui("create campaign, targets, and Press Kit records — never sends messages")}</span></span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={settings.admin_agent_policy_read_registration !== "0"}
                    onChange={(event) => onSettingsChange({ ...settings, admin_agent_policy_read_registration: event.target.checked ? "1" : "0" })}
                    disabled={!canEditSettings}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span><span className="font-medium">{ui("Registration Read")}</span> <span className="text-xs text-slate-500">{ui("find/list/count/timeline")}</span></span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={settings.admin_agent_policy_manage_registration !== "0"}
                    onChange={(event) => onSettingsChange({ ...settings, admin_agent_policy_manage_registration: event.target.checked ? "1" : "0" })}
                    disabled={!canEditSettings}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span><span className="font-medium">{ui("Registration Write")}</span> <span className="text-xs text-slate-500">{ui("set status, resend ticket/email")}</span></span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={settings.admin_agent_policy_message_user !== "0"}
                    onChange={(event) => onSettingsChange({ ...settings, admin_agent_policy_message_user: event.target.checked ? "1" : "0" })}
                    disabled={!canEditSettings}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span><span className="font-medium">{ui("Messaging Actions")}</span> <span className="text-xs text-slate-500">{ui("send message, retry bot")}</span></span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={settings.admin_agent_policy_search_all_events !== "0"}
                    onChange={(event) => onSettingsChange({ ...settings, admin_agent_policy_search_all_events: event.target.checked ? "1" : "0" })}
                    disabled={!canEditSettings}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span><span className="font-medium">{ui("Search Whole System")}</span> <span className="text-xs text-slate-500">{ui("allow cross-event search/override")}</span></span>
                </label>
              </div>
            </details>

            <details className="workspace-disclosure rounded-xl border border-slate-200 bg-slate-50">
              <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-semibold text-slate-800">
                {ui("Notification Automation")}
              </summary>
              <div className="space-y-3 border-t border-slate-200 px-3 py-3 text-sm">
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={settings.admin_agent_notification_enabled === "1"}
                    onChange={(event) => onSettingsChange({ ...settings, admin_agent_notification_enabled: event.target.checked ? "1" : "0" })}
                    disabled={!canEditSettings}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span>
                    <span className="font-medium">{ui("Enable Auto Notifications")}</span>
                    <span className="text-xs text-slate-500">{ui("Send registration activity and public chat attention alerts to admin automatically.")}</span>
                  </span>
                </label>

                <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        checked={desktopNotifyEnabled}
                        onChange={(event) => onDesktopNotifyEnabledChange(event.target.checked)}
                        disabled={!canEditSettings || !desktopNotificationSupported || settings.admin_agent_notification_enabled !== "1"}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                      />
                      <span>
                        <span className="font-medium">{ui("Desktop Notifications (This Browser)")}</span>
                        <span className="text-xs text-slate-500">{ui("Show native browser notifications from registration changes and public chat attention signals.")}</span>
                      </span>
                    </label>
                    <ActionButton
                      onClick={() => void onRequestDesktopNotificationPermission()}
                      disabled={!canEditSettings || !desktopNotificationSupported || desktopNotifyPermission === "granted"}
                      tone="neutral"
                      className="px-2.5 py-1.5 text-xs"
                    >
                      {ui("Request Permission")}
                    </ActionButton>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <StatusBadge
                      tone={
                        desktopNotifyPermission === "granted"
                          ? "emerald"
                          : desktopNotifyPermission === "denied"
                          ? "rose"
                          : "neutral"
                      }
                    >
                      {desktopNotifyPermissionLabel}
                    </StatusBadge>
                    <span className="text-[11px] text-slate-500">{ui("Requires browser permission and an active web session.")}</span>
                  </div>
                </div>

                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={settings.admin_agent_notification_on_registration_created !== "0"}
                    onChange={(event) => onSettingsChange({ ...settings, admin_agent_notification_on_registration_created: event.target.checked ? "1" : "0" })}
                    disabled={!canEditSettings || settings.admin_agent_notification_enabled !== "1"}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span>
                    <span className="font-medium">{ui("Notify On New Registration")}</span>
                    <span className="text-xs text-slate-500">{ui("Trigger when a new attendee is created.")}</span>
                  </span>
                </label>

                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={settings.admin_agent_notification_on_registration_status_changed !== "0"}
                    onChange={(event) => onSettingsChange({ ...settings, admin_agent_notification_on_registration_status_changed: event.target.checked ? "1" : "0" })}
                    disabled={!canEditSettings || settings.admin_agent_notification_enabled !== "1"}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span>
                    <span className="font-medium">{ui("Notify On Status Changes")}</span>
                    <span className="text-xs text-slate-500">{ui("Trigger when status changes (registered/cancelled/checked-in).")}</span>
                  </span>
                </label>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Notification Scope")}</label>
                    <select
                      value={settings.admin_agent_notification_scope}
                      onChange={(event) => onSettingsChange({ ...settings, admin_agent_notification_scope: event.target.value === "event" ? "event" : "all" })}
                      disabled={!canEditSettings || settings.admin_agent_notification_enabled !== "1"}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-500"
                    >
                      <option value="all">{ui("All Events")}</option>
                      <option value="event">{ui("One Event Only")}</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Target Event ID")}</label>
                    <div className="flex gap-2">
                      <input
                        value={settings.admin_agent_notification_event_id}
                        onChange={(event) => onSettingsChange({ ...settings, admin_agent_notification_event_id: event.target.value })}
                        disabled={!canEditSettings || settings.admin_agent_notification_enabled !== "1" || settings.admin_agent_notification_scope !== "event"}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-violet-500 disabled:bg-slate-100"
                        placeholder="evt_default"
                      />
                      <ActionButton
                        onClick={() => onSettingsChange({ ...settings, admin_agent_notification_event_id: selectedEventId })}
                        disabled={
                          !canEditSettings
                          || settings.admin_agent_notification_enabled !== "1"
                          || settings.admin_agent_notification_scope !== "event"
                          || !selectedEventId
                        }
                        tone="neutral"
                        className="shrink-0 px-2.5 text-[11px]"
                      >
                        {ui("Use Current")}
                      </ActionButton>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-500">
                  {ui("Delivery channel uses Admin Agent Telegram Bot + Allowed Chat IDs. If Telegram access is disabled or no chat IDs are configured, notifications will be skipped.")}
                </p>
              </div>
            </details>

            {!canEditSettings && (
              <p className="text-xs text-amber-600">{ui("Only owner/admin can change Agent settings. Operator can still run commands.")}</p>
            )}
          </>
        )}
      </div>

      <div className={`workspace-section workspace-section-cyan rounded-2xl border border-slate-200 bg-white shadow-sm ${agentExternalChannelCollapsed ? "p-3" : "space-y-4 p-4"}`}>
        <div className={`flex justify-between gap-3 ${agentExternalChannelCollapsed ? "items-center" : "items-start"}`}>
          <button
            type="button"
            onClick={onToggleAgentExternalChannelCollapsed}
            className="min-w-0 flex-1 text-left"
            aria-label={ui(agentExternalChannelCollapsed ? "Expand External Agent Channel" : "Collapse External Agent Channel")}
          >
            <h3 className="flex items-center gap-2 text-lg font-semibold">
              <Link2 className="h-5 w-5 text-violet-600" />
              {ui("External Agent Channel (Telegram)")}
            </h3>
            {!agentExternalChannelCollapsed && (
              <p className="text-sm text-slate-500">
                {ui("Dedicated Telegram webhook for Admin Agent commands, separate from event chat channels.")}
              </p>
            )}
          </button>
          <div className="flex items-center gap-2">
            {!agentExternalChannelCollapsed && (
              <HelpPopover label={ui("Open note for Admin Agent Telegram setup")}>
                <p className="font-semibold text-slate-700">{ui("Telegram setup (step by step)")}</p>
                <ol className="mt-2 list-decimal space-y-1 pl-4">
                  <li>{ui("Create a bot with BotFather and copy the bot token.")}</li>
                  <li>{ui("Turn on Enable Telegram Access, then click Save Agent Setup.")}</li>
                  <li>{ui("Click Copy setWebhook and open the URL to register the webhook.")}</li>
                  <li>{ui("Open Telegram and send")} <code>/myid</code> {ui("to the bot to get the numeric")} <code>chat_id</code>.</li>
                  <li>{ui("Paste that")} <code>chat_id</code> {ui("into Allowed Chat IDs, one ID per line.")}</li>
                </ol>
                <p className="mt-2 text-[11px] text-slate-500">
                  {ui("Important: Allowed Chat IDs must use numeric user or group chat IDs, not a bot name or username such as")} <code>@fb_bot</code>.
                </p>
                <p className="mt-2 text-[11px] text-slate-500">
                  {ui("Webhook Secret Token is optional for extra security. If you use it, set the same value in both the app and the setWebhook request.")}
                </p>
              </HelpPopover>
            )}
            <CollapseIconButton
              collapsed={agentExternalChannelCollapsed}
              onClick={onToggleAgentExternalChannelCollapsed}
              label={ui("External Agent Channel")}
            />
          </div>
        </div>

        {!agentExternalChannelCollapsed && (
          <>
            <label className="workspace-control-band flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={settings.admin_agent_telegram_enabled === "1"}
                onChange={(event) => onSettingsChange({ ...settings, admin_agent_telegram_enabled: event.target.checked ? "1" : "0" })}
                disabled={!canEditSettings}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
              />
              <span>
                <span className="font-semibold text-slate-800">{ui("Enable Telegram Access")}</span>
                <span className="mt-0.5 block text-xs text-slate-500">{ui("When enabled, incoming Telegram updates can run Admin Agent commands.")}</span>
              </span>
            </label>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Telegram Bot Token")}</label>
                <input
                  type="password"
                  value={settings.admin_agent_telegram_bot_token}
                  onChange={(event) => onSettingsChange({ ...settings, admin_agent_telegram_bot_token: event.target.value })}
                  disabled={!canEditSettings}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-violet-500"
                  placeholder="123456:ABC..."
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Webhook Secret Token")}</label>
                <input
                  type="password"
                  value={settings.admin_agent_telegram_webhook_secret}
                  onChange={(event) => onSettingsChange({ ...settings, admin_agent_telegram_webhook_secret: event.target.value })}
                  disabled={!canEditSettings}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-violet-500"
                  placeholder={ui("Set same value in Telegram setWebhook secret_token")}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Allowed Chat IDs")}</label>
                <textarea
                  value={settings.admin_agent_telegram_allowed_chat_ids}
                  onChange={(event) => onSettingsChange({ ...settings, admin_agent_telegram_allowed_chat_ids: event.target.value })}
                  disabled={!canEditSettings}
                  className="h-20 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-violet-500"
                  placeholder={ui("Numeric chat_id only, one per line (e.g. 123456789 or -100...). Leave blank = allow all.")}
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  {ui("Use your own chat_id (not bot name/username). Send")} <code>/myid</code> {ui("to the bot to see it.")}
                </p>
              </div>
            </div>

            <div className="workspace-control-band space-y-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">{ui("Telegram Webhook URL")}</p>
              <code className="block break-all text-xs text-slate-700">{adminAgentTelegramWebhookUrl}</code>
              <div className="flex flex-wrap gap-2">
                <ActionButton
                  onClick={() => void onCopyToClipboard(adminAgentTelegramWebhookUrl)}
                  tone="neutral"
                  className="min-h-0 px-2.5 py-1.5 text-xs"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {ui("Copy URL")}
                </ActionButton>
                <ActionButton
                  onClick={() => void onCopyToClipboard(adminAgentTelegramSetWebhookUrl)}
                  tone="neutral"
                  disabled={!adminAgentTelegramSetWebhookUrl}
                  className="min-h-0 px-2.5 py-1.5 text-xs"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {ui("Copy setWebhook")}
                </ActionButton>
              </div>
              {adminAgentTelegramSetWebhookUrl && (
                <code className="block break-all text-[11px] text-slate-500">{adminAgentTelegramSetWebhookUrl}</code>
              )}
            </div>
          </>
        )}
      </div>

      {settingsMessage && (
        <p className={`text-xs ${settingsMessage.toLowerCase().includes("failed") || settingsMessage.toLowerCase().includes("error") ? "text-rose-600" : "text-emerald-600"}`}>
          {ui(settingsMessage)}
        </p>
      )}
    </motion.div>
  );
}
