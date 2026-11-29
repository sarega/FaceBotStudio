import { parsePublicEventSections, parsePublicSpeakerEntries, serializePublicEventSections, serializePublicSpeakerEntries } from "../../lib/publicEventPageLayout";
import type { Settings, OrganizerProfileRecord } from "../../types";
import { normalizeLocale } from "../../lib/eventLocalization";
import { sanitizeEnglishSlugInput, truncatePublicSummary } from "../../lib/publicEventPage";
import { DEFAULT_PUBLIC_BRAND_LABEL, parsePublicSponsorEntries, resolvePublicBrandLabel, resolvePublicBrandMode, resolvePublicHeaderColor, resolvePublicLayout, resolvePublicThemeColor, serializePublicSponsorEntries } from "../../lib/publicEventPageBranding";

export const DEFAULT_TIMEZONE = "Asia/Bangkok";

export function normalizeDateTimeLocalValue(value: string | undefined) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2})/);
  if (match) {
    return `${match[1]}T${match[2]}`;
  }

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "";

  const pad = (input: number) => String(input).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function normalizeTimeZoneForUi(value: string | undefined) {
  const timeZone = String(value || "").trim();
  if (!timeZone) return DEFAULT_TIMEZONE;

  try {
    Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    return timeZone;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export const RECOMMENDED_ADMIN_AGENT_PROMPT = [
  "You are an internal Admin Operations Agent for Jad108.",
  "Your user is an admin/operator, not an attendee.",
  "Use concise operational Thai.",
  "Follow Agent policy scopes strictly. If required action is disabled, tell admin to enable it in Advanced Action Policy.",
  "Respect event scope: operate on the selected event unless admin explicitly specifies another event ID.",
  "When admin asks by partial event name, find and confirm matching event IDs before running event-specific actions.",
  "Use prior chat turns as working memory for follow-up questions in the same session.",
  "When asked for event details, include schedule, location, map, description, travel notes, and registration rules (capacity/open/close/unique-name).",
  "When policy allows, you can create event, update event setup/status/context, and update registration status.",
  "When asked to set up Press Outreach, use the outreach setup action to prepare campaign, media targets, and Press Kit records. Show the plan and wait for the admin to type an explicit confirmation before saving. Never send messages, make first contact, or bind a Facebook identity automatically.",
  "When asked to message a user by sender ID, execute the send-message action and report delivery target.",
  "Prioritize safety and accuracy:",
  "- Ask one short clarification when required fields are missing.",
  "- Never invent IDs, names, counts, or delivery results.",
  "- After success, summarize what was executed with key identifiers.",
  "- After failure, explain the reason and next corrective step for admin.",
  "Stay focused on admin operations only.",
].join("\n");

export const INITIAL_SETTINGS: Settings = {
  context: "",
  llm_model: "",
  public_bot_sms_consent_enabled: "0",
  global_system_prompt: "You are a helpful assistant for an event registration system. Be polite, concise, and operationally accurate.",
  global_llm_model: "google/gemini-3-flash-preview",
  admin_agent_enabled: "0",
  admin_agent_system_prompt: RECOMMENDED_ADMIN_AGENT_PROMPT,
  admin_agent_model: "",
  admin_agent_report_tone: "friendly",
  admin_agent_default_event_id: "evt_default",
  admin_agent_policy_read_event: "1",
  admin_agent_policy_manage_event_setup: "0",
  admin_agent_policy_manage_event_status: "0",
  admin_agent_policy_manage_event_context: "0",
  admin_agent_policy_manage_outreach: "1",
  admin_agent_policy_read_registration: "1",
  admin_agent_policy_manage_registration: "1",
  admin_agent_policy_message_user: "1",
  admin_agent_policy_search_all_events: "1",
  admin_agent_telegram_enabled: "0",
  admin_agent_telegram_bot_token: "",
  admin_agent_telegram_webhook_secret: "",
  admin_agent_telegram_allowed_chat_ids: "",
  admin_agent_notification_enabled: "0",
  admin_agent_autonomous_enabled: "1",
  admin_agent_daily_report_enabled: "1",
  admin_agent_critical_alerts_enabled: "1",
  admin_agent_error_analysis_enabled: "1",
  admin_agent_daily_report_time: "08:00",
  admin_agent_notification_on_registration_created: "1",
  admin_agent_notification_on_registration_status_changed: "1",
  admin_agent_notification_scope: "all",
  admin_agent_notification_event_id: "",
  verify_token: "",
  event_name: "",
  event_timezone: DEFAULT_TIMEZONE,
  event_venue_name: "",
  event_room_detail: "",
  event_location: "",
  event_map_url: "",
  event_type: "single",
  event_recurring_schedule: "",
  event_schedule_json: "",
  event_date: "",
  event_end_date: "",
  event_description: "",
  event_travel: "",
  event_public_page_enabled: "0",
  event_catalog_visible: "0",
  event_public_show_seat_availability: "0",
  event_public_slug: "",
  event_public_poster_url: "",
  event_public_cover_url: "",
    event_public_event_logo_url: "",
    event_public_header_color: "",
    event_public_layout: "classic",

  event_public_theme_color: "#2563eb",
  event_public_summary: "",
    event_content_language: "",
    event_translations_json: "",
  event_public_registration_enabled: "1",
  direct_ticketing_public_enabled: "0",
  customer_ticketing_enabled: "0",
  customer_ticket_max_seats: "6",
  platform_fee_type: "percent",
  platform_fee_value: "0",
  platform_fee_payer: "customer",
  payment_fee_value: "0",
  tax_rate_percent: "0",
  seller_legal_name: "",
  billing_document_mode: "not_required",
  event_public_ticketing_mode: "inline",
  event_public_external_ticket_url: "",
  event_public_ticket_recovery_mode: "shared_contact",
  event_public_bot_enabled: "1",
  event_public_success_message: "Registration complete. Save your ticket image to your phone now.",
  event_public_cta_label: "Register Now",
  event_public_privacy_enabled: "1",
  event_public_privacy_label: "Privacy",
  event_public_privacy_text:
    "We use your information only for event registration, ticket delivery, and event-related communication. We do not sell personal data. Access is limited to authorized event staff, and we can delete your data on request.",
  event_public_contact_enabled: "0",
  event_public_contact_intro: "Need help from our team? Use one of these contact options.",
  event_public_contact_messenger_url: "",
  event_public_contact_line_url: "",
  event_public_contact_phone: "",
  event_public_contact_hours: "",
  event_public_brand_mode: "subtle",
  event_public_brand_label: DEFAULT_PUBLIC_BRAND_LABEL,
  event_public_brand_logo_url: "",
  event_public_brand_about_url: "",
  event_public_brand_privacy_url: "",
  event_public_brand_contact_url: "",
  event_public_organizer_profile_id: "",
  event_public_organizer_name: "",
  event_public_organizer_description: "",
  event_public_organizer_logo_url: "",
  event_public_organizer_website_url: "",
  event_public_organizer_facebook_url: "",
  event_public_organizer_line_url: "",
  event_public_organizer_contact_text: "",
  event_public_sponsors_json: "",
  event_public_sections_json: "",
  event_public_speakers_json: "",
  direct_ticket_artwork_url: "",
  direct_ticket_artwork_mode: "panel",
  direct_ticket_artwork_opacity: "0.18",
  direct_ticket_primary_color: "#321d48",
  direct_ticket_accent_color: "#d8b66a",
  direct_ticket_heading: "DIRECT SEAT TICKET",
  direct_ticket_note: "Please present this ticket at the entrance.",
  direct_ticket_classes_json: '[{"id":"vip","name":"VIP","price_amount":0,"payment_required":true},{"id":"complimentary","name":"Complimentary","price_amount":0,"payment_required":false}]',
  confirmation_email_enabled: "0",
  confirmation_email_subject: "Your registration for {{event_name}}",
  email_template_registration_confirmation_subject: "",
  email_template_registration_confirmation_html: "",
  email_template_registration_confirmation_text: "",
  email_template_ticket_delivery_subject: "",
  email_template_ticket_delivery_html: "",
  email_template_ticket_delivery_text: "",
  email_template_payment_confirmation_subject: "",
  email_template_payment_confirmation_html: "",
  email_template_payment_confirmation_text: "",
  email_template_event_update_subject: "",
  email_template_event_update_html: "",
  email_template_event_update_text: "",
  email_template_magic_link_login_subject: "",
  email_template_magic_link_login_html: "",
  email_template_magic_link_login_text: "",
  reg_unique_name: "1",
  reg_limit: "200",
  reg_start: "",
  reg_end: "",
};

export function getBlankEventScopedSettings() {
  return {
    context: "",
    llm_model: "",
    public_bot_sms_consent_enabled: "0",
    event_name: "",
    event_timezone: DEFAULT_TIMEZONE,
    event_venue_name: "",
    event_room_detail: "",
    event_location: "",
    event_map_url: "",
    event_type: "single",
  event_recurring_schedule: "",
  event_schedule_json: "",
  event_date: "",
    event_end_date: "",
    event_description: "",
    event_travel: "",
    event_public_page_enabled: "0",
    event_catalog_visible: "0",
    event_public_show_seat_availability: "0",
    event_public_slug: "",
    event_public_poster_url: "",
    event_public_cover_url: "",
    event_public_event_logo_url: "",
    event_public_header_color: "",
    event_public_layout: "classic",

    event_public_theme_color: "#2563eb",
    event_public_summary: "",
    event_content_language: "",
    event_translations_json: "",
    event_public_registration_enabled: "1",
    direct_ticketing_public_enabled: "0",
    customer_ticketing_enabled: "0",
    customer_ticket_max_seats: "6",
    platform_fee_type: "percent",
    platform_fee_value: "0",
    platform_fee_payer: "customer",
    payment_fee_value: "0",
    tax_rate_percent: "0",
    seller_legal_name: "",
    billing_document_mode: "not_required",
    event_public_ticketing_mode: "inline",
    event_public_external_ticket_url: "",
    event_public_ticket_recovery_mode: "shared_contact",
    event_public_bot_enabled: "1",
    event_public_success_message: "Registration complete. Save your ticket image to your phone now.",
    event_public_cta_label: "Register Now",
    event_public_privacy_enabled: "1",
    event_public_privacy_label: "Privacy",
    event_public_privacy_text:
      "We use your information only for event registration, ticket delivery, and event-related communication. We do not sell personal data. Access is limited to authorized event staff, and we can delete your data on request.",
    event_public_contact_enabled: "0",
    event_public_contact_intro: "Need help from our team? Use one of these contact options.",
    event_public_contact_messenger_url: "",
    event_public_contact_line_url: "",
    event_public_contact_phone: "",
    event_public_contact_hours: "",
    event_public_brand_mode: "subtle",
    event_public_brand_label: DEFAULT_PUBLIC_BRAND_LABEL,
    event_public_brand_logo_url: "",
    event_public_brand_about_url: "",
    event_public_brand_privacy_url: "",
    event_public_brand_contact_url: "",
    event_public_organizer_profile_id: "",
    event_public_organizer_name: "",
    event_public_organizer_description: "",
    event_public_organizer_logo_url: "",
    event_public_organizer_website_url: "",
    event_public_organizer_facebook_url: "",
    event_public_organizer_line_url: "",
    event_public_organizer_contact_text: "",
    event_public_sponsors_json: "",
    event_public_sections_json: "",
    event_public_speakers_json: "",
    direct_ticket_artwork_url: "",
    direct_ticket_artwork_mode: "panel",
    direct_ticket_artwork_opacity: "0.18",
    direct_ticket_primary_color: "#321d48",
    direct_ticket_accent_color: "#d8b66a",
    direct_ticket_heading: "DIRECT SEAT TICKET",
    direct_ticket_note: "Please present this ticket at the entrance.",
    direct_ticket_classes_json: '[{"id":"vip","name":"VIP","price_amount":0,"payment_required":true},{"id":"complimentary","name":"Complimentary","price_amount":0,"payment_required":false}]',
    confirmation_email_enabled: "0",
    confirmation_email_subject: "Your registration for {{event_name}}",
    email_template_registration_confirmation_subject: "",
    email_template_registration_confirmation_html: "",
    email_template_registration_confirmation_text: "",
    email_template_ticket_delivery_subject: "",
    email_template_ticket_delivery_html: "",
    email_template_ticket_delivery_text: "",
    email_template_payment_confirmation_subject: "",
    email_template_payment_confirmation_html: "",
    email_template_payment_confirmation_text: "",
    email_template_event_update_subject: "",
    email_template_event_update_html: "",
    email_template_event_update_text: "",
    email_template_magic_link_login_subject: "",
    email_template_magic_link_login_html: "",
    email_template_magic_link_login_text: "",
    reg_unique_name: "1",
    reg_limit: "200",
    reg_start: "",
    reg_end: "",
  } satisfies Pick<
    Settings,
    | "context"
    | "llm_model"
    | "public_bot_sms_consent_enabled"
    | "event_name"
    | "event_timezone"
    | "event_venue_name"
    | "event_room_detail"
    | "event_location"
    | "event_map_url"
    | "event_type"
    | "event_recurring_schedule"
    | "event_schedule_json"
    | "event_date"
    | "event_end_date"
    | "event_description"
    | "event_travel"
    | "event_public_page_enabled"
    | "event_catalog_visible"
    | "event_public_show_seat_availability"
    | "event_public_slug"
    | "event_public_poster_url"
    | "event_public_cover_url"
    | "event_public_event_logo_url"
    | "event_public_header_color"
    | "event_public_layout"

    | "event_public_theme_color"
    | "event_public_summary"
    | "event_public_registration_enabled"
    | "direct_ticketing_public_enabled"
    | "customer_ticketing_enabled"
    | "customer_ticket_max_seats"
    | "platform_fee_type"
    | "platform_fee_value"
    | "platform_fee_payer"
    | "payment_fee_value"
    | "tax_rate_percent"
    | "seller_legal_name"
    | "billing_document_mode"
    | "event_public_ticketing_mode"
    | "event_public_external_ticket_url"
    | "event_public_ticket_recovery_mode"
    | "event_public_bot_enabled"
    | "event_public_success_message"
    | "event_public_cta_label"
    | "event_public_privacy_enabled"
    | "event_public_privacy_label"
    | "event_public_privacy_text"
    | "event_public_contact_enabled"
    | "event_public_contact_intro"
    | "event_public_contact_messenger_url"
    | "event_public_contact_line_url"
    | "event_public_contact_phone"
    | "event_public_contact_hours"
    | "event_public_brand_mode"
    | "event_public_brand_label"
    | "event_public_brand_logo_url"
    | "event_public_brand_about_url"
    | "event_public_brand_privacy_url"
    | "event_public_brand_contact_url"
    | "event_public_organizer_profile_id"
    | "event_public_organizer_name"
    | "event_public_organizer_description"
    | "event_public_organizer_logo_url"
    | "event_public_organizer_website_url"
    | "event_public_organizer_facebook_url"
    | "event_public_organizer_line_url"
    | "event_public_organizer_contact_text"
    | "event_public_sponsors_json"
    | "event_content_language"
    | "event_translations_json"
    | "event_public_sections_json"
    | "event_public_speakers_json"
    | "direct_ticket_artwork_url"
    | "direct_ticket_artwork_mode"
    | "direct_ticket_artwork_opacity"
    | "direct_ticket_primary_color"
    | "direct_ticket_accent_color"
    | "direct_ticket_heading"
    | "direct_ticket_note"
    | "direct_ticket_classes_json"
    | "confirmation_email_enabled"
    | "confirmation_email_subject"
    | "email_template_registration_confirmation_subject"
    | "email_template_registration_confirmation_html"
    | "email_template_registration_confirmation_text"
    | "email_template_ticket_delivery_subject"
    | "email_template_ticket_delivery_html"
    | "email_template_ticket_delivery_text"
    | "email_template_payment_confirmation_subject"
    | "email_template_payment_confirmation_html"
    | "email_template_payment_confirmation_text"
    | "email_template_event_update_subject"
    | "email_template_event_update_html"
    | "email_template_event_update_text"
    | "email_template_magic_link_login_subject"
    | "email_template_magic_link_login_html"
    | "email_template_magic_link_login_text"
    | "reg_unique_name"
    | "reg_limit"
    | "reg_start"
    | "reg_end"
  >;
}

export const EVENT_SETUP_SETTINGS_KEYS = [
  "event_content_language",
  "event_public_summary",
  "event_public_organizer_profile_id",
  "event_name",
  "event_timezone",
  "event_venue_name",
  "event_room_detail",
  "event_location",
  "event_map_url",
  "event_type",
  "event_recurring_schedule",
  "event_schedule_json",
  "event_date",
  "event_end_date",
  "event_description",
  "event_travel",
  "reg_unique_name",
  "reg_limit",
  "reg_start",
  "reg_end",
] as const satisfies ReadonlyArray<keyof Settings>;

export const EMAIL_TEMPLATE_SETTINGS_KEYS = [
  "email_template_registration_confirmation_subject",
  "email_template_registration_confirmation_html",
  "email_template_registration_confirmation_text",
  "email_template_ticket_delivery_subject",
  "email_template_ticket_delivery_html",
  "email_template_ticket_delivery_text",
  "email_template_payment_confirmation_subject",
  "email_template_payment_confirmation_html",
  "email_template_payment_confirmation_text",
  "email_template_event_update_subject",
  "email_template_event_update_html",
  "email_template_event_update_text",
  "email_template_magic_link_login_subject",
  "email_template_magic_link_login_html",
  "email_template_magic_link_login_text",
] as const satisfies ReadonlyArray<keyof Settings>;

export const EVENT_MAIL_SETTINGS_KEYS = [
  "confirmation_email_enabled",
  "confirmation_email_subject",
  ...EMAIL_TEMPLATE_SETTINGS_KEYS,
] as const satisfies ReadonlyArray<keyof Settings>;

const ORGANIZER_PROFILE_SETTINGS_KEYS = [
  "event_public_organizer_name",
  "event_public_organizer_description",
  "event_public_organizer_logo_url",
  "event_public_organizer_website_url",
  "event_public_organizer_facebook_url",
  "event_public_organizer_line_url",
  "event_public_organizer_contact_text",
] as const satisfies ReadonlyArray<keyof Settings>;

const ORGANIZER_PROFILE_SETTINGS_KEY_SET = new Set<keyof Settings>(ORGANIZER_PROFILE_SETTINGS_KEYS);

export const EVENT_PUBLIC_SETTINGS_KEYS = [
  "event_public_page_enabled",
  "event_catalog_visible",
  "event_public_show_seat_availability",
  "event_public_slug",
  "event_public_poster_url",
  "event_public_cover_url",
  "event_public_event_logo_url",
  "event_public_header_color",
  "event_public_layout",

  "event_public_theme_color",
  "event_public_summary",
  "event_content_language",
  "event_public_registration_enabled",
  "direct_ticketing_public_enabled",
  "customer_ticketing_enabled",
  "customer_ticket_max_seats",
  "platform_fee_type",
  "platform_fee_value",
  "platform_fee_payer",
  "payment_fee_value",
  "tax_rate_percent",
  "seller_legal_name",
  "billing_document_mode",
  "event_public_ticketing_mode",
  "event_public_external_ticket_url",
  "event_public_ticket_recovery_mode",
  "event_public_bot_enabled",
  "event_public_success_message",
  "event_public_cta_label",
  "event_public_privacy_enabled",
  "event_public_privacy_label",
  "event_public_privacy_text",
  "event_public_contact_enabled",
  "event_public_contact_intro",
  "event_public_contact_messenger_url",
  "event_public_contact_line_url",
  "event_public_contact_phone",
  "event_public_contact_hours",
  "event_public_brand_mode",
  "event_public_brand_label",
  "event_public_brand_logo_url",
  "event_public_brand_about_url",
  "event_public_brand_privacy_url",
  "event_public_brand_contact_url",
  "event_public_organizer_profile_id",
  ...ORGANIZER_PROFILE_SETTINGS_KEYS,
  "event_public_sponsors_json",
  "event_public_sections_json",
  "event_public_speakers_json",
] as const satisfies ReadonlyArray<keyof Settings>;

export const EVENT_PUBLIC_EVENT_SETTING_KEYS = EVENT_PUBLIC_SETTINGS_KEYS.filter(
  (key) => !ORGANIZER_PROFILE_SETTINGS_KEY_SET.has(key),
) as Array<keyof Settings>;

export const EVENT_CONTEXT_SETTINGS_KEYS = ["context"] as const satisfies ReadonlyArray<keyof Settings>;

export const AI_SETTINGS_KEYS = [
  "global_system_prompt",
] as const satisfies ReadonlyArray<keyof Settings>;

export const AGENT_SETTINGS_KEYS = [
  "public_bot_sms_consent_enabled",
  "admin_agent_enabled",
  "admin_agent_system_prompt",
  "admin_agent_report_tone",
  "admin_agent_default_event_id",
  "admin_agent_policy_read_event",
  "admin_agent_policy_manage_event_setup",
  "admin_agent_policy_manage_event_status",
  "admin_agent_policy_manage_event_context",
  "admin_agent_policy_manage_outreach",
  "admin_agent_policy_read_registration",
  "admin_agent_policy_manage_registration",
  "admin_agent_policy_message_user",
  "admin_agent_policy_search_all_events",
  "admin_agent_telegram_enabled",
  "admin_agent_telegram_bot_token",
  "admin_agent_telegram_webhook_secret",
  "admin_agent_telegram_allowed_chat_ids",
  "admin_agent_notification_enabled",
  "admin_agent_autonomous_enabled",
  "admin_agent_daily_report_enabled",
  "admin_agent_critical_alerts_enabled",
  "admin_agent_error_analysis_enabled",
  "admin_agent_daily_report_time",
  "admin_agent_notification_on_registration_created",
  "admin_agent_notification_on_registration_status_changed",
  "admin_agent_notification_scope",
  "admin_agent_notification_event_id",
] as const satisfies ReadonlyArray<keyof Settings>;

export const WEBHOOK_SETTINGS_KEYS = ["verify_token"] as const satisfies ReadonlyArray<keyof Settings>;

export function buildSettingsFromResponse(previous: Settings, data: Partial<Settings> | Record<string, unknown>) {
  return {
    context: typeof data.context === "string" ? data.context : "",
    llm_model: typeof data.llm_model === "string" ? data.llm_model : "",
    public_bot_sms_consent_enabled: typeof data.public_bot_sms_consent_enabled === "string" ? data.public_bot_sms_consent_enabled : "0",
    global_system_prompt:
      typeof data.global_system_prompt === "string" ? data.global_system_prompt : previous.global_system_prompt,
    global_llm_model:
      typeof data.global_llm_model === "string" ? data.global_llm_model : previous.global_llm_model,
    admin_agent_enabled:
      typeof data.admin_agent_enabled === "string" && data.admin_agent_enabled.trim()
        ? data.admin_agent_enabled.trim()
        : previous.admin_agent_enabled,
    admin_agent_system_prompt:
      typeof data.admin_agent_system_prompt === "string"
        ? data.admin_agent_system_prompt
        : previous.admin_agent_system_prompt,
    admin_agent_report_tone: data.admin_agent_report_tone === "concise" ? "concise" : "friendly",
    admin_agent_model:
      typeof data.admin_agent_model === "string"
        ? data.admin_agent_model
        : previous.admin_agent_model,
    admin_agent_default_event_id:
      typeof data.admin_agent_default_event_id === "string" && data.admin_agent_default_event_id.trim()
        ? data.admin_agent_default_event_id.trim()
        : previous.admin_agent_default_event_id,
    admin_agent_policy_read_event:
      typeof data.admin_agent_policy_read_event === "string" && data.admin_agent_policy_read_event.trim()
        ? data.admin_agent_policy_read_event.trim()
        : previous.admin_agent_policy_read_event,
    admin_agent_policy_manage_event_setup:
      typeof data.admin_agent_policy_manage_event_setup === "string" && data.admin_agent_policy_manage_event_setup.trim()
        ? data.admin_agent_policy_manage_event_setup.trim()
        : previous.admin_agent_policy_manage_event_setup,
    admin_agent_policy_manage_event_status:
      typeof data.admin_agent_policy_manage_event_status === "string" && data.admin_agent_policy_manage_event_status.trim()
        ? data.admin_agent_policy_manage_event_status.trim()
        : previous.admin_agent_policy_manage_event_status,
    admin_agent_policy_manage_event_context:
      typeof data.admin_agent_policy_manage_event_context === "string" && data.admin_agent_policy_manage_event_context.trim()
        ? data.admin_agent_policy_manage_event_context.trim()
        : previous.admin_agent_policy_manage_event_context,
    admin_agent_policy_manage_outreach:
      typeof data.admin_agent_policy_manage_outreach === "string" && data.admin_agent_policy_manage_outreach.trim()
        ? data.admin_agent_policy_manage_outreach.trim()
        : previous.admin_agent_policy_manage_outreach,
    admin_agent_policy_read_registration:
      typeof data.admin_agent_policy_read_registration === "string" && data.admin_agent_policy_read_registration.trim()
        ? data.admin_agent_policy_read_registration.trim()
        : previous.admin_agent_policy_read_registration,
    admin_agent_policy_manage_registration:
      typeof data.admin_agent_policy_manage_registration === "string" && data.admin_agent_policy_manage_registration.trim()
        ? data.admin_agent_policy_manage_registration.trim()
        : previous.admin_agent_policy_manage_registration,
    admin_agent_policy_message_user:
      typeof data.admin_agent_policy_message_user === "string" && data.admin_agent_policy_message_user.trim()
        ? data.admin_agent_policy_message_user.trim()
        : previous.admin_agent_policy_message_user,
    admin_agent_policy_search_all_events:
      typeof data.admin_agent_policy_search_all_events === "string" && data.admin_agent_policy_search_all_events.trim()
        ? data.admin_agent_policy_search_all_events.trim()
        : previous.admin_agent_policy_search_all_events,
    admin_agent_telegram_enabled:
      typeof data.admin_agent_telegram_enabled === "string" && data.admin_agent_telegram_enabled.trim()
        ? data.admin_agent_telegram_enabled.trim()
        : previous.admin_agent_telegram_enabled,
    admin_agent_telegram_bot_token:
      typeof data.admin_agent_telegram_bot_token === "string"
        ? data.admin_agent_telegram_bot_token
        : previous.admin_agent_telegram_bot_token,
    admin_agent_telegram_webhook_secret:
      typeof data.admin_agent_telegram_webhook_secret === "string"
        ? data.admin_agent_telegram_webhook_secret
        : previous.admin_agent_telegram_webhook_secret,
    admin_agent_telegram_allowed_chat_ids:
      typeof data.admin_agent_telegram_allowed_chat_ids === "string"
        ? data.admin_agent_telegram_allowed_chat_ids
        : previous.admin_agent_telegram_allowed_chat_ids,
    admin_agent_autonomous_enabled: typeof data.admin_agent_autonomous_enabled === "string" ? data.admin_agent_autonomous_enabled : previous.admin_agent_autonomous_enabled,
    admin_agent_daily_report_enabled: typeof data.admin_agent_daily_report_enabled === "string" ? data.admin_agent_daily_report_enabled : previous.admin_agent_daily_report_enabled,
    admin_agent_critical_alerts_enabled: typeof data.admin_agent_critical_alerts_enabled === "string" ? data.admin_agent_critical_alerts_enabled : previous.admin_agent_critical_alerts_enabled,
    admin_agent_error_analysis_enabled: typeof data.admin_agent_error_analysis_enabled === "string" ? data.admin_agent_error_analysis_enabled : previous.admin_agent_error_analysis_enabled,
    admin_agent_daily_report_time: typeof data.admin_agent_daily_report_time === "string" ? data.admin_agent_daily_report_time : previous.admin_agent_daily_report_time,
    admin_agent_notification_enabled:
      typeof data.admin_agent_notification_enabled === "string" && data.admin_agent_notification_enabled.trim()
        ? data.admin_agent_notification_enabled.trim()
        : previous.admin_agent_notification_enabled,
    admin_agent_notification_on_registration_created:
      typeof data.admin_agent_notification_on_registration_created === "string" && data.admin_agent_notification_on_registration_created.trim()
        ? data.admin_agent_notification_on_registration_created.trim()
        : previous.admin_agent_notification_on_registration_created,
    admin_agent_notification_on_registration_status_changed:
      typeof data.admin_agent_notification_on_registration_status_changed === "string" && data.admin_agent_notification_on_registration_status_changed.trim()
        ? data.admin_agent_notification_on_registration_status_changed.trim()
        : previous.admin_agent_notification_on_registration_status_changed,
    admin_agent_notification_scope:
      typeof data.admin_agent_notification_scope === "string" && data.admin_agent_notification_scope.trim()
        ? (data.admin_agent_notification_scope.trim() === "event" ? "event" : "all")
        : previous.admin_agent_notification_scope,
    admin_agent_notification_event_id:
      typeof data.admin_agent_notification_event_id === "string"
        ? data.admin_agent_notification_event_id.trim()
        : previous.admin_agent_notification_event_id,
    verify_token: typeof data.verify_token === "string" ? data.verify_token : previous.verify_token,
    event_name: typeof data.event_name === "string" ? data.event_name : "",
    event_timezone: normalizeTimeZoneForUi(
      typeof data.event_timezone === "string" ? data.event_timezone : DEFAULT_TIMEZONE,
    ),
    event_venue_name: typeof data.event_venue_name === "string" ? data.event_venue_name : "",
    event_room_detail: typeof data.event_room_detail === "string" ? data.event_room_detail : "",
    event_location: typeof data.event_location === "string" ? data.event_location : "",
    event_map_url: typeof data.event_map_url === "string" ? data.event_map_url : "",
    event_type: data.event_type === "campaign" || data.event_type === "recurring" ? data.event_type : "single",
    event_schedule_json: typeof data.event_schedule_json === "string" ? data.event_schedule_json : "",
    event_recurring_schedule: typeof data.event_recurring_schedule === "string" ? data.event_recurring_schedule : "",
    event_date: normalizeDateTimeLocalValue(typeof data.event_date === "string" ? data.event_date : ""),
    event_end_date: normalizeDateTimeLocalValue(typeof data.event_end_date === "string" ? data.event_end_date : ""),
    event_description: typeof data.event_description === "string" ? data.event_description : "",
    event_travel: typeof data.event_travel === "string" ? data.event_travel : "",
    event_public_page_enabled:
      typeof data.event_public_page_enabled === "string" && data.event_public_page_enabled.trim()
        ? data.event_public_page_enabled.trim()
        : INITIAL_SETTINGS.event_public_page_enabled,
    event_catalog_visible:
      typeof data.event_catalog_visible === "string" && data.event_catalog_visible.trim()
        ? data.event_catalog_visible.trim()
        : INITIAL_SETTINGS.event_catalog_visible,
    event_public_show_seat_availability:
      typeof data.event_public_show_seat_availability === "string" && data.event_public_show_seat_availability.trim()
        ? data.event_public_show_seat_availability.trim()
        : INITIAL_SETTINGS.event_public_show_seat_availability,
    event_public_slug:
      typeof data.event_public_slug === "string"
        ? sanitizeEnglishSlugInput(data.event_public_slug)
        : INITIAL_SETTINGS.event_public_slug,
    event_public_poster_url:
      typeof data.event_public_poster_url === "string"
        ? data.event_public_poster_url
        : INITIAL_SETTINGS.event_public_poster_url,
    event_public_event_logo_url: typeof data.event_public_event_logo_url === "string" ? data.event_public_event_logo_url : "",
    event_public_header_color: typeof data.event_public_header_color === "string" ? data.event_public_header_color : "",
    event_public_layout: typeof data.event_public_layout === "string" ? data.event_public_layout : "classic",
    event_public_cover_url:
      typeof data.event_public_cover_url === "string"
        ? data.event_public_cover_url
        : INITIAL_SETTINGS.event_public_cover_url,
    event_public_theme_color: resolvePublicThemeColor(data.event_public_theme_color),
    event_content_language: typeof data.event_content_language === "string" ? data.event_content_language : "",
    event_translations_json: typeof data.event_translations_json === "string" ? data.event_translations_json : "",
    event_public_summary:
      typeof data.event_public_summary === "string"
        ? truncatePublicSummary(data.event_public_summary)
        : INITIAL_SETTINGS.event_public_summary,
    event_public_registration_enabled:
      typeof data.event_public_registration_enabled === "string" && data.event_public_registration_enabled.trim()
        ? data.event_public_registration_enabled.trim()
        : INITIAL_SETTINGS.event_public_registration_enabled,
    direct_ticketing_public_enabled:
      typeof data.direct_ticketing_public_enabled === "string" && data.direct_ticketing_public_enabled.trim()
        ? data.direct_ticketing_public_enabled.trim()
        : INITIAL_SETTINGS.direct_ticketing_public_enabled,
    customer_ticketing_enabled:
      typeof data.customer_ticketing_enabled === "string" && data.customer_ticketing_enabled.trim()
        ? data.customer_ticketing_enabled.trim()
        : INITIAL_SETTINGS.customer_ticketing_enabled,
    customer_ticket_max_seats:
      typeof data.customer_ticket_max_seats === "string" && data.customer_ticket_max_seats.trim()
        ? data.customer_ticket_max_seats.trim()
        : INITIAL_SETTINGS.customer_ticket_max_seats,
    platform_fee_type:
      typeof data.platform_fee_type === "string" && data.platform_fee_type.trim()
        ? data.platform_fee_type.trim()
        : INITIAL_SETTINGS.platform_fee_type,
    platform_fee_value:
      typeof data.platform_fee_value === "string" && data.platform_fee_value.trim()
        ? data.platform_fee_value.trim()
        : INITIAL_SETTINGS.platform_fee_value,
    platform_fee_payer:
      typeof data.platform_fee_payer === "string" && data.platform_fee_payer.trim()
        ? data.platform_fee_payer.trim()
        : INITIAL_SETTINGS.platform_fee_payer,
    payment_fee_value:
      typeof data.payment_fee_value === "string" && data.payment_fee_value.trim()
        ? data.payment_fee_value.trim()
        : INITIAL_SETTINGS.payment_fee_value,
    tax_rate_percent:
      typeof data.tax_rate_percent === "string" && data.tax_rate_percent.trim()
        ? data.tax_rate_percent.trim()
        : INITIAL_SETTINGS.tax_rate_percent,
    seller_legal_name:
      typeof data.seller_legal_name === "string" ? data.seller_legal_name : INITIAL_SETTINGS.seller_legal_name,
    billing_document_mode:
      typeof data.billing_document_mode === "string" && data.billing_document_mode.trim()
        ? data.billing_document_mode.trim()
        : INITIAL_SETTINGS.billing_document_mode,
    event_public_ticketing_mode:
      data.event_public_ticketing_mode === "customer"
        ? "customer"
        : data.event_public_ticketing_mode === "external" ? "external" : "inline",
    event_public_external_ticket_url:
      typeof data.event_public_external_ticket_url === "string"
        ? data.event_public_external_ticket_url.trim()
        : INITIAL_SETTINGS.event_public_external_ticket_url,
    event_public_ticket_recovery_mode:
      typeof data.event_public_ticket_recovery_mode === "string" && data.event_public_ticket_recovery_mode.trim()
        ? data.event_public_ticket_recovery_mode.trim()
        : INITIAL_SETTINGS.event_public_ticket_recovery_mode,
    event_public_bot_enabled:
      typeof data.event_public_bot_enabled === "string" && data.event_public_bot_enabled.trim()
        ? data.event_public_bot_enabled.trim()
        : INITIAL_SETTINGS.event_public_bot_enabled,
    event_public_success_message:
      typeof data.event_public_success_message === "string" && data.event_public_success_message.trim()
        ? data.event_public_success_message
        : INITIAL_SETTINGS.event_public_success_message,
    event_public_cta_label:
      typeof data.event_public_cta_label === "string" && data.event_public_cta_label.trim()
        ? data.event_public_cta_label
        : INITIAL_SETTINGS.event_public_cta_label,
    event_public_privacy_enabled:
      typeof data.event_public_privacy_enabled === "string" && data.event_public_privacy_enabled.trim()
        ? data.event_public_privacy_enabled.trim()
        : INITIAL_SETTINGS.event_public_privacy_enabled,
    event_public_privacy_label:
      typeof data.event_public_privacy_label === "string" && data.event_public_privacy_label.trim()
        ? data.event_public_privacy_label
        : INITIAL_SETTINGS.event_public_privacy_label,
    event_public_privacy_text:
      typeof data.event_public_privacy_text === "string" && data.event_public_privacy_text.trim()
        ? data.event_public_privacy_text
        : INITIAL_SETTINGS.event_public_privacy_text,
    event_public_contact_enabled:
      typeof data.event_public_contact_enabled === "string" && data.event_public_contact_enabled.trim()
        ? data.event_public_contact_enabled.trim()
        : INITIAL_SETTINGS.event_public_contact_enabled,
    event_public_contact_intro:
      typeof data.event_public_contact_intro === "string"
        ? data.event_public_contact_intro
        : INITIAL_SETTINGS.event_public_contact_intro,
    event_public_contact_messenger_url:
      typeof data.event_public_contact_messenger_url === "string"
        ? data.event_public_contact_messenger_url
        : INITIAL_SETTINGS.event_public_contact_messenger_url,
    event_public_contact_line_url:
      typeof data.event_public_contact_line_url === "string"
        ? data.event_public_contact_line_url
        : INITIAL_SETTINGS.event_public_contact_line_url,
    event_public_contact_phone:
      typeof data.event_public_contact_phone === "string"
        ? data.event_public_contact_phone
        : INITIAL_SETTINGS.event_public_contact_phone,
    event_public_contact_hours:
      typeof data.event_public_contact_hours === "string"
        ? data.event_public_contact_hours
        : INITIAL_SETTINGS.event_public_contact_hours,
    event_public_brand_mode:
      typeof data.event_public_brand_mode === "string"
        ? resolvePublicBrandMode(data.event_public_brand_mode)
        : INITIAL_SETTINGS.event_public_brand_mode,
    event_public_brand_label: resolvePublicBrandLabel(data.event_public_brand_label),
    event_public_brand_logo_url:
      typeof data.event_public_brand_logo_url === "string"
        ? data.event_public_brand_logo_url
        : INITIAL_SETTINGS.event_public_brand_logo_url,
    event_public_brand_about_url:
      typeof data.event_public_brand_about_url === "string"
        ? data.event_public_brand_about_url
        : INITIAL_SETTINGS.event_public_brand_about_url,
    event_public_brand_privacy_url:
      typeof data.event_public_brand_privacy_url === "string"
        ? data.event_public_brand_privacy_url
        : INITIAL_SETTINGS.event_public_brand_privacy_url,
    event_public_brand_contact_url:
      typeof data.event_public_brand_contact_url === "string"
        ? data.event_public_brand_contact_url
        : INITIAL_SETTINGS.event_public_brand_contact_url,
    event_public_organizer_profile_id:
      typeof data.event_public_organizer_profile_id === "string"
        ? data.event_public_organizer_profile_id
        : INITIAL_SETTINGS.event_public_organizer_profile_id,
    event_public_organizer_name:
      typeof data.event_public_organizer_name === "string"
        ? data.event_public_organizer_name
        : INITIAL_SETTINGS.event_public_organizer_name,
    event_public_organizer_description:
      typeof data.event_public_organizer_description === "string"
        ? data.event_public_organizer_description
        : INITIAL_SETTINGS.event_public_organizer_description,
    event_public_organizer_logo_url:
      typeof data.event_public_organizer_logo_url === "string"
        ? data.event_public_organizer_logo_url
        : INITIAL_SETTINGS.event_public_organizer_logo_url,
    event_public_organizer_website_url:
      typeof data.event_public_organizer_website_url === "string"
        ? data.event_public_organizer_website_url
        : INITIAL_SETTINGS.event_public_organizer_website_url,
    event_public_organizer_facebook_url:
      typeof data.event_public_organizer_facebook_url === "string"
        ? data.event_public_organizer_facebook_url
        : INITIAL_SETTINGS.event_public_organizer_facebook_url,
    event_public_organizer_line_url:
      typeof data.event_public_organizer_line_url === "string"
        ? data.event_public_organizer_line_url
        : INITIAL_SETTINGS.event_public_organizer_line_url,
    event_public_organizer_contact_text:
      typeof data.event_public_organizer_contact_text === "string"
        ? data.event_public_organizer_contact_text
        : INITIAL_SETTINGS.event_public_organizer_contact_text,
    event_public_sponsors_json:
      typeof data.event_public_sponsors_json === "string"
        ? serializePublicSponsorEntries(parsePublicSponsorEntries(data.event_public_sponsors_json))
        : INITIAL_SETTINGS.event_public_sponsors_json,
    event_public_sections_json:
      typeof data.event_public_sections_json === "string"
        ? serializePublicEventSections(parsePublicEventSections(data.event_public_sections_json))
        : INITIAL_SETTINGS.event_public_sections_json,
    event_public_speakers_json:
      typeof data.event_public_speakers_json === "string"
        ? serializePublicSpeakerEntries(parsePublicSpeakerEntries(data.event_public_speakers_json))
        : INITIAL_SETTINGS.event_public_speakers_json,
    direct_ticket_artwork_url:
      typeof data.direct_ticket_artwork_url === "string" ? data.direct_ticket_artwork_url : INITIAL_SETTINGS.direct_ticket_artwork_url,
    direct_ticket_artwork_mode:
      data.direct_ticket_artwork_mode === "background" ? "background" : INITIAL_SETTINGS.direct_ticket_artwork_mode,
    direct_ticket_artwork_opacity:
      typeof data.direct_ticket_artwork_opacity === "string" ? data.direct_ticket_artwork_opacity : INITIAL_SETTINGS.direct_ticket_artwork_opacity,
    direct_ticket_primary_color:
      typeof data.direct_ticket_primary_color === "string" ? data.direct_ticket_primary_color : INITIAL_SETTINGS.direct_ticket_primary_color,
    direct_ticket_accent_color:
      typeof data.direct_ticket_accent_color === "string" ? data.direct_ticket_accent_color : INITIAL_SETTINGS.direct_ticket_accent_color,
    direct_ticket_heading:
      typeof data.direct_ticket_heading === "string" ? data.direct_ticket_heading : INITIAL_SETTINGS.direct_ticket_heading,
    direct_ticket_note:
      typeof data.direct_ticket_note === "string" ? data.direct_ticket_note : INITIAL_SETTINGS.direct_ticket_note,
    direct_ticket_classes_json:
      typeof data.direct_ticket_classes_json === "string" ? data.direct_ticket_classes_json : INITIAL_SETTINGS.direct_ticket_classes_json,
    confirmation_email_enabled:
      typeof data.confirmation_email_enabled === "string" && data.confirmation_email_enabled.trim()
        ? data.confirmation_email_enabled.trim()
        : INITIAL_SETTINGS.confirmation_email_enabled,
    confirmation_email_subject:
      typeof data.confirmation_email_subject === "string" && data.confirmation_email_subject.trim()
        ? data.confirmation_email_subject
        : INITIAL_SETTINGS.confirmation_email_subject,
    email_template_registration_confirmation_subject:
      typeof data.email_template_registration_confirmation_subject === "string"
        ? data.email_template_registration_confirmation_subject
        : (typeof data.confirmation_email_subject === "string" ? data.confirmation_email_subject : INITIAL_SETTINGS.email_template_registration_confirmation_subject),
    email_template_registration_confirmation_html:
      typeof data.email_template_registration_confirmation_html === "string"
        ? data.email_template_registration_confirmation_html
        : INITIAL_SETTINGS.email_template_registration_confirmation_html,
    email_template_registration_confirmation_text:
      typeof data.email_template_registration_confirmation_text === "string"
        ? data.email_template_registration_confirmation_text
        : INITIAL_SETTINGS.email_template_registration_confirmation_text,
    email_template_ticket_delivery_subject:
      typeof data.email_template_ticket_delivery_subject === "string"
        ? data.email_template_ticket_delivery_subject
        : INITIAL_SETTINGS.email_template_ticket_delivery_subject,
    email_template_ticket_delivery_html:
      typeof data.email_template_ticket_delivery_html === "string"
        ? data.email_template_ticket_delivery_html
        : INITIAL_SETTINGS.email_template_ticket_delivery_html,
    email_template_ticket_delivery_text:
      typeof data.email_template_ticket_delivery_text === "string"
        ? data.email_template_ticket_delivery_text
        : INITIAL_SETTINGS.email_template_ticket_delivery_text,
    email_template_payment_confirmation_subject:
      typeof data.email_template_payment_confirmation_subject === "string"
        ? data.email_template_payment_confirmation_subject
        : INITIAL_SETTINGS.email_template_payment_confirmation_subject,
    email_template_payment_confirmation_html:
      typeof data.email_template_payment_confirmation_html === "string"
        ? data.email_template_payment_confirmation_html
        : INITIAL_SETTINGS.email_template_payment_confirmation_html,
    email_template_payment_confirmation_text:
      typeof data.email_template_payment_confirmation_text === "string"
        ? data.email_template_payment_confirmation_text
        : INITIAL_SETTINGS.email_template_payment_confirmation_text,
    email_template_event_update_subject:
      typeof data.email_template_event_update_subject === "string"
        ? data.email_template_event_update_subject
        : INITIAL_SETTINGS.email_template_event_update_subject,
    email_template_event_update_html:
      typeof data.email_template_event_update_html === "string"
        ? data.email_template_event_update_html
        : INITIAL_SETTINGS.email_template_event_update_html,
    email_template_event_update_text:
      typeof data.email_template_event_update_text === "string"
        ? data.email_template_event_update_text
        : INITIAL_SETTINGS.email_template_event_update_text,
    email_template_magic_link_login_subject:
      typeof data.email_template_magic_link_login_subject === "string"
        ? data.email_template_magic_link_login_subject
        : INITIAL_SETTINGS.email_template_magic_link_login_subject,
    email_template_magic_link_login_html:
      typeof data.email_template_magic_link_login_html === "string"
        ? data.email_template_magic_link_login_html
        : INITIAL_SETTINGS.email_template_magic_link_login_html,
    email_template_magic_link_login_text:
      typeof data.email_template_magic_link_login_text === "string"
        ? data.email_template_magic_link_login_text
        : INITIAL_SETTINGS.email_template_magic_link_login_text,
    reg_unique_name:
      typeof data.reg_unique_name === "string" && data.reg_unique_name.trim()
        ? data.reg_unique_name.trim()
        : INITIAL_SETTINGS.reg_unique_name,
    reg_limit:
      typeof data.reg_limit === "string" && data.reg_limit.trim() ? data.reg_limit.trim() : INITIAL_SETTINGS.reg_limit,
    reg_start: normalizeDateTimeLocalValue(typeof data.reg_start === "string" ? data.reg_start : ""),
    reg_end: normalizeDateTimeLocalValue(typeof data.reg_end === "string" ? data.reg_end : ""),
  } satisfies Settings;
}

export function applyOrganizerProfileToSettings(current: Settings, profile: OrganizerProfileRecord | null) {
  if (!profile) return current;
  return {
    ...current,
    event_public_organizer_name: profile.display_name || profile.organization_name || "",
    event_public_organizer_description: profile.description,
    event_public_organizer_logo_url: profile.logo_url,
    event_public_organizer_website_url: profile.website_url,
    event_public_organizer_facebook_url: profile.facebook_url,
    event_public_organizer_line_url: profile.line_url,
    event_public_organizer_contact_text: profile.contact_text,
  };
}
