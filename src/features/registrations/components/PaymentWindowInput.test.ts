import assert from "node:assert/strict";
import test from "node:test";
import { readPaymentWindowMinutes } from "./PaymentWindowInput";

function read(amount: string, unit: string) {
  const input = new FormData();
  input.set("payment_window_amount", amount);
  input.set("payment_window_unit", unit);
  return readPaymentWindowMinutes(input);
}

test("payment deadlines accept calendar-day durations and retain the minutes API", () => {
  for (const days of [1, 3, 7, 10, 15]) assert.equal(read(String(days), "days"), days * 1440);
  assert.equal(read("24", "hours"), 1440);
  assert.equal(read("45", "minutes"), 45);
});

test("payment deadline units enforce the existing range", () => {
  assert.equal(read("30", "days"), 43200);
  for (const [amount, unit] of [["31", "days"], ["0", "hours"], ["4", "minutes"], ["1.5", "hours"], ["1", "weeks"]]) {
    assert.equal(read(amount, unit), null);
  }
});
