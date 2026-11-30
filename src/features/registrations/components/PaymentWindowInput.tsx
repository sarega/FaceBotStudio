import { useState } from "react";

const minutesByUnit = { days: 1440, hours: 60, minutes: 1 };
const minimum = 5;
const maximum = 43200;

export function readPaymentWindowMinutes(values: FormData): number | null {
  const unit = values.get("payment_window_unit");
  const amount = values.get("payment_window_amount");
  if (typeof amount !== "string" || !/^\d+$/.test(amount) ||
      typeof unit !== "string" || !Object.hasOwn(minutesByUnit, unit)) return null;
  const minutes = Number(amount) * minutesByUnit[unit as keyof typeof minutesByUnit];
  return Number.isSafeInteger(minutes) && minutes >= minimum && minutes <= maximum ? minutes : null;
}

export function PaymentWindowInput({ language, inputClass, fromExistingDeadline = false }: {
  language: "th" | "en";
  inputClass: string;
  fromExistingDeadline?: boolean;
}) {
  const [unit, setUnit] = useState<keyof typeof minutesByUnit>("days");
  const t = (th: string, en: string) => language === "th" ? th : en;
  const scale = minutesByUnit[unit];

  return <fieldset className="min-w-0">
    <legend>{t("ระยะเวลาชำระเงินเพิ่ม", "Additional payment time")}</legend>
    <div className="grid grid-cols-2 gap-2">
      <input name="payment_window_amount" key={unit} type="number" required step={1}
        min={Math.ceil(minimum / scale)} max={Math.floor(maximum / scale)} defaultValue={1440 / scale} className={inputClass}
        aria-label={t("จำนวน", "Duration")} />
      <select name="payment_window_unit" value={unit} onChange={event => setUnit(event.target.value as typeof unit)}
        className={inputClass} aria-label={t("หน่วยเวลา", "Time unit")}>
        <option value="days">{t("วัน", "Days")}</option>
        <option value="hours">{t("ชั่วโมง", "Hours")}</option>
        <option value="minutes">{t("นาที", "Minutes")}</option>
      </select>
    </div>
    <p className="mt-1 text-xs text-slate-600">
      {fromExistingDeadline ? t("นับจากกำหนดชำระเดิม", "Starts at the current payment deadline") : t("นับจากเวลาที่บันทึก", "Starts when you save")}
      {" · "}{t("ไม่เกินวันปิดรับของงาน", "Limited by the event cutoff")}
    </p>
  </fieldset>;
}
