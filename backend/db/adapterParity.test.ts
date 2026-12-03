import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { Pool } from "pg";
import type { AppDatabase } from "./types";
import { PostgresAppDatabase } from "./postgresAdapter";
import { SqliteAppDatabase } from "./sqliteAdapter";

async function exerciseAdapter(db: AppDatabase, addForeignOrganization: () => Promise<void>) {
  const organizationId = "org_default";
  const otherOrganizationId = "parity-foreign";
  await addForeignOrganization();
  const event = await db.createEvent({ name: "Parity paid event", organizer_id: organizationId });
  const freeEvent = await db.createEvent({ name: "Parity free event", organizer_id: organizationId });
  const foreignEvent = await db.createEvent({ name: "Foreign event", organizer_id: otherOrganizationId });
  await db.upsertSettings({ llm_model: "fixture/paid", global_llm_model: "fixture/default" }, event.id);
  await db.upsertSettings({ llm_model: "" }, freeEvent.id);
  await db.upsertSettings({ llm_model: "fixture/foreign" }, foreignEvent.id);
  const legacyAssignments = await Promise.all((await db.listEvents(organizationId)).map(async listed => ({
    id: listed.id, name: listed.name, model: await db.getSettingValue("llm_model", listed.id) || "",
  })));
  assert.deepEqual(await db.listEventModelAssignments(organizationId), legacyAssignments);
  assert.deepEqual((await db.listEventModelAssignments(otherOrganizationId)).map(row => row.id), [foreignEvent.id]);
  assert.equal((await db.getSettingsMap(freeEvent.id)).global_llm_model, "fixture/default");
  assert.equal(await db.compareAndSetEventSetting(event.id, "llm_model", "fixture/wrong", "fixture/other"), false);
  assert.equal(await db.compareAndSetEventSetting(event.id, "llm_model", "fixture/paid", "fixture/new"), true);

  const staff = await db.createUser({
    username: "parity-operator", display_name: "Parity Operator", password_hash: "fixture", role: "operator",
    assigned_event_ids: [event.id],
  });
  assert.equal(await db.isUserAssignedToEvent(staff.id, event.id), true);
  assert.equal(await db.isUserAssignedToEvent(staff.id, foreignEvent.id), false);

  const freeInput = {
    event_id: freeEvent.id, sender_id: "parity-free-attendee", first_name: "Free", last_name: "Guest",
    phone: "0812345678", email: "free@example.com",
  };
  await db.updateEvent(freeEvent.id, { status: "active" });
  const free = await db.createRegistration(freeInput);
  assert.ok(free.statusCode >= 200 && free.statusCode < 300, JSON.stringify(free.content));
  const duplicate = await db.createRegistration(freeInput);
  assert.equal(duplicate.statusCode, 409);
  const misspelled = await db.createRegistration({
    ...freeInput, sender_id: "another-session", last_name: "Gues", phone: "+66 81-234-5678", email: "FREE@example.com",
  });
  assert.equal(misspelled.statusCode, 409);
  assert.equal(misspelled.content.duplicate_registration_id, free.content.id);
  const registrations = await db.searchRegistrations({ eventIds: [freeEvent.id], query: "Free", limit: 10 });
  assert.equal(registrations.length, 1);
  assert.equal(await db.setRegistrationSmsConsent(registrations[0].id, true, "fixture"), true);
  assert.ok((await db.getRegistrationById(registrations[0].id))?.sms_opt_in_at);
  assert.equal(await db.updateRegistrationStatus(registrations[0].id, "cancelled"), true);
  assert.equal((await db.getRegistrationCountsByEvent(freeEvent.id))[0].cancelled, 1);
  const sharedContact = await db.createRegistration({
    ...freeInput, sender_id: "shared-contact-attendee", first_name: "Another", last_name: "Guest",
  });
  assert.equal(sharedContact.statusCode, 200);

  const customer = await db.createCustomerAccount({
    email: "adapter-parity@example.com", normalized_email: "adapter-parity@example.com",
    password_hash: "fixture", first_name: "Parity", last_name: "Buyer", phone: "", normalized_phone: "",
    accepted_terms_at: new Date(), accepted_privacy_at: new Date(),
  });
  await db.updateEvent(event.id, { status: "active" });
  await db.savePaidSettings(event.id, {
    organizationId, version: 0, capacity: 2, holdMinutes: 30, cutoffMs: null, published: true,
    categories: [{ id: "adult", label: "Adult", unitMinor: 340000, quota: 2 }],
    fields: [{ key: "room_preference", scope: "attendee", required: true, options: ["Single", "Twin"], surcharge: { option: "Single", minor: 130000 } }],
  });
  await db.savePaidCoupon(event.id, {
    code: "PARITY10", kind: "fixed", value_minor: 1000, max_uses: 2, per_customer_limit: 1,
    starts_ms: null, ends_ms: null, enabled: true,
  });
  assert.deepEqual(await db.quotePaidCoupon(event.id, customer.id, "parity10", 470000), {
    code: "PARITY10", kind: "fixed", discount_minor: 1000, total_minor: 469000,
  });

  const command = {
    eventId: event.id, customerId: customer.id, key: "parity-booking", pricingVersion: 1,
    contact: { name: "Fixture" }, receiver: { id: "0812345678", name: "Organizer", profileVersion: 1 },
    attendees: [{ categoryId: "adult", firstName: "Room", lastName: "Guest", answers: { room_preference: "Single" } }],
  };
  const booking = await db.createPaidBooking(command);
  assert.equal(booking.totalMinor, 470000);
  assert.deepEqual(await db.createPaidBooking(command), booking);
  const rooms = (await db.paidRoomingPlan(event.id, organizationId))!;
  const guest = rooms.guests[0];
  const room = { id: "parity-room", number: "01", locked: false, slots: [guest.id] };
  await assert.rejects(
    db.paidRoomingPlan(event.id, organizationId, { version: rooms.version, rooms: [{ ...room, slots: [guest.id, null] }] }),
    /rooming_guest_unavailable/,
  );
  const savedRoom = await db.paidRoomingPlan(event.id, organizationId, { version: rooms.version, rooms: [room] });
  assert.deepEqual(savedRoom?.rooms, [room]);
  const car = { driverId: "shared-parity", kind: "shared" as const, label: "Van", driverName: "Fixture Driver", seats: 2,
    pickup: "Lobby", departure: "08:00", note: "", passengers: [guest.id] };
  const carpool = (await db.paidCarpoolPlan(event.id, organizationId))!;
  await db.paidCarpoolPlan(event.id, organizationId, { version: carpool.version, cars: [car], roles: { [guest.id]: "passenger" } });
  assert.deepEqual((await db.paidCarpoolPlan(event.id, organizationId))?.cars[0].passengers, [guest.id]);

  const proofBytes = Buffer.from("disposable adapter parity proof");
  const proofInput = {
    eventId: event.id, bookingId: booking.id, customerId: customer.id, key: "parity-proof", version: booking.version,
    method: "promptpay" as const, claimedMinor: 470000, claimedTransferMs: Date.now(),
    reference: "PARITY-TRANSFER", mime: "image/png" as const, content: proofBytes,
  };
  const proof = await db.submitPaidProof(proofInput);
  assert.deepEqual(await db.submitPaidProof(proofInput), proof);
  const approval = {
    eventId: event.id, bookingId: booking.id, attemptId: proof.attempt_id, organizationId,
    reviewerId: staff.id, key: "parity-approval", version: proof.version, decision: "approve" as const, reason: "Fixture settlement",
  };
  const confirmed = await db.reviewPaidProof(approval);
  assert.equal(confirmed.status, "confirmed");
  assert.deepEqual(await db.reviewPaidProof(approval), confirmed);
  const base = { eventId: event.id, bookingId: booking.id, organizationId, actorId: staff.id, reason: "Fixture adjustment" };
  const transferDate = Date.now() - 86400000;
  const corrected = await db.managePaidBooking({
    ...base, action: "correct_slip_date", key: "parity-date", version: confirmed.version,
    attemptId: proof.attempt_id, slipTransferMs: transferDate,
  });
  assert.equal(Number((await db.listDailyPaidTransfers(event.id, organizationId, transferDate, transferDate + 1, true))[0].amount_minor), 470000);
  const adjusted = await db.managePaidBooking({
    ...base, action: "adjust_room", key: "parity-room-price", version: corrected.version,
    attendeeId: guest.id, answerKey: "room_preference", answerValue: "Twin", unitMinor: 340000,
  });
  assert.equal(Number((await db.readPaidEventSummary(event.id, organizationId))?.refund_pending_minor), 130000);
  const settle = {
    ...base, action: "settle_surplus" as const, key: "parity-surplus", version: adjusted.version,
    settlementKind: "external" as const, settlementMinor: 130000, refundReference: "PARITY-REFUND",
  };
  const settled = await db.managePaidBooking(settle);
  assert.deepEqual(await db.managePaidBooking(settle), settled);
  const summary = await db.readPaidEventSummary(event.id, organizationId, true);
  assert.equal(Number(summary?.refund_pending_minor), 0);
  assert.equal(Number(summary?.net_received_minor), 340000);
  assert.deepEqual((await db.readPaidProof(event.id, booking.id, proof.attempt_id, organizationId))?.content, proofBytes);
  await assert.rejects(db.readPaidEventSummary(event.id, otherOrganizationId), /event_not_found/);

  const refundable = await db.createPaidBooking({
    ...command, key: "parity-refundable", attendees: [{ ...command.attendees[0], firstName: "Refundable", answers: { room_preference: "Twin" } }],
  });
  const manual = await db.reviewPaidProof({
    ...approval, bookingId: refundable.id, attemptId: undefined, version: refundable.version, key: "parity-manual",
    observed: { amountMinor: 340000, transferMs: Date.now(), reference: "PARITY-MANUAL", receiverNamespace: "0812345678" },
  });
  assert.equal(manual.status, "confirmed");
  const refund = {
    ...base, bookingId: refundable.id, action: "refund" as const, key: "parity-full-refund",
    version: manual.version, reason: "Fixture paid refund", refundReference: "PARITY-FULL-REFUND",
  };
  const refunded = await db.managePaidBooking(refund);
  assert.equal(refunded.status, "cancelled");
  assert.equal(refunded.payment_status, "refunded");
  assert.deepEqual(await db.managePaidBooking(refund), refunded);
  assert.equal(Number((await db.readPaidEventSummary(event.id, organizationId))?.net_received_minor), 340000);

  const noticeId = (summary?.activity as { id: string }[])[0].id;
  const state = await db.mutateAdminNotificationState(organizationId, staff.id, event.id, { action: "archive", ids: [noticeId] });
  assert.deepEqual(state.dismissedIds, [noticeId]);
  const secondStaff = await db.createUser({
    username: "parity-second", display_name: "Parity Second", password_hash: "fixture", role: "admin",
  });
  assert.deepEqual((await db.getAdminNotificationState(organizationId, secondStaff.id, event.id)).dismissedIds, []);

  for (const [eventId, amount] of [[event.id, 0], [event.id, null], [foreignEvent.id, 1]] as const) {
    await db.recordLlmUsage({
      event_id: eventId, source: "parity", provider: "openrouter", model: "fixture/model",
      total_tokens: 2, estimated_cost_usd: amount, metadata: { cost_known: amount !== null },
    });
  }
  const usage = (await db.getLlmUsageSummary(organizationId, event.id)).selected_event;
  assert.equal(usage.total_tokens, 4);
  assert.equal(usage.estimated_cost_usd, 0);
  assert.equal(usage.unknown_cost_count, 1);
  assert.equal((await db.getLlmUsageSummary(organizationId)).overall.request_count, 2);
}

test("SQLite satisfies the shared registration, payment and adapter read contracts", async () => {
  process.env.PAID_PROOF_ENCRYPTION_KEY = "08".repeat(32);
  const directory = mkdtempSync(join(tmpdir(), "facebot-adapter-parity-"));
  const path = join(directory, "sqlite.db");
  const db = new SqliteAppDatabase(path);
  const connection = new Database(path);
  try {
    await db.initialize();
    await exerciseAdapter(db, async () => {
      connection.prepare("INSERT INTO organizations (id, name, slug) VALUES (?, ?, ?)")
        .run("parity-foreign", "Parity Foreign", "parity-foreign");
    });
  } finally {
    connection.close();
    await db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

const postgresUrl = process.env.ADAPTER_PARITY_POSTGRES_URL;
test("PostgreSQL satisfies the shared registration, payment and adapter read contracts", {
  skip: !postgresUrl, timeout: 30_000,
}, async () => {
  const url = new URL(postgresUrl!);
  assert.ok(["postgres:", "postgresql:"].includes(url.protocol));
  assert.ok(["127.0.0.1", "[::1]", "localhost"].includes(url.hostname));
  assert.equal(url.pathname, "/adapter_parity_test");
  assert.equal(url.search, "");
  process.env.PAID_PROOF_ENCRYPTION_KEY = "08".repeat(32);
  const pool = new Pool({ connectionString: url.href });
  const db = new PostgresAppDatabase(url.href);
  try {
    assert.equal((await pool.query("SELECT to_regclass('public.schema_migrations') AS present")).rows[0].present, null);
    await db.initialize();
    await exerciseAdapter(db, async () => {
      await pool.query("INSERT INTO organizations (id, name, slug) VALUES ($1, $2, $3)",
        ["parity-foreign", "Parity Foreign", "parity-foreign"]);
    });
  } finally {
    await Promise.all([db.close(), pool.end()]);
  }
});
