import type { EmailTemplateKind } from "./lib/emailTemplateCatalog";
import type { PublicBrandMode, PublicSponsorEntry } from "./lib/publicEventPageBranding";
import type { PublicEventSectionConfig, PublicSpeakerEntry } from "./lib/publicEventPageLayout";
import type { UserRole } from "./lib/staffRoles";
export type { UserRole } from "./lib/staffRoles";

export interface ImageAttachment {
  id?: string;
  kind: "image";
  url: string;
  absolute_url?: string | null;
  mime_type?: string | null;
  name?: string | null;
  size_bytes?: number | null;
}

export interface Message {
  id?: number;
  sender_id: string;
  event_id?: string | null;
  page_id?: string | null;
  platform?: ChannelPlatform | null;
  channel_display_name?: string | null;
  sender_name?: string | null;
  sender_phone?: string | null;
  sender_email?: string | null;
  registration_id?: string | null;
  text: string;
  attachments?: ImageAttachment[];
  timestamp: string;
  type: "incoming" | "outgoing";
}

export type ManualEventStatus = "pending" | "active" | "inactive" | "cancelled" | "archived";
export type EventStatus = ManualEventStatus | "closed";
export type ChannelPlatform = "facebook" | "line_oa" | "instagram" | "whatsapp" | "telegram" | "web_chat";
export type EmbeddingStatus = "pending" | "ready" | "failed" | "skipped";
export type OrganizerVerificationStatus = "draft" | "pending_review" | "verified" | "rejected" | "needs_update";

export interface AuthUser {
  staff_email?: string | null;
  has_customer_account?: boolean;
  pending_invite_email?: string | null;
  id: string;
  username: string;
  display_name: string;
  role: UserRole;
  event_scope?: "all" | "selected";
  assigned_event_ids?: string[];
  organization_id: string;
  organization_name: string;
  is_active: boolean;
  created_at: string;
  last_login_at: string | null;
  system_version: string;
  system_revision: string;
}

export interface OrganizerProfileRecord {
  id?: string;
  organizer_profile_id?: string;
  organization_id: string;
  owner_organization_id?: string;
  name?: string;
  slug?: string;
  finance?: Record<string, unknown> | null;
  organization_name: string;
  organization_slug: string;
  legal_name: string;
  display_name: string;
  description: string;
  logo_url: string;
  website_url: string;
  facebook_url: string;
  line_url: string;
  contact_text: string;
  verification_status: OrganizerVerificationStatus;
  verification_notes: string;
  public_profile_source: "organization_profile" | "event_settings_fallback" | "organization_name_fallback" | "empty";
  applies_to_all_events: boolean;
}

export interface CheckinSessionRecord {
  id: string;
  event_id: string;
  created_by_user_id: string | null;
  label: string;
  created_at: string;
  expires_at: string;
  last_used_at: string | null;
  exchanged_at?: string | null;
  revoked_at: string | null;
  is_active: boolean;
}

export interface CheckinAccessSession {
  id: string;
  label: string;
  event_id: string;
  event_name: string;
  event_location: string;
  event_timezone: string;
  event_date: string;
  event_end_date?: string;
  event_status: EventStatus;
  expires_at: string;
  last_used_at: string | null;
}

export interface EventRecord {
  id: string;
  name: string;
  slug: string;
  organizer_id: string;
  organizer_name?: string;
  poster_url?: string;
  status: ManualEventStatus;
  effective_status: EventStatus;
  event_type?: "single" | "recurring" | "campaign";
  event_date?: string;
  event_end_date?: string;
  event_timezone?: string;
  registration_availability?: "open" | "not_started" | "closed" | "invalid" | "full";
  registration_limit?: number | null;
  active_registration_count?: number;
  cancelled_registration_count?: number;
  remaining_seats?: number | null;
  is_capacity_full?: boolean;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface FacebookPageRecord {
  id: string;
  page_id: string;
  page_name: string;
  event_id?: string | null;
  is_active: boolean;
  has_page_access_token?: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChannelAccountRecord {
  id: string;
  platform: ChannelPlatform;
  external_id: string;
  display_name: string;
  organizer_id?: string | null;
  event_id?: string | null;
  event_ids?: string[];
  is_active: boolean;
  has_access_token?: boolean;
  platform_label?: string;
  platform_description?: string;
  live_messaging_ready?: boolean;
  connection_status?: "ready" | "partial" | "incomplete";
  missing_requirements?: string[];
  config?: Record<string, string>;
  config_summary?: Array<{ key: string; label: string; value: string }>;
  secret_config_fields_present?: string[];
  created_at: string;
  updated_at: string;
}

export interface ChannelPlatformFieldDefinition {
  key: string;
  label: string;
  placeholder?: string;
  help?: string;
  required?: boolean;
  secret?: boolean;
}

export interface ChannelPlatformDefinition {
  id: ChannelPlatform;
  label: string;
  description: string;
  external_id_label: string;
  external_id_placeholder: string;
  access_token_label: string;
  access_token_required: boolean;
  access_token_help?: string;
  config_fields: ChannelPlatformFieldDefinition[];
  live_messaging_ready: boolean;
  notes: string[];
}

export interface EventDocumentRecord {
  id: string;
  event_id: string;
  title: string;
  source_type: "note" | "document" | "url";
  source_url?: string | null;
  content: string;
  is_active: boolean;
  chunk_count?: number;
  content_hash?: string | null;
  embedding_status?: EmbeddingStatus;
  embedding_model?: string | null;
  last_embedded_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventDocumentChunkRecord {
  id: string;
  document_id: string;
  event_id: string;
  chunk_index: number;
  content: string;
  content_hash?: string | null;
  char_count?: number;
  token_estimate?: number;
  embedding_status?: EmbeddingStatus;
  embedding_model?: string | null;
  embedded_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface RetrievalDebugMatch {
  rank: number;
  score: number;
  lexical_score?: number;
  vector_score?: number | null;
  strategy?: "lexical" | "vector" | "hybrid";
  document_id: string;
  document_title: string;
  source_type: "note" | "document" | "url";
  source_url?: string | null;
  chunk_index: number;
  chunk_content: string;
}

export interface RetrievalDebugResponse {
  event_id: string;
  query: string;
  layers: {
    global_system_prompt_present: boolean;
    global_system_prompt_chars: number;
    event_context_present: boolean;
    event_context_chars: number;
    retrieval_mode?: "none" | "lexical" | "hybrid";
    query_embedding_model?: string | null;
    active_document_count: number;
    active_chunk_count: number;
    vector_ready_chunk_count?: number;
  };
  matches: RetrievalDebugMatch[];
  composed_knowledge_context: string;
}

export interface EmbeddingPreviewChunk {
  id: string;
  chunk_index: number;
  content: string;
  content_hash?: string | null;
  char_count?: number;
  token_estimate?: number;
  embedding_status?: EmbeddingStatus;
  embedding_model?: string | null;
}

export interface EmbeddingPreviewResponse {
  event_id: string;
  embedding_model: string;
  document: EventDocumentRecord;
  chunks: EmbeddingPreviewChunk[];
  payload: {
    event_id: string;
    document_id: string;
    document_title: string;
    source_type: string;
    source_url?: string | null;
    document_content_hash?: string | null;
    embedding_model: string;
    items: Array<{
      chunk_id: string;
      chunk_index: number;
      text: string;
      metadata: {
        event_id: string;
        document_id: string;
        document_title: string;
        source_type: string;
        source_url?: string | null;
        content_hash?: string | null;
        char_count: number;
        token_estimate: number;
        embedding_status: EmbeddingStatus;
      };
    }>;
  };
}

export interface Settings {
  context: string;
  llm_model: string;
  public_bot_sms_consent_enabled: string;
  global_system_prompt: string;
  global_llm_model: string;
  admin_agent_enabled: string;
  admin_agent_system_prompt: string;
  admin_agent_model: string;
  admin_agent_report_tone: string;
  admin_agent_default_event_id: string;
  admin_agent_policy_read_event: string;
  admin_agent_policy_manage_event_setup: string;
  admin_agent_policy_manage_event_status: string;
  admin_agent_policy_manage_event_context: string;
  admin_agent_policy_manage_outreach: string;
  admin_agent_policy_read_registration: string;
  admin_agent_policy_manage_registration: string;
  admin_agent_policy_message_user: string;
  admin_agent_policy_search_all_events: string;
  admin_agent_telegram_enabled: string;
  admin_agent_telegram_bot_token: string;
  admin_agent_telegram_webhook_secret: string;
  admin_agent_telegram_allowed_chat_ids: string;
  admin_agent_notification_enabled: string;
  admin_agent_autonomous_enabled: string;
  admin_agent_daily_report_enabled: string;
  admin_agent_critical_alerts_enabled: string;
  admin_agent_error_analysis_enabled: string;
  admin_agent_daily_report_time: string;
  admin_agent_notification_on_registration_created: string;
  admin_agent_notification_on_registration_status_changed: string;
  admin_agent_notification_scope: string;
  admin_agent_notification_event_id: string;
  verify_token: string;
  event_name: string;
  event_timezone: string;
  event_venue_name: string;
  event_room_detail: string;
  event_location: string;
  event_map_url: string;
  event_type: "single" | "recurring" | "campaign";
  event_recurring_schedule: string;
  event_schedule_json: string;
  event_date: string;
  event_end_date: string;
  event_description: string;
  event_travel: string;
  event_public_page_enabled: string;
  event_catalog_visible: string;
  event_public_show_seat_availability: string;
  event_public_slug: string;
  event_public_poster_url: string;
  event_public_cover_url: string;
  event_public_event_logo_url: string;
  event_public_header_color: string;
  event_public_layout: string;

  event_public_theme_color: string;
  event_public_summary: string;
  event_content_language: string;
  event_translations_json: string;
  event_public_registration_enabled: string;
  direct_ticketing_public_enabled: string;
  customer_ticketing_enabled: string;
  customer_ticket_max_seats: string;
  platform_fee_type: string;
  platform_fee_value: string;
  platform_fee_payer: string;
  payment_fee_value: string;
  tax_rate_percent: string;
  seller_legal_name: string;
  billing_document_mode: string;
  event_public_ticketing_mode: string;
  event_public_external_ticket_url: string;
  event_public_ticket_recovery_mode: string;
  event_public_bot_enabled: string;
  event_public_success_message: string;
  event_public_cta_label: string;
  event_public_privacy_enabled: string;
  event_public_privacy_label: string;
  event_public_privacy_text: string;
  event_public_contact_enabled: string;
  event_public_contact_intro: string;
  event_public_contact_messenger_url: string;
  event_public_contact_line_url: string;
  event_public_contact_phone: string;
  event_public_contact_hours: string;
  event_public_brand_mode: string;
  event_public_brand_label: string;
  event_public_brand_logo_url: string;
  event_public_brand_about_url: string;
  event_public_brand_privacy_url: string;
  event_public_brand_contact_url: string;
  event_public_organizer_profile_id: string;
  event_public_organizer_name: string;
  event_public_organizer_description: string;
  event_public_organizer_logo_url: string;
  event_public_organizer_website_url: string;
  event_public_organizer_facebook_url: string;
  event_public_organizer_line_url: string;
  event_public_organizer_contact_text: string;
  event_public_sponsors_json: string;
  event_public_sections_json: string;
  event_public_speakers_json: string;
  direct_ticket_artwork_url: string;
  direct_ticket_artwork_mode: string;
  direct_ticket_artwork_opacity: string;
  direct_ticket_primary_color: string;
  direct_ticket_accent_color: string;
  direct_ticket_heading: string;
  direct_ticket_note: string;
  direct_ticket_classes_json: string;
  confirmation_email_enabled: string;
  confirmation_email_subject: string;
  email_template_registration_confirmation_subject: string;
  email_template_registration_confirmation_html: string;
  email_template_registration_confirmation_text: string;
  email_template_ticket_delivery_subject: string;
  email_template_ticket_delivery_html: string;
  email_template_ticket_delivery_text: string;
  email_template_payment_confirmation_subject: string;
  email_template_payment_confirmation_html: string;
  email_template_payment_confirmation_text: string;
  email_template_event_update_subject: string;
  email_template_event_update_html: string;
  email_template_event_update_text: string;
  email_template_magic_link_login_subject: string;
  email_template_magic_link_login_html: string;
  email_template_magic_link_login_text: string;
  reg_unique_name: string;
  reg_limit: string;
  reg_start: string;
  reg_end: string;
}

export interface AdminEmailTestResult {
  eventId: string;
  kind: EmailTemplateKind;
  to: string;
  subject: string;
  provider: string;
  success: boolean;
  attemptedAt: string;
  error: string | null;
}

export interface AdminEmailStatusResponse {
  provider: string;
  configured: boolean;
  hasApiKey: boolean;
  hasFrom: boolean;
  hasReplyTo: boolean;
  hasAppUrl: boolean;
  missingFields: string[];
  fromAddress: string;
  replyToAddress: string;
  appUrl: string;
  readiness: "ready" | "missing_config" | "invalid_config";
  errorMessage: string | null;
  lastTestResult: AdminEmailTestResult | null;
}

export interface AdminEmailTestResponse {
  success: boolean;
  kind: EmailTemplateKind;
  provider: string;
  to: string;
  subject: string;
  sentAt: string;
  error: string | null;
}

export interface LlmUsageTotals {
  request_count: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  estimated_cost_usd: number;
  unknown_cost_count: number;
  last_used_at: string | null;
}

export interface LlmUsageModelSummary extends LlmUsageTotals {
  provider: string;
  model: string;
}

export interface LlmUsageSummary {
  overall: LlmUsageTotals;
  selected_event: LlmUsageTotals;
  overall_models: LlmUsageModelSummary[];
  selected_event_models: LlmUsageModelSummary[];
}

export interface PublicEventPageResponse {
  event: {
    id: string;
    name: string;
    slug: string;
    status: EventStatus;
    summary: string;
    description: string;
    poster_url: string;
    cta_label: string;
    success_message: string;
    date: string;
    end_date: string;
    date_label: string;
    schedule_notices?: string[];
    content_language?: string;
    content_languages?: string[];
    timezone: string;
    registration_enabled: boolean;
    ticketing_mode: "inline" | "external" | "customer" | "paid_registration";
    paid_registration_enabled?: boolean;
    external_ticket_url: string;
    customer_checkout_enabled: boolean;
    ticket_sales: {
      enabled: boolean;
      starting_price: number | null;
      performance_count: number;
      available_seat_count: number;
      performances: Array<{ title: string; starts_at: string; ends_at: string | null }>;
    };
    ticket_recovery_mode: "shared_contact" | "verified_contact";
    show_seat_availability: boolean;
    registration_availability: "open" | "not_started" | "closed" | "invalid" | "full";
    registration_limit: number | null;
    active_registration_count: number;
    remaining_seats: number | null;
    is_capacity_full: boolean;
    confirmation_email_enabled: boolean;
  };
  location: {
    venue_name: string;
    room_detail: string;
    address: string;
    title: string;
    address_line: string;
    compact: string;
    travel_info: string;
    map_url: string;
  };
  privacy: {
    enabled: boolean;
    label: string;
    text: string;
  };
  contact: {
    enabled: boolean;
    intro: string;
    messenger_url: string;
    line_url: string;
    phone: string;
    hours: string;
  };
  brand: {
    mode: PublicBrandMode;
    label: string;
    logo_url: string;
    about_url: string;
    privacy_url: string;
    contact_url: string;
  };
  appearance: {
    theme_color: string;
    cover_url: string;
    event_logo_url?: string;
    header_color?: string;
    layout?: "classic"|"centered"|"compact";
  };
  organizer: {
    name: string;
    description: string;
    logo_url: string;
    website_url: string;
    facebook_url: string;
    line_url: string;
    contact_text: string;
  };
  sponsors: {
    entries: PublicSponsorEntry[];
  };
  sections: PublicEventSectionConfig[];
  countdown: {
    target_iso: string;
    date_label: string;
    timezone: string;
    state: "unscheduled" | "upcoming" | "ongoing" | "past";
  };
  speakers: {
    entries: PublicSpeakerEntry[];
  };
  support: {
    bot_enabled: boolean;
  };
}

export interface PublicEventCatalogEntry {
  slug: string;
  name: string;
  summary: string;
  poster_url: string;
  date: string;
  end_date: string;
  date_label: string;
  timezone: string;
  location: {
    venue_name: string;
    address_line: string;
    compact: string;
  };
  organizer: {
    name: string;
    logo_url: string;
  };
  availability: {
    state: "open" | "not_started" | "closed" | "full" | "invalid" | "tickets_available" | "tickets_unavailable" | "external" | "information";
    label: string;
    registration_enabled: boolean;
    external_ticket_url: string;
    direct_ticketing_enabled: boolean;
    customer_checkout_enabled?: boolean;
  };
  starting_price: number | null;
  performance_summary: {
    count: number;
    upcoming: Array<{ title: string; starts_at: string; ends_at: string | null }>;
  };
}

export interface PublicEventCatalogResponse {
  events: PublicEventCatalogEntry[];
}

export interface PublicEventRecoveredRegistrationResponse {
  status: "success" | "duplicate" | "recovered";
  message: string;
  success_message: string;
  recovery_mode: "shared_contact" | "verified_contact";
  email_backup_enabled: boolean;
  map_url: string;
  registration: {
    id: string;
  };
  ticket: {
    png_url: string;
    svg_url: string;
  };
  event: {
    name: string;
    date_label: string;
    location: string;
  };
}

export interface PublicEventNameVerificationRequiredResponse {
  status: "name_verification_required";
  message: string;
  recovery_mode: "shared_contact";
  requires_name_verification: true;
  candidate_count: number;
}

export interface PublicEventVerificationRequiredResponse {
  status: "verification_required";
  message: string;
  recovery_mode: "verified_contact";
  verification_channel: "otp_or_reference";
}

export interface PublicEventTicketRecoveryEmailSentResponse {
  status: "recovery_email_sent";
  message: string;
  recovery_mode: "verified_contact";
  verification_channel: "email";
}

export type PublicEventRegistrationResponse =
  | PublicEventRecoveredRegistrationResponse
  | PublicEventNameVerificationRequiredResponse
  | PublicEventVerificationRequiredResponse
  | PublicEventTicketRecoveryEmailSentResponse;

export interface PublicEventChatResponse {
  status: "ok";
  reply_text: string;
  map_url: string | null;
  latest_message_id: number | null;
  tickets: Array<{
    registration_id: string;
    summary_text: string;
    png_url: string | null;
    svg_url: string | null;
  }>;
}

export interface PublicEventChatHistoryResponse {
  sender_id: string;
  latest_message_id: number | null;
  items: Message[];
}

export type PublicInboxConversationStatus = "open" | "waiting-admin" | "waiting-user" | "resolved";

export interface PublicInboxConversationSummary {
  sender_id: string;
  event_id: string;
  public_slug: string;
  participant_label: string;
  sender_name: string | null;
  sender_phone: string | null;
  sender_email: string | null;
  registration_id: string | null;
  status: PublicInboxConversationStatus;
  needs_attention: boolean;
  attention_reason: string | null;
  last_message_text: string;
  last_message_type: "incoming" | "outgoing";
  last_message_at: string;
  last_incoming_at: string | null;
  last_outgoing_at: string | null;
  message_count: number;
}

export interface PublicInboxConversationDetailResponse {
  conversation: PublicInboxConversationSummary;
  messages: Message[];
}

export interface PublicInboxReplyResponse {
  status: "ok";
  sender_id: string;
  conversation_status: PublicInboxConversationStatus;
  message: Message;
}
