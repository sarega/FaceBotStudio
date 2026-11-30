import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import express from "express";
import type { DirectTicketRow, EventRow } from "../db/types";
import type { RawBodyRequest } from "../http/requestTypes";
import { registerDirectPaymentWebhook } from "./directPaymentWebhook";

test("the direct-payment webhook checks raw-body authentication and finite matching amounts", async () => {
  const secret = "isolated-webhook-fixture";
  const previous = process.env.DIRECT_PAYMENT_WEBHOOK_SECRET;
  process.env.DIRECT_PAYMENT_WEBHOOK_SECRET = secret;
  const app = express();
  app.use(express.json({ verify: (req, _res, bytes) => { (req as RawBodyRequest).rawBody = Buffer.from(bytes); } }));
  const paidAt = new Date().toISOString();
  const ticket = { id: "fixture-ticket", event_id: "fixture-event", status: "held", price_amount: 250, created_at: paidAt } as DirectTicketRow;
  let writes = 0;
  registerDirectPaymentWebhook(app, {
    appDb: {
      getDirectTicketById: async () => ticket,
      getEventById: async () => ({ id: ticket.event_id } as EventRow),
      updateDirectTicketPayment: async () => { writes++; return { ...ticket, status: "issued" }; },
    },
    readObjectBody: req => req.body,
    recordSecurityEvent: async () => {},
    recordAudit: async () => {},
    sendDirectTicketDecisionEmail: async () => {},
    resolveReceiverId: async () => "0812345678",
  });
  const server = app.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const port = (server.address() as { port: number }).port;
    const send = (amount: unknown, signed = true) => {
      const body = JSON.stringify({ ticket_id: ticket.id, status: "verified", paid_at: paidAt,
        receiver_id: "0812345678", transaction_reference: "synthetic-reference", amount });
      return fetch(`http://127.0.0.1:${port}/api/webhook/direct-payments`, {
        method: "POST", body, headers: { "Content-Type": "application/json",
          "x-direct-payment-signature": signed ? createHmac("sha256", secret).update(body).digest("hex") : "" },
      });
    };
    assert.equal((await send(250, false)).status, 401);
    for (const amount of [undefined, null, "", "unavailable", 249.99]) {
      const response = await send(amount);
      assert.equal(response.status, 202);
      assert.deepEqual((await response.json()).reasons, ["amount"]);
    }
    assert.equal(writes, 0);
    assert.equal((await send("250.00")).status, 200);
    assert.equal(writes, 1);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    if (previous === undefined) delete process.env.DIRECT_PAYMENT_WEBHOOK_SECRET;
    else process.env.DIRECT_PAYMENT_WEBHOOK_SECRET = previous;
  }
});
