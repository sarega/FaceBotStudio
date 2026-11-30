import { isStaffPreviewRole, ROLE_PREVIEW_EVENT_HEADER, ROLE_PREVIEW_HEADER, type readRolePreview } from "../../lib/rolePreview";

const CSRF_COOKIE_NAME = "fbs_csrf";
const CSRF_HEADER_NAME = "x-csrf-token";
const UNSAFE_HTTP_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const readCookieValue = (cookie: string, name: string) => {
  const prefix = `${name}=`;
  const segments = cookie.split(";");
  for (const segment of segments) {
    const trimmed = segment.trim();
    if (!trimmed.startsWith(prefix)) continue;
    const rawValue = trimmed.slice(prefix.length);
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue;
    }
  }
  return "";
};

const appendCsrfHeader = (cookie: string | undefined, init?: RequestInit) => {
  const method = String(init?.method || "GET").toUpperCase();
  if (!UNSAFE_HTTP_METHODS.has(method)) {
    return init;
  }

  const csrfToken = readCookieValue(cookie ?? (typeof document === "undefined" ? "" : document.cookie), CSRF_COOKIE_NAME);
  if (!csrfToken) {
    return init;
  }

  const headers = new Headers(init?.headers || undefined);
  if (!headers.has(CSRF_HEADER_NAME)) {
    headers.set(CSRF_HEADER_NAME, csrfToken);
  }
  return {
    ...(init || {}),
    headers,
  } satisfies RequestInit;
};

export function buildStaffRequestInit(
  rolePreview: ReturnType<typeof readRolePreview>, init?: RequestInit,
  cookie?: string,
) {
  const request = appendCsrfHeader(cookie, init);
  if (!isStaffPreviewRole(rolePreview.role)) return request;
  const headers = new Headers(request?.headers);
  headers.set(ROLE_PREVIEW_HEADER, rolePreview.role);
  if (rolePreview.eventId) headers.set(ROLE_PREVIEW_EVENT_HEADER, rolePreview.eventId);
  return { ...request, headers, cache: "no-store" as const };
}
