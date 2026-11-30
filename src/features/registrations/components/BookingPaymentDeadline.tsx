import { PaymentCountdown } from "../../../components/PaymentCountdown";

const deadlineLabels = {
  th: new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" }),
  en: new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" }),
};

export function BookingPaymentDeadline({ status, dueMs, language, onExpired }: {
  status: string; dueMs: number | undefined; language: "th" | "en"; onExpired?: () => void;
}) {
  if (dueMs == null || !Number.isSafeInteger(dueMs) || dueMs <= 0 || dueMs > 8.64e15) return null;
  if (status !== "awaiting_payment" && status !== "expired" && status !== "verification_pending") return null;

  const thai = language === "th";
  const reviewing = status === "verification_pending";
  return <span className="block text-xs leading-snug">
    {status === "awaiting_payment" && <PaymentCountdown dueAt={dueMs} locale={language} onExpired={onExpired} inline />}
    {status === "expired" && <span className="block font-semibold text-amber-800">
      {thai ? "หมดเวลาชำระเงิน" : "Payment deadline passed"}
    </span>}
    <span className="block font-normal text-slate-600">
      {reviewing ? (thai ? "กำหนดเดิม" : "Original deadline") : (thai ? "กำหนดชำระ" : "Payment deadline")}
      {" "}<time dateTime={new Date(dueMs).toISOString()}>{deadlineLabels[language].format(dueMs)}</time>
      {" "}{thai ? "(เวลาไทย)" : "(Thailand time)"}
    </span>
  </span>;
}
