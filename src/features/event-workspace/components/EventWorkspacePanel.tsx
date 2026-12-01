import { useAdminCopy } from "../../../lib/adminWorkspaceCopy";
import type { EventFilter } from "../../../lib/eventFilters";
import { CalendarRange, ChevronDown, PanelRightClose, Plus, RefreshCw, Search, X } from "lucide-react";
import { useState, useEffect } from "react";

import { ActionButton, SelectionMarker, StatusBadge, StatusLine, type BadgeTone } from "../../../components/shared/AppUi";
import type { EventRecord, EventStatus, OrganizerProfileRecord } from "../../../types";

type EventWorkspaceSort = "event_start_desc" | "name_asc" | "modified_desc";
type EventWorkspaceFilter = Exclude<EventFilter, "assigned">;

type EventWorkspaceCounts = {
  all: number;
  active: number;
  pending: number;
  inactive: number;
  closed: number;
  cancelled: number;
  archived: number;
};

type EventWorkspaceFilterOption = {
  id: EventWorkspaceFilter;
  label: string;
  count: number;
};

type HistoryEventGroup = {
  key: string;
  label: string;
  events: EventRecord[];
};

type EventWorkspacePanelProps = {
  onCollapse: () => void;
  onBulkArchive?: (ids:string[])=>Promise<void>;
  eventCreateOpen: boolean;
  onToggleEventCreate: () => void;
  onRefresh: () => unknown;
  eventLoading: boolean;
  organizerProfiles: OrganizerProfileRecord[];
  newEventOrganizerId: string;
  onNewEventOrganizerIdChange: (value: string) => void;
  newEventName: string;
  newEventType: "single" | "recurring" | "campaign";
  onNewEventTypeChange: (value: "single" | "recurring" | "campaign") => void;
  newEventMode: "free" | "paid";
  newEventPaymentMode: "promptpay" | "external_manual";
  onNewEventPaymentModeChange: (value: "promptpay" | "external_manual") => void;
  onNewEventModeChange: (value: "free" | "paid") => void;
  newEventWebPage: boolean;
  onNewEventWebPageChange: (value: boolean) => void;
  newEventOpenNow: boolean;
  onNewEventOpenNowChange: (value: boolean) => void;
  newEventPrice: string;
  onNewEventPriceChange: (value: string) => void;
  newEventCapacity: string;
  onNewEventCapacityChange: (value: string) => void;
  onNewEventNameChange: (value: string) => void;
  onCreateEvent: () => unknown;
  eventListQuery: string;
  onEventListQueryChange: (value: string) => void;
  eventWorkspaceSort: EventWorkspaceSort;
  onEventWorkspaceSortChange: (value: EventWorkspaceSort) => void;
  eventWorkspaceFilterOptions: EventWorkspaceFilterOption[];
  eventWorkspaceFilter: EventWorkspaceFilter;
  onEventWorkspaceFilterChange: (value: EventWorkspaceFilter) => void;
  filteredEventWorkspaceEvents: EventRecord[];
  eventWorkspaceCounts: EventWorkspaceCounts;
  deferredEventListQuery: string;
  filteredWorkingEvents: EventRecord[];
  filteredInactiveEvents: EventRecord[];
  filteredArchivedEvents: EventRecord[];
  recentHistoricalEvents: EventRecord[];
  historyEventGroups: HistoryEventGroup[];
  liveWorkspaceHeading: string;
  inactiveWorkspaceHeading: string;
  archivedWorkspaceHeading: string;
  historyWorkspaceHeading: string;
  selectedEventId: string;
  isSearchFocused: (id: string) => boolean;
  onSelectEvent: (eventId: string) => unknown;
  eventHistoryOpenKeys: string[];
  onToggleEventHistoryGroup: (key: string) => void;
  getSearchTargetDomId: (id: string) => string;
  formatEventWorkspaceDateLabel: (value: string | null | undefined) => string;
  getEventStatusTone: (status: EventRecord["effective_status"]) => BadgeTone;
  getEventStatusLabel: (status: EventRecord["effective_status"]) => string;
  getRegistrationAvailabilityLabel: (status: EventRecord["registration_availability"]) => string;
};

function EventWorkspaceRow({
  event,
  selected,
  searchFocused,
  compact = false,
  onSelect,
  getSearchTargetDomId,
  formatEventWorkspaceDateLabel,
  getEventStatusTone,
  getEventStatusLabel,
  getRegistrationAvailabilityLabel,
}: {
  event: EventRecord;
  selected: boolean;
  searchFocused: boolean;
  compact?: boolean;
  onSelect: () => unknown;
  getSearchTargetDomId: (id: string) => string;
  formatEventWorkspaceDateLabel: (value: string | null | undefined) => string;
  getEventStatusTone: (status: EventRecord["effective_status"]) => BadgeTone;
  getEventStatusLabel: (status: EventRecord["effective_status"]) => string;
  getRegistrationAvailabilityLabel: (status: EventRecord["registration_availability"]) => string;
}) {
  const ui = useAdminCopy();
  const lastUpdatedLabel = formatEventWorkspaceDateLabel(event.updated_at || event.created_at);
  const showAvailabilityBadge =
    event.registration_availability
    && event.registration_availability !== "open"
    && event.effective_status !== "closed"
    && event.effective_status !== "cancelled"
    && event.effective_status !== "archived";

  return (
    <button
      id={getSearchTargetDomId(event.id)}
      onClick={() => void onSelect()}
      className={compact ? "w-full overflow-hidden rounded-xl text-left" : "w-full overflow-hidden rounded-2xl text-left"}
    >
      <div
        className={`${selected ? "event-workspace-row-selected border-blue-200 bg-blue-50 shadow-sm" : "event-workspace-row border-slate-200 bg-slate-50 hover:bg-slate-100"} ${
          searchFocused ? "ring-2 ring-blue-200 ring-offset-2" : ""
        } ${compact ? "rounded-xl border px-2 py-2" : "rounded-2xl border px-3 py-3 sm:px-4"} transition-colors`.trim()}
      >
        <div className={compact ? "grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-2" :
          "grid min-h-[5.75rem] grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-3"}>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            {event.poster_url ? (
              <img
                src={event.poster_url}
                alt={`${event.name} poster`}
                className={compact ? "h-11 w-full object-cover" : "h-[5.75rem] w-full object-cover sm:h-24"}
                loading="lazy"
              />
            ) : (
              <div className={compact ? "flex h-11 w-full items-center justify-center bg-slate-100 text-slate-400" :
                "flex h-[5.75rem] w-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-slate-100 via-white to-slate-200 text-slate-400 sm:h-24"}>
                <CalendarRange className="h-4 w-4" />
                {!compact && <span className="text-[9px] font-semibold uppercase tracking-[0.16em]">{ui("No Poster")}</span>}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            {!compact && <div className="mb-1 flex min-w-0 flex-wrap items-center gap-2">
              <StatusBadge tone={getEventStatusTone(event.effective_status)}>
                {getEventStatusLabel(event.effective_status)}
              </StatusBadge>
              {selected && <SelectionMarker label={ui("Selected")} />}
            </div>}
            <p className={compact ? "line-clamp-1 text-sm font-semibold leading-snug text-slate-900" :
              "line-clamp-2 text-sm font-semibold leading-snug text-slate-900"}>{event.name}{event.event_type === "campaign" ? ui("· Campaign") : event.event_type === "recurring" ? ui("· Recurring") : ""}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
              <span className="min-w-0 max-w-full">
                <span className="block truncate font-mono" title={event.slug}>{event.slug}</span>
              </span>
              {!compact && <span className="inline-flex items-center gap-2">
                <span className="text-slate-300">•</span>
                <span>{ui("Updated")} {lastUpdatedLabel}</span>
              </span>}
            </div>
            {!compact && <StatusLine
              className="mt-1"
              items={[
                showAvailabilityBadge ? <>{ui("Registration")} {getRegistrationAvailabilityLabel(event.registration_availability)}</> : null,
                event.is_default ? ui("Default workspace") : null,
              ]}
            />}
          </div>
        </div>
      </div>
    </button>
  );
}

export function EventWorkspacePanel({
  onCollapse,
  onBulkArchive,
  eventCreateOpen,
  onToggleEventCreate,
  onRefresh,
  eventLoading,
  organizerProfiles,
  newEventOrganizerId,
  onNewEventOrganizerIdChange,
  newEventName,
  newEventType,
  onNewEventTypeChange,
  newEventMode,
  onNewEventModeChange,
  newEventPaymentMode,
  onNewEventPaymentModeChange,
  newEventWebPage,
  onNewEventWebPageChange,
  newEventOpenNow,
  onNewEventOpenNowChange,
  newEventPrice,
  onNewEventPriceChange,
  newEventCapacity,
  onNewEventCapacityChange,
  onNewEventNameChange,
  onCreateEvent,
  eventListQuery,
  onEventListQueryChange,
  eventWorkspaceSort,
  onEventWorkspaceSortChange,
  eventWorkspaceFilterOptions,
  eventWorkspaceFilter,
  onEventWorkspaceFilterChange,
  filteredEventWorkspaceEvents,
  eventWorkspaceCounts,
  deferredEventListQuery,
  filteredWorkingEvents,
  filteredInactiveEvents,
  filteredArchivedEvents,
  recentHistoricalEvents,
  historyEventGroups,
  liveWorkspaceHeading,
  inactiveWorkspaceHeading,
  archivedWorkspaceHeading,
  historyWorkspaceHeading,
  selectedEventId,
  isSearchFocused,
  onSelectEvent,
  eventHistoryOpenKeys,
  onToggleEventHistoryGroup,
  getSearchTargetDomId,
  formatEventWorkspaceDateLabel,
  getEventStatusTone,
  getEventStatusLabel,
  getRegistrationAvailabilityLabel,
}: EventWorkspacePanelProps) {
  const ui = useAdminCopy();
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [bulkOpen,setBulkOpen]=useState(false);
  const [bulkIds,setBulkIds]=useState<string[]>([]);
  const [page,setPage]=useState(0);
  useEffect(()=>setPage(0),[eventWorkspaceFilter,deferredEventListQuery,eventWorkspaceSort]);
  const pageSize=20;
  const pageCount=Math.max(1,Math.ceil(filteredEventWorkspaceEvents.length/pageSize));
  const currentPage=Math.min(page,pageCount-1);
  const visibleIds=new Set(filteredEventWorkspaceEvents.slice(currentPage*pageSize,(currentPage+1)*pageSize).map(e=>e.id));
  const eligible=filteredEventWorkspaceEvents.filter(e=>!e.is_default&&["closed","cancelled"].includes(e.effective_status));

  const showArchivedEvents = archivedOpen || Boolean(deferredEventListQuery) || eventWorkspaceFilter === "archived";
  const singleEventMode = filteredEventWorkspaceEvents.length === 1 && !eventListQuery.trim() &&
    !eventCreateOpen && eventWorkspaceFilter === "all";
  const singleEvent = singleEventMode ? filteredEventWorkspaceEvents[0] : null;

  return (
    <div
      className={singleEventMode
        ? "workspace-section workspace-section-cyan flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
        : "workspace-section workspace-section-cyan flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4 xl:max-h-[calc(100dvh-10rem)] xl:overflow-hidden"}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <CalendarRange className="w-5 h-5 text-blue-600" />
            {ui("Event Workspace")}
          </h3>
          {!singleEventMode && <p className="text-sm text-slate-500">{ui("Create, switch, and manage the lifecycle of event workspaces.")}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ActionButton
            onClick={onToggleEventCreate}
            tone="blue"
            active={eventCreateOpen}
            className="text-sm shadow-[0_10px_24px_rgba(37,99,235,0.12)]"
          >
            <Plus className="h-4 w-4" />
            {eventCreateOpen ? ui("Close") : ui("New Event")}
          </ActionButton>
          <button
            onClick={() => void onRefresh()}
            disabled={eventLoading}
            className="p-2 hover:bg-slate-100 rounded-xl transition-colors disabled:opacity-50"
            title={ui("Refresh events")}
          >
            <RefreshCw className={`w-4 h-4 text-slate-500 ${eventLoading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={onCollapse}
            className="hidden h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-white/70 hover:text-slate-800 xl:inline-flex"
            title={ui("Hide Event Workspace")}
            aria-label={ui("Hide Event Workspace")}
          >
            <PanelRightClose className="h-4 w-4" />
          </button>
        </div>
      </div>

      {eventCreateOpen && (
        <div className="workspace-control-band rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={newEventName}
              onChange={(event) => onNewEventNameChange(event.target.value)}
              className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              placeholder={ui("New event name")}
            />
            <label className="text-xs text-slate-500">{ui("Organizer")}
              <select aria-label={ui("New event organizer")} value={newEventOrganizerId} onChange={(event) => onNewEventOrganizerIdChange(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                <option value="">{ui("Default organizer")}</option>
                {organizerProfiles.map((profile) => <option key={profile.organizer_profile_id || profile.id} value={profile.organizer_profile_id || profile.id}>{profile.name || profile.display_name || profile.organization_name}</option>)}
              </select>
            </label>
            <ActionButton
              onClick={() => void onCreateEvent()}
              disabled={!newEventName.trim() || eventLoading}
              tone="blue"
              active
              className="w-full text-sm sm:w-auto"
            >
              {ui("Create Event")}
            </ActionButton>
          </div>
          <div className="mt-3 grid gap-3 border-t border-slate-200 pt-3 text-sm sm:grid-cols-2">
            <label className="font-medium">{ui("Event type")}
              <select value={newEventType} onChange={(e) => onNewEventTypeChange(e.target.value as typeof newEventType)} className="mt-1 block w-full rounded-xl border border-slate-200 bg-white p-2">
                <option value="single">{ui("Single Event")}</option>
                <option value="recurring">{ui("Recurring Event")}</option>
                <option value="campaign">{ui("Ongoing Campaign — advertising / enquiries")}</option>
              </select>
            </label>
            {newEventType === "campaign" ? <p className="rounded-xl bg-blue-50 p-3 text-xs text-blue-900">{ui("No end date required. Agent answers only from this campaign; registration tools are disabled.")}</p> : <label className="font-medium">{ui("Registration type")}
              <select value={newEventMode} onChange={(e) => onNewEventModeChange(e.target.value as "free" | "paid")}
                className="mt-1 block w-full rounded-xl border border-slate-200 bg-white p-2">
                <option value="free">{ui("Free registration")}</option>
                <option value="paid">{ui("Paid registration / Seminar")}</option>
              </select>
            </label>}
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
              <input type="checkbox" checked={newEventWebPage} onChange={(e) => onNewEventWebPageChange(e.target.checked)} />
              {ui("Event web page + AI web chat (no Facebook required)")}
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
              <input type="checkbox" checked={newEventOpenNow} onChange={(e) => onNewEventOpenNowChange(e.target.checked)} />
              {newEventType === "campaign" ? ui("Activate campaign now") : ui("Activate event and open registration now")}
            </label>
            <p className="rounded-xl bg-blue-50 p-3 text-xs text-blue-900">
              {ui("New live events with a public page appear in All Events. Change visibility in Event Settings before activating an internal event.")}
            </p>
            {newEventType !== "campaign" && newEventMode === "paid" && <>
              <fieldset className="sm:col-span-2 rounded-xl border-2 border-blue-200 p-3">
                <legend className="px-2 font-bold">{ui("Payment method")}</legend>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-white p-2">
                  <input type="radio" checked={newEventPaymentMode === "external_manual"}
                    onChange={() => onNewEventPaymentModeChange("external_manual")} />
                  <span><strong>{ui("External payment — Admin confirms later")}</strong>
                    <span className="block text-xs">{ui("Recommended for internal seminars. No Organizer PromptPay account required.")}</span></span>
                </label>
                <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-lg bg-white p-2">
                  <input type="radio" checked={newEventPaymentMode === "promptpay"}
                    onChange={() => onNewEventPaymentModeChange("promptpay")} />
                  {ui("PromptPay — online slip submission")}
                </label>
              </fieldset>
              <label>{ui("Price per attendee (THB)")}
                <input className="mt-1 block w-full rounded-xl border border-slate-200 bg-white p-2"
                  type="number" min="1" step="0.01" value={newEventPrice}
                  onChange={(e) => onNewEventPriceChange(e.target.value)} placeholder="e.g. 2500" />
              </label>
              <label>{ui("Capacity")}
                <input className="mt-1 block w-full rounded-xl border border-slate-200 bg-white p-2"
                  type="number" min="1" value={newEventCapacity}
                  onChange={(e) => onNewEventCapacityChange(e.target.value)} />
              </label>
              <p className="sm:col-span-2 text-xs text-amber-800">
                {newEventPaymentMode === "external_manual"
                  ? ui("External payment does not require a receiver. Registration opens automatically when the server customer registration service is ready; otherwise use the Registration activation checklist.")
                  : ui("PromptPay events start as an unpublished payment draft. Configure the organizer receiver before publishing.")}
              </p>
            </>}
          </div>
        </div>
      )}

      {!singleEventMode && <div className="space-y-3 xl:flex-shrink-0">
        <div className="grid grid-cols-2 gap-2">
          <div className="relative col-span-2 min-w-0">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={eventListQuery}
              onChange={(event) => onEventListQueryChange(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-10 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              placeholder={ui("Search events by name, slug, or status")}
            />
            {eventListQuery && (
              <button
                onClick={() => onEventListQueryChange("")}
                className="absolute right-3 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-600"
                aria-label={ui("Clear event search")}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div>
            <select
              value={eventWorkspaceFilter}
              onChange={(event) => onEventWorkspaceFilterChange(event.target.value as EventWorkspaceFilter)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              aria-label={ui("Filter events by status")}
            >
              {eventWorkspaceFilterOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label} ({option.count})
                </option>
              ))}
            </select>
          </div>
          <div>
            <select
              value={eventWorkspaceSort}
              onChange={(event) => onEventWorkspaceSortChange(event.target.value as EventWorkspaceSort)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              aria-label={ui("Sort events")}
            >
              <option value="event_start_desc">{ui("Event Start")}</option>
              <option value="name_asc">{ui("Alphabetical")}</option>
              <option value="modified_desc">{ui("Modified Time")}</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <span>{filteredEventWorkspaceEvents.length} {ui("matching events")}</span>
          <span className="text-slate-300">•</span>
          <span>{eventWorkspaceCounts.active + eventWorkspaceCounts.pending} {ui("active queue")}</span>
          <span className="text-slate-300">•</span>
          <span>{eventWorkspaceCounts.inactive} {ui("inactive")}</span>
          <span className="text-slate-300">•</span>
          <span>{eventWorkspaceCounts.archived} {ui("archived")}</span>
          <span className="text-slate-300">•</span>
          <span>{eventWorkspaceCounts.closed + eventWorkspaceCounts.cancelled} {ui("in history")}</span>
        </div>
      </div>}
      {onBulkArchive && <div className="space-y-2"><button type="button" className="rounded-lg border px-3 py-1 text-xs" onClick={()=>{setBulkOpen(v=>!v);setBulkIds([]);}}>{ui("Bulk archive")}</button>
        {bulkOpen&&<div className="rounded-lg border p-2 space-y-2"><p className="text-xs">{ui("Select completed or cancelled events only. Data and assignments are preserved.")}</p><div className="max-h-44 overflow-y-auto">{eligible.map(e=><label key={e.id} className="flex gap-2 p-1 text-xs"><input type="checkbox" checked={bulkIds.includes(e.id)} onChange={()=>setBulkIds(ids=>ids.includes(e.id)?ids.filter(id=>id!==e.id):[...ids,e.id])}/>{e.name}</label>)}</div>{!eligible.length&&<p className="text-xs">{ui("Choose Past to find eligible events.")}</p>}<button type="button" className="rounded-lg border px-3 py-1 text-xs" disabled={!bulkIds.length||bulkIds.length>100||eventLoading} onClick={async()=>{if(window.confirm("Archive "+bulkIds.length+" events?")){await onBulkArchive(bulkIds);setBulkIds([]);}}}>{ui("Archive selected (")}{bulkIds.length})</button></div>}</div>}
      {pageCount>1&&<div className="flex justify-between text-xs"><button type="button" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>{ui("Previous")}</button><span>{ui("Page")} {currentPage+1} / {pageCount}</span><button type="button" disabled={currentPage===pageCount-1} onClick={()=>setPage(currentPage+1)}>{ui("Next")}</button></div>}
      {singleEvent && <div className="min-h-0">
        <EventWorkspaceRow event={singleEvent} compact selected={selectedEventId === singleEvent.id}
          searchFocused={isSearchFocused(singleEvent.id)}
          onSelect={() => onSelectEvent(singleEvent.id)} getSearchTargetDomId={getSearchTargetDomId}
          formatEventWorkspaceDateLabel={formatEventWorkspaceDateLabel}
          getEventStatusTone={getEventStatusTone} getEventStatusLabel={getEventStatusLabel}
          getRegistrationAvailabilityLabel={getRegistrationAvailabilityLabel} />
      </div>}
      {!singleEventMode && <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1 xl:overscroll-contain">
        {filteredEventWorkspaceEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-400">
            {deferredEventListQuery
              ? ui("No events match this search.")
              : eventWorkspaceFilter === "all"
              ? ui("No event workspaces yet.")
              : ui("No events for this lifecycle yet.")}
          </div>
        ) : (
          <>
            {filteredWorkingEvents.some(e=>visibleIds.has(e.id)) && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-700">{liveWorkspaceHeading}</p>
                  <span className="text-xs font-medium text-slate-500">{filteredWorkingEvents.length} {ui("events")}</span>
                </div>
                <div className="space-y-2">
                  {filteredWorkingEvents.filter(e=>visibleIds.has(e.id)).map((event) => (
                    <EventWorkspaceRow
                      key={event.id}
                      event={event}
                      selected={selectedEventId === event.id}
                      searchFocused={isSearchFocused(event.id)}
                      onSelect={() => onSelectEvent(event.id)}
                      getSearchTargetDomId={getSearchTargetDomId}
                      formatEventWorkspaceDateLabel={formatEventWorkspaceDateLabel}
                      getEventStatusTone={getEventStatusTone}
                      getEventStatusLabel={getEventStatusLabel}
                      getRegistrationAvailabilityLabel={getRegistrationAvailabilityLabel}
                    />
                  ))}
                </div>
              </div>
            )}

            {filteredInactiveEvents.some(e=>visibleIds.has(e.id)) && (
              <div className="space-y-2 border-t border-slate-100 pt-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-700">{inactiveWorkspaceHeading}</p>
                  <span className="text-xs font-medium text-slate-500">{filteredInactiveEvents.length} {ui("events")}</span>
                </div>
                <div className="space-y-2">
                  {filteredInactiveEvents.filter(e=>visibleIds.has(e.id)).map((event) => (
                    <EventWorkspaceRow
                      key={event.id}
                      event={event}
                      selected={selectedEventId === event.id}
                      searchFocused={isSearchFocused(event.id)}
                      onSelect={() => onSelectEvent(event.id)}
                      getSearchTargetDomId={getSearchTargetDomId}
                      formatEventWorkspaceDateLabel={formatEventWorkspaceDateLabel}
                      getEventStatusTone={getEventStatusTone}
                      getEventStatusLabel={getEventStatusLabel}
                      getRegistrationAvailabilityLabel={getRegistrationAvailabilityLabel}
                    />
                  ))}
                </div>
              </div>
            )}

            {filteredArchivedEvents.some(e=>visibleIds.has(e.id)) && (
              <div className="space-y-2 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => setArchivedOpen((current) => !current)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-1 py-1 text-left"
                  aria-expanded={showArchivedEvents}
                >
                  <p className="text-sm font-semibold text-slate-700">{archivedWorkspaceHeading}</p>
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
                    {filteredArchivedEvents.length} {ui("events")}
                    <ChevronDown className={`h-4 w-4 transition-transform ${showArchivedEvents ? "rotate-180" : ""}`} />
                  </span>
                </button>
                {showArchivedEvents && (
                  <div className="space-y-2">
                    {filteredArchivedEvents.filter(e=>visibleIds.has(e.id)).map((event) => (
                      <EventWorkspaceRow
                        key={event.id}
                        event={event}
                        selected={selectedEventId === event.id}
                        searchFocused={isSearchFocused(event.id)}
                        onSelect={() => onSelectEvent(event.id)}
                        getSearchTargetDomId={getSearchTargetDomId}
                        formatEventWorkspaceDateLabel={formatEventWorkspaceDateLabel}
                        getEventStatusTone={getEventStatusTone}
                        getEventStatusLabel={getEventStatusLabel}
                        getRegistrationAvailabilityLabel={getRegistrationAvailabilityLabel}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {recentHistoricalEvents.some(e=>visibleIds.has(e.id)) && (
              <div className="space-y-2 border-t border-slate-100 pt-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-700">{historyWorkspaceHeading}</p>
                  <span className="text-xs font-medium text-slate-500">{recentHistoricalEvents.length} {ui("events")}</span>
                </div>
                <div className="space-y-2">
                  {recentHistoricalEvents.filter(e=>visibleIds.has(e.id)).map((event) => (
                    <EventWorkspaceRow
                      key={event.id}
                      event={event}
                      selected={selectedEventId === event.id}
                      searchFocused={isSearchFocused(event.id)}
                      onSelect={() => onSelectEvent(event.id)}
                      getSearchTargetDomId={getSearchTargetDomId}
                      formatEventWorkspaceDateLabel={formatEventWorkspaceDateLabel}
                      getEventStatusTone={getEventStatusTone}
                      getEventStatusLabel={getEventStatusLabel}
                      getRegistrationAvailabilityLabel={getRegistrationAvailabilityLabel}
                    />
                  ))}
                </div>
              </div>
            )}

            {historyEventGroups.length > 0 && (
              <div className="space-y-2 border-t border-slate-100 pt-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-700">{ui("History by Month")}</p>
                  <span className="text-xs font-medium text-slate-500">{historyEventGroups.length} {ui("groups")}</span>
                </div>
                <div className="space-y-2">
                  {historyEventGroups.filter(group=>group.events.some(e=>visibleIds.has(e.id))).map((group) => {
                    const open = Boolean(deferredEventListQuery) || eventHistoryOpenKeys.includes(group.key);
                    return (
                      <div key={group.key} className="rounded-2xl border border-slate-200 bg-slate-50">
                        <button
                          type="button"
                          onClick={() => onToggleEventHistoryGroup(group.key)}
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-700">{group.label}</p>
                            <p className="text-xs text-slate-500">{group.events.length} {ui("events")}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-slate-500">{group.events.length} {ui("events")}</span>
                            {!deferredEventListQuery && (
                              <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
                            )}
                          </div>
                        </button>
                        {open && (
                          <div className="space-y-2 border-t border-slate-200 p-2">
                            {group.events.filter(e=>visibleIds.has(e.id)).map((event) => (
                              <EventWorkspaceRow
                                key={event.id}
                                event={event}
                                selected={selectedEventId === event.id}
                                searchFocused={isSearchFocused(event.id)}
                                onSelect={() => onSelectEvent(event.id)}
                                getSearchTargetDomId={getSearchTargetDomId}
                                formatEventWorkspaceDateLabel={formatEventWorkspaceDateLabel}
                                getEventStatusTone={getEventStatusTone}
                                getEventStatusLabel={getEventStatusLabel}
                                getRegistrationAvailabilityLabel={getRegistrationAvailabilityLabel}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>}
    </div>
  );
}
