import assert from "node:assert/strict";
import test from "node:test";

import { SqliteAppDatabase } from "./sqliteAdapter";
import { resolveEventMenuTurn } from "../eventSelection";

test("Messenger persists pending options per sender and replaces them with the selected event", async () => {
  const db = new SqliteAppDatabase(":memory:");
  try {
    await db.initialize();
    const center = await db.createEvent({ name: "สมาธิที่เซ็นเตอร์", organizer_id: "org_default" });
    const pranburi = await db.createEvent({ name: "สมาธิที่ปราณบุรี", organizer_id: "org_default" });
    const channel = await db.upsertChannelAccount({
      platform: "facebook", external_id: "test-page", display_name: "Messenger",
      organizer_id: "org_default", event_id: center.id, is_active: true,
    });
    await db.assignChannelAccount(channel.id, pranburi.id);
    const candidates = [center, pranburi].map(({ id, name }) => ({ id, name }));
    const request = "ขอลงทะเบียนค่ะ";
    await db.setChannelSenderEventSelection(channel.id, "customer-a", center.id, JSON.stringify({
      eventIds: candidates.map(({ id }) => id), request, expiresAt: Date.now() + 60_000,
    }));
    assert.equal(await db.getChannelSenderEventSelection(channel.id, "customer-b"), undefined);
    const menu = await db.getChannelSenderEventSelection(channel.id, "customer-a");
    assert.deepEqual(resolveEventMenuTurn("2", candidates, menu), { kind: "chosen", event: candidates[1], request });

    await db.setChannelSenderEventSelection(channel.id, "customer-a", pranburi.id);
    const chosen = await db.getChannelSenderEventSelection(channel.id, "customer-a");
    assert.deepEqual(chosen, { event_id: pranburi.id, menu_json: null });
    assert.deepEqual(resolveEventMenuTurn("ไปสองคนค่ะ", candidates, chosen), { kind: "continue", eventId: pranburi.id });
  } finally {
    await db.close();
  }
});

test("event-scoped accounts keep only explicit Event assignments", async () => {
  const db = new SqliteAppDatabase(":memory:");
  await db.initialize();

  const firstEvent = await db.createEvent({ name: "Assigned Event", organizer_id: "org_default" });
  const secondEvent = await db.createEvent({ name: "Unassigned Event", organizer_id: "org_default" });
  const checker = await db.createUser({
    username: "event-checker",
    display_name: "Event Checker",
    password_hash: "not-used",
    role: "checker",
    assigned_event_ids: [firstEvent.id],
  });

  assert.deepEqual(await db.listUserEventIds(checker.id), [firstEvent.id]);
  assert.equal(await db.isUserAssignedToEvent(checker.id, firstEvent.id), true);
  assert.equal(await db.isUserAssignedToEvent(checker.id, secondEvent.id), false);

  const laterEvent = await db.createEvent({ name: "Later Event", organizer_id: "org_default" });
  assert.equal(await db.isUserAssignedToEvent(checker.id, laterEvent.id), false);

  await db.setUserEventAssignments(checker.id, [secondEvent.id]);
  assert.deepEqual(await db.listUserEventIds(checker.id), [secondEvent.id]);
  assert.equal(await db.isUserAssignedToEvent(checker.id, firstEvent.id), false);
  assert.equal(await db.isUserAssignedToEvent(checker.id, secondEvent.id), true);

  await db.close();
});

test("admin scope and role changes persist together and do not affect owner", async () => {
  const db = new SqliteAppDatabase(":memory:");
  await db.initialize();
  const event = await db.createEvent({ name: "Scoped admin event", organizer_id: "org_default" });
  const admin = await db.createUser({ username: "scope-admin", display_name: "Scope Admin", password_hash: "test", role: "admin" });
  assert.equal(admin.event_scope, "all");
  assert.equal(await db.updateUserPermissions(admin.id, "admin", "selected", [event.id]), true);
  assert.equal((await db.getUserById(admin.id))?.event_scope, "selected");
  assert.deepEqual(await db.listUserEventIds(admin.id), [event.id]);
  assert.equal(await db.updateUserPermissions(admin.id, "operator", "selected", []), true);
  assert.equal((await db.getUserById(admin.id))?.role, "operator");
  assert.deepEqual(await db.listUserEventIds(admin.id), []);
  await db.close();
});
