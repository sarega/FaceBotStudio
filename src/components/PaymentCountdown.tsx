import { useEffect, useState } from "react";

const paymentClockListeners = new Set<(time: number) => void>();
let paymentClock: number | undefined;

function subscribeToPaymentClock(listener: (time: number) => void) {
  paymentClockListeners.add(listener);
  paymentClock ??= window.setInterval(() => {
    const time = Date.now();
    for (const update of paymentClockListeners) update(time);
  }, 1000);
  return () => {
    paymentClockListeners.delete(listener);
    if (!paymentClockListeners.size) {
      window.clearInterval(paymentClock);
      paymentClock = undefined;
    }
  };
}

export function PaymentCountdown({ dueAt, locale = "th", onExpired, inline = false }: {
  dueAt: string | number; locale?: "th" | "en"; onExpired?: () => void; inline?: boolean;
}) {
  const deadline = typeof dueAt === "number" ? dueAt : Date.parse(dueAt);
  const [now, setNow] = useState(Date.now);
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));

  useEffect(() => {
    const time = Date.now();
    setNow(time);
    if (!Number.isFinite(deadline) || deadline <= time) return;
    const stop = subscribeToPaymentClock(current => {
      setNow(current);
      if (deadline <= current) stop();
    });
    return stop;
  }, [deadline]);

  useEffect(() => {
    if (Number.isFinite(deadline) && now >= deadline) onExpired?.();
  }, [deadline, now, onExpired]);

  if (!Number.isFinite(deadline)) return null;
  const Element = inline ? "span" : "p";
  if (!seconds) return <Element className="block font-semibold text-amber-800">{locale === "th" ? "หมดเวลาชำระเงิน" : "Payment deadline passed"}</Element>;
  const days = Math.floor(seconds / 86400);
  const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, "0")).join(":");
  return <Element className="block font-semibold tabular-nums text-amber-800">
    {locale === "th" ? "เหลือเวลาชำระ" : "Time left to pay"} {days > 0 && `${days} ${locale === "th" ? "วัน" : "d"} `}{clock}
  </Element>;
}
