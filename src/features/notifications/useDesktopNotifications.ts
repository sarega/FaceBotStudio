import { useEffect, useRef, useState } from "react";
import type { EventRecord, Settings } from "../../types";
import { startWorkspacePolling } from "../../lib/workspacePolling";

const ADMIN_AGENT_DESKTOP_NOTIFY_PREF_STORAGE_KEY = "facebotstudio-admin-agent-desktop-notify-pref-v1";
const ADMIN_AGENT_DESKTOP_NOTIFY_LAST_AUDIT_STORAGE_KEY = "facebotstudio-admin-agent-desktop-notify-last-audit-v1";

interface AuditLogEntry {
  id: number;
  action: string;
  target_type?: string | null;
  target_id?: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
}

function getDesktopNotifyPrefStorageKey(userId: string) {
  return `${ADMIN_AGENT_DESKTOP_NOTIFY_PREF_STORAGE_KEY}:${userId}`;
}

function getDesktopNotifyLastAuditStorageKey(userId: string) {
  return `${ADMIN_AGENT_DESKTOP_NOTIFY_LAST_AUDIT_STORAGE_KEY}:${userId}`;
}

function readDesktopNotifyPreference(userId: string) {
  if (typeof window === "undefined" || !userId) return false;
  try {
    return window.localStorage.getItem(getDesktopNotifyPrefStorageKey(userId)) === "1";
  } catch {
    return false;
  }
}

function writeDesktopNotifyPreference(userId: string, enabled: boolean) {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.localStorage.setItem(getDesktopNotifyPrefStorageKey(userId), enabled ? "1" : "0");
  } catch {
    // ignore storage write failures
  }
}

function readDesktopNotifyLastAuditId(userId: string) {
  if (typeof window === "undefined" || !userId) return 0;
  try {
    const raw = window.localStorage.getItem(getDesktopNotifyLastAuditStorageKey(userId));
    const parsed = Number.parseInt(String(raw || ""), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeDesktopNotifyLastAuditId(userId: string, id: number) {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.localStorage.setItem(getDesktopNotifyLastAuditStorageKey(userId), String(Math.max(0, Math.trunc(id || 0))));
  } catch {
    // ignore storage write failures
  }
}

export function useDesktopNotifications({
  userId, active, settings, selectedEventId, events, apiFetch, setSettingsMessage,
}: {
  userId: string;
  active: boolean;
  settings: Settings;
  selectedEventId: string;
  events: EventRecord[];
  apiFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  setSettingsMessage: (message: string) => void;
}) {
  const [preference, setPreference] = useState({ userId: "", enabled: false });
  const desktopNotifyEnabled = preference.userId === userId && preference.enabled;
  const setDesktopNotifyEnabled = (enabled: boolean) => {
    if (!userId) return;
    writeDesktopNotifyPreference(userId, enabled);
    setPreference({ userId, enabled });
  };
  const [desktopNotifyPermission, setDesktopNotifyPermission] = useState<NotificationPermission | "unsupported">(() => {
    if (typeof window === "undefined" || typeof Notification === "undefined") {
      return "unsupported";
    }
    return Notification.permission;
  });
  const desktopNotifyBootstrappedRef = useRef(false);
  const desktopNotifyLastAuditIdRef = useRef(0);
  const fetchRef = useRef(apiFetch);
  fetchRef.current = apiFetch;
  const desktopNotificationSupported = typeof window !== "undefined" && typeof Notification !== "undefined";
  const desktopNotifyPermissionLabel =
    desktopNotifyPermission === "granted"
      ? "granted"
      : desktopNotifyPermission === "denied"
      ? "blocked"
      : desktopNotifyPermission === "default"
      ? "not requested"
      : "unsupported";

  const normalizeAuditLogEntry = (value: unknown): AuditLogEntry | null => {
    if (!value || typeof value !== "object") return null;
    const row = value as Record<string, unknown>;
    const id = Number(row.id);
    const action = String(row.action || "").trim();
    const createdAt = String(row.created_at || "").trim();
    if (!Number.isFinite(id) || id <= 0 || !action || !createdAt) {
      return null;
    }
    const metadata = row.metadata && typeof row.metadata === "object"
      ? row.metadata as Record<string, unknown>
      : {};
    return {
      id: Math.trunc(id),
      action,
      target_type: row.target_type == null ? null : String(row.target_type),
      target_id: row.target_id == null ? null : String(row.target_id),
      metadata,
      created_at: createdAt,
    };
  };

  const fetchAuditLogs = async (signal: AbortSignal) => {
    const res = await fetchRef.current("/api/audit-logs", { signal });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error((data as { error?: string }).error || "Failed to fetch audit logs");
    }
    const data = await res.json().catch(() => ([]));
    if (!Array.isArray(data)) return [] as AuditLogEntry[];
    return data
      .map((row) => normalizeAuditLogEntry(row))
      .filter(Boolean) as AuditLogEntry[];
  };

  const requestDesktopNotificationPermission = async () => {
    if (!desktopNotificationSupported) {
      setSettingsMessage("Desktop notifications are not supported in this browser");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setDesktopNotifyPermission(permission);
      if (permission === "granted") {
        setSettingsMessage("Desktop notifications enabled for this browser");
      } else if (permission === "denied") {
        setSettingsMessage("Desktop notifications are blocked by browser/system settings");
      } else {
        setSettingsMessage("Desktop notifications remain in not requested state");
      }
      window.setTimeout(() => setSettingsMessage(""), 2500);
    } catch (err) {
      console.error("Failed to request notification permission", err);
      setSettingsMessage("Failed to request desktop notification permission");
    }
  };

  useEffect(() => {
    if (!desktopNotificationSupported) {
      setDesktopNotifyPermission("unsupported");
      return;
    }
    const syncPermission = () => {
      setDesktopNotifyPermission(Notification.permission);
    };
    syncPermission();
    window.addEventListener("focus", syncPermission);
    document.addEventListener("visibilitychange", syncPermission);
    return () => {
      window.removeEventListener("focus", syncPermission);
      document.removeEventListener("visibilitychange", syncPermission);
    };
  }, [desktopNotificationSupported]);

  useEffect(() => {
    desktopNotifyBootstrappedRef.current = false;
    desktopNotifyLastAuditIdRef.current = readDesktopNotifyLastAuditId(userId);
    setPreference({ userId, enabled: readDesktopNotifyPreference(userId) });
  }, [userId]);

  useEffect(() => {
    if (!active || !userId) return;
    if (settings.admin_agent_notification_enabled !== "1") return;
    if (!desktopNotifyEnabled || desktopNotifyPermission !== "granted" || !desktopNotificationSupported) return;

    const controller = new AbortController();
    const allowedStatusActions = new Set([
      "registration.status_updated",
      "registration.cancelled",
      "registration.checked_in",
      "registration.checked_in_via_token",
    ]);

    const pollAuditNotifications = async () => {
      try {
        const logs = await fetchAuditLogs(controller.signal);
        if (controller.signal.aborted || logs.length === 0) return;

        const sortedAsc = logs
          .slice()
          .sort((left, right) => left.id - right.id);
        const newestId = sortedAsc[sortedAsc.length - 1]?.id || desktopNotifyLastAuditIdRef.current;
        if (!desktopNotifyBootstrappedRef.current) {
          desktopNotifyBootstrappedRef.current = true;
          desktopNotifyLastAuditIdRef.current = newestId;
          if (userId) writeDesktopNotifyLastAuditId(userId, newestId);
          return;
        }

        const freshRows = sortedAsc.filter((row) => row.id > desktopNotifyLastAuditIdRef.current);
        if (freshRows.length === 0) {
          desktopNotifyLastAuditIdRef.current = newestId;
          if (userId) writeDesktopNotifyLastAuditId(userId, newestId);
          return;
        }

        const maxId = freshRows[freshRows.length - 1]?.id || newestId;
        const scopeMode = settings.admin_agent_notification_scope === "event" ? "event" : "all";
        const scopeEventId = scopeMode === "event"
          ? String(
              settings.admin_agent_notification_event_id
              || settings.admin_agent_default_event_id
              || selectedEventId
              || "",
            ).trim()
          : "";

        for (const row of freshRows.slice(-12)) {
          const metadata = row.metadata || {};
          const eventId = String(metadata.event_id || "").trim();
          if (scopeMode === "event") {
            if (!scopeEventId) continue;
            if (!eventId || eventId !== scopeEventId) continue;
          }

          const isCreated = row.action === "registration.created";
          const isStatus = allowedStatusActions.has(row.action);
          const isPublicAttention = row.action === "public.chat.attention_requested";
          if (!isCreated && !isStatus && !isPublicAttention) continue;
          if (isCreated && settings.admin_agent_notification_on_registration_created === "0") continue;
          if (isStatus && settings.admin_agent_notification_on_registration_status_changed === "0") continue;

          const registrationId = String(row.target_id || "").trim().toUpperCase();
          const eventName = events.find((event) => event.id === eventId)?.name || eventId || "Unknown Event";
          const statusFromMetadata = String(metadata.status || "").trim();
          const statusLabel = statusFromMetadata
            || (row.action === "registration.checked_in" || row.action === "registration.checked_in_via_token"
              ? "checked-in"
              : row.action === "registration.cancelled"
              ? "cancelled"
              : "");
          const attentionReason = String(metadata.reason || "").trim();
          const title = isCreated
            ? "ลงทะเบียนใหม่"
            : isStatus
            ? "อัปเดตสถานะลงทะเบียน"
            : "Public chat needs attention";
          const timeLabel = new Date(row.created_at).toLocaleString("th-TH", {
            dateStyle: "short",
            timeStyle: "short",
          });
          const body = isPublicAttention
            ? [
                eventName,
                attentionReason === "bot_failure" ? "bot failure" : "staff request",
                String(metadata.message_preview || "").trim(),
                timeLabel,
              ]
                .filter(Boolean)
                .join(" • ")
            : [
                eventName,
                registrationId ? `ID ${registrationId}` : "",
                statusLabel ? `status ${statusLabel}` : "",
                timeLabel,
              ]
                .filter(Boolean)
                .join(" • ");

          try {
            new Notification(title, {
              body,
              tag: `${isPublicAttention ? "public-chat" : "reg-audit"}-${row.id}`,
              silent: false,
            });
          } catch (notifyError) {
            console.error("Failed to show desktop notification", notifyError);
          }
        }

        desktopNotifyLastAuditIdRef.current = maxId;
        if (userId) writeDesktopNotifyLastAuditId(userId, maxId);
      } catch (err) {
        if (!controller.signal.aborted) console.error("Failed to poll desktop notifications from audit logs", err);
      }
    };

    const stop = startWorkspacePolling(pollAuditNotifications, 12000, { background: true });
    return () => { controller.abort(); stop(); };
  }, [
    active,
    userId,
    desktopNotifyEnabled,
    desktopNotifyPermission,
    desktopNotificationSupported,
    settings.admin_agent_notification_enabled,
    settings.admin_agent_notification_on_registration_created,
    settings.admin_agent_notification_on_registration_status_changed,
    settings.admin_agent_notification_scope,
    settings.admin_agent_notification_event_id,
    settings.admin_agent_default_event_id,
    selectedEventId,
    events,
  ]);

  return {
    desktopNotifyEnabled, setDesktopNotifyEnabled, desktopNotifyPermission, desktopNotifyPermissionLabel,
    desktopNotificationSupported, requestDesktopNotificationPermission,
  };
}
