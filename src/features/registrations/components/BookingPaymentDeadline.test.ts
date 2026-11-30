import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BookingPaymentDeadline } from "./BookingPaymentDeadline";

test("unpaid bookings display a countdown and the Bangkok deadline", () => {
  const dueMs = Date.now() + 3 * 86_400_000 + 60_000;
  const markup = renderToStaticMarkup(createElement(BookingPaymentDeadline, { status: "awaiting_payment", dueMs, language: "en" }));
  assert.match(markup, /Time left to pay 3 d 00:0[01]:\d\d/);
  assert.ok(markup.includes(new Date(dueMs).toISOString()));
  assert.match(markup, /Thailand time/);
});

test("expired and under-review bookings keep the deadline without an active countdown", () => {
  const dueMs = Date.parse("2026-11-29T17:30:00Z");
  const expired = renderToStaticMarkup(createElement(BookingPaymentDeadline, { status: "expired", dueMs, language: "en" }));
  const review = renderToStaticMarkup(createElement(BookingPaymentDeadline, { status: "verification_pending", dueMs, language: "en" }));
  const paid = renderToStaticMarkup(createElement(BookingPaymentDeadline, { status: "confirmed", dueMs, language: "en" }));
  assert.match(expired, /Payment deadline passed/);
  assert.match(review, /Original deadline.*30 Nov 2026, 00:30/);
  assert.doesNotMatch(review, /Time left to pay|Payment deadline passed/);
  assert.equal(paid, "");
});
