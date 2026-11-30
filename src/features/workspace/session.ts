import type { UserRole } from "../../types";

export type AppTab = "notifications" | "event" | "mail" | "design" | "test" | "agent" | "organizer" | "logs" | "settings" | "team" | "customers" | "registrations" | "logistics" | "direct_tickets" | "reports" | "checkin" | "inbox" | "outreach";
export type EventWorkspaceView = "setup" | "public";

const WORKSPACE_SESSION_STORAGE_KEY = "facebotstudio-workspace-session-v1";

export const APP_TAB_LABELS: Record<AppTab, string> = {
  notifications: "Notifications",
  event: "Event",
  mail: "Mail",
  design: "Context",
  test: "Test",
  agent: "Agent",
  organizer: "Organizer",
  logs: "Logs",
  settings: "Setup",
  team: "Team",
  customers: "Customers",
  registrations: "Registrations",
  logistics: "Rooms & Transport",
  direct_tickets: "Direct Tickets",
  reports: "Reports",
  checkin: "Check-in",
  inbox: "Inbox",
  outreach: "Outreach",
};

export function getDefaultTabForRole(role: UserRole | null | undefined): AppTab {
  if (role === "logistics") return "logistics";
  if (role === "cashier") return "direct_tickets";
  if (role === "checker") return "checkin";
  if (role === "viewer") return "logs";
  if (role === "operator") return "registrations";
  return "registrations";
}

export function readWorkspaceSession() {
  const fallback = { eventId: "", activeTab: "registrations" as AppTab, eventWorkspaceView: "setup" as EventWorkspaceView };
  if (typeof window === "undefined") return fallback;
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(WORKSPACE_SESSION_STORAGE_KEY) || "{}") as Record<string, unknown>;
    return {
      eventId: typeof parsed.eventId === "string" ? parsed.eventId : "",
      activeTab: typeof parsed.activeTab === "string" && Object.hasOwn(APP_TAB_LABELS, parsed.activeTab)
        ? parsed.activeTab as AppTab
        : fallback.activeTab,
      eventWorkspaceView: parsed.eventWorkspaceView === "public" ? "public" as const : "setup" as const,
    };
  } catch {
    return fallback;
  }
}

export function writeWorkspaceSession(eventId: string, activeTab: AppTab, eventWorkspaceView: EventWorkspaceView) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(WORKSPACE_SESSION_STORAGE_KEY, JSON.stringify({ eventId, activeTab, eventWorkspaceView }));
  } catch {
    // Ignore browsers that disable session storage.
  }
}
