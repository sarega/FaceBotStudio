import assert from "node:assert/strict";
import test from "node:test";
import { buildStaffRequestInit } from "./staffRequest";

test("staff writes preserve explicit CSRF headers and decode the staff cookie", () => {
  const role = { role: null, eventId: "" };
  const init = { method: "PATCH", headers: { "Content-Type": "application/json" } };
  const cookie = "fbs_customer_csrf=customer; fbs_csrf=staff%2Btoken";
  assert.equal(new Headers(buildStaffRequestInit(role, init, cookie)?.headers).get("x-csrf-token"), "staff+token");
  const explicit = { method: "POST", headers: { "x-csrf-token": "explicit" } };
  assert.equal(new Headers(buildStaffRequestInit(role, explicit, cookie)?.headers).get("x-csrf-token"), "explicit");
  assert.equal(buildStaffRequestInit(role, undefined, cookie), undefined);
});

test("only staff previews add role and event headers", () => {
  const init = buildStaffRequestInit({ role: "checker", eventId: "fixture" }, undefined, "");
  const headers = new Headers(init?.headers);
  assert.equal(init?.cache, "no-store");
  assert.equal(headers.get("x-meetrix-preview-role"), "checker");
  assert.equal(headers.get("x-meetrix-preview-event"), "fixture");
  assert.equal(buildStaffRequestInit({ role: "user", eventId: "fixture" }, undefined, ""), undefined);
});
