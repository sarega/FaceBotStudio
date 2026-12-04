import type { AppLanguage } from "../../../lib/i18n";

export function PaymentBalanceTag({ surplus = 0, due = 0, language }: { surplus?: number; due?: number; language: AppLanguage }) {
  if (surplus <= 0 && due <= 0) return null;
  const refund = surplus > 0;
  const label = refund ? (language === "th" ? "รอคืน / จัดการ" : "Surplus pending")
    : (language === "th" ? "ต้องเรียกเพิ่ม" : "Balance due");
  const amount = new Intl.NumberFormat(language === "th" ? "th-TH" : "en-GB",
    { style: "currency", currency: "THB" }).format((refund ? surplus : due) / 100);
  return <span className={`inline-flex rounded-md border px-2 py-1 text-xs font-bold ${refund ? "border-violet-500 bg-violet-100 text-violet-900 dark:border-violet-400 dark:bg-violet-900 dark:text-violet-100" : "border-rose-500 bg-rose-100 text-rose-900 dark:border-rose-400 dark:bg-rose-900 dark:text-rose-100"}`}>
    {label} · {amount}
  </span>;
}

export type RosterStatus = "confirmed" | "registered" | "checked-in" | "awaiting_payment" | "verification_pending" | "expired" | "cancelled" | "payment_exception";

const labels: Record<RosterStatus, Record<AppLanguage, string>> = {
  registered: { th: "ลงทะเบียนแล้ว", en: "Registered" },
  confirmed: { th: "ยืนยันแล้ว", en: "Confirmed" },
  "checked-in": { th: "เช็กอินแล้ว", en: "Checked in" },
  awaiting_payment: { th: "รอชำระ", en: "Awaiting payment" },
  verification_pending: { th: "รอตรวจสลิป", en: "Slip under review" },
  expired: { th: "หมดอายุ", en: "Expired" },
  cancelled: { th: "ยกเลิก", en: "Cancelled" },
  payment_exception: { th: "ต้องตรวจสอบ", en: "Needs follow-up" },
};

export function getRosterStatus(state: string, checkedIn = false): RosterStatus {
  if (state === "cancelled" || state === "expired") return state;
  if (checkedIn || state === "checked-in") return "checked-in";
  return Object.hasOwn(labels, state) ? state as RosterStatus : "payment_exception";
}

export function rosterStatusLabel(status: RosterStatus, language: AppLanguage) {
  return labels[status][language];
}

export function RegistrationStatusTag({ status, language }: { status: RosterStatus; language: AppLanguage }) {
  return <span data-registration-status={status} className="registration-status-tag">
    {rosterStatusLabel(status, language)}
  </span>;
}
