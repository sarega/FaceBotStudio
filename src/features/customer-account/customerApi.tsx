import { createContext, useContext, type ReactNode } from "react";

export type CustomerAccount = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  email_verified_at: string | null;
  has_staff_access?: boolean;
  address_line1: string | null;
  address_line2: string | null;
  district: string | null;
  subdistrict: string | null;
  province: string | null;
  postal_code: string | null;
  country: string | null;
  status: "pending" | "active" | "disabled";
};


const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function readCookie(name: string) {
  if (typeof document === "undefined") return "";
  const prefix = `${name}=`;
  for (const segment of document.cookie.split(";")) {
    const value = segment.trim();
    if (!value.startsWith(prefix)) continue;
    try {
      return decodeURIComponent(value.slice(prefix.length));
    } catch {
      return value.slice(prefix.length);
    }
  }
  return "";
}

export async function customerApi<T>(path: string, init: RequestInit = {}) {
  const method = String(init.method || "GET").toUpperCase();
  const headers = new Headers(init.headers || undefined);
  if (UNSAFE_METHODS.has(method)) {
    const csrfToken = readCookie("fbs_customer_csrf");
    if (csrfToken) headers.set("x-csrf-token", csrfToken);
  }
  const response = await fetch(path, { ...init, headers, credentials: "same-origin" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) throw new Error("CUSTOMER_NOT_AUTHENTICATED", { cause: data?.error });
    if (response.status === 404) throw new Error("CUSTOMER_APP_DISABLED", { cause: data?.error });
    const issues = Array.isArray(data?.issues) ? data.issues.map((issue: { message?: string }) => issue.message).filter(Boolean).join(", ") : "";
    throw new Error(issues || data?.error || "Request failed");
  }
  return data as T;
}

const CustomerApiContext = createContext(customerApi);

export function useCustomerApi() {
  return useContext(CustomerApiContext);
}

const sampleAccount: CustomerAccount = {
  id: "preview",
  email: "attendee@example.com",
  first_name: "Demo",
  last_name: "Attendee",
  phone: "",
  email_verified_at: "2026-01-01",
  address_line1: null,
  address_line2: null,
  district: null,
  subdistrict: null,
  province: null,
  postal_code: null,
  country: null,
  status: "active",
};

const sampleCustomerResponses: Record<string, unknown> = {
  "/api/customer/account/me": { account: sampleAccount },
  "/api/customer/tickets": { registrations: [], tickets: [] },
  "/api/customer/orders": { orders: [] },
  "/api/customer/paid-bookings": { bookings: [], next_offset: null },
  "/api/customer/notification-preferences": {
    preferences: { email_transactional_enabled: true, sms_transactional_enabled: false, sms_marketing_enabled: false },
  },
};

export async function previewCustomerRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  if ((init.method || "GET").toUpperCase() !== "GET") throw new Error("Read-only preview");
  const response = sampleCustomerResponses[path.split("?")[0]];
  if (!response) throw new Error("Preview data unavailable");
  return response as T;
}

export function CustomerPreviewProvider({ children }: { children: ReactNode }) {
  return <CustomerApiContext.Provider value={previewCustomerRequest}>{children}</CustomerApiContext.Provider>;
}
