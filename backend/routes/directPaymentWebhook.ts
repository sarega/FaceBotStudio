import { createHmac, timingSafeEqual } from "node:crypto";
import type { Application, Request } from "express";
import type { AppDatabase, DirectTicketRow, EventRow } from "../db/types";
import type { AuthenticatedRequest, RawBodyRequest } from "../http/requestTypes";

type Dependencies = {
  appDb: Pick<AppDatabase, "getDirectTicketById" | "getEventById" | "updateDirectTicketPayment">;
  readObjectBody: (req: Request) => Record<string, unknown>;
  recordSecurityEvent: (req: AuthenticatedRequest, action: string) => Promise<void>;
  recordAudit: (req: AuthenticatedRequest, action: string, type: string, id: string, metadata: Record<string, unknown>) => Promise<void>;
  sendDirectTicketDecisionEmail: (ticket: DirectTicketRow) => Promise<unknown>;
  resolveReceiverId: (event: EventRow) => Promise<string>;
};

export function registerDirectPaymentWebhook(app: Application, {
  appDb, readObjectBody, recordSecurityEvent, recordAudit, sendDirectTicketDecisionEmail, resolveReceiverId,
}: Dependencies) {
  app.post("/api/webhook/direct-payments", async (req: AuthenticatedRequest, res) => {
    const secret = String(process.env.DIRECT_PAYMENT_WEBHOOK_SECRET || "").trim();
    if (!secret) return res.status(503).json({ error: "Direct payment webhook is not configured" });
    const providedSignature = String(req.headers["x-direct-payment-signature"] || "").trim().replace(/^sha256=/i, "");
    const expectedSignature = createHmac("sha256", secret).update((req as RawBodyRequest).rawBody || Buffer.alloc(0)).digest("hex");
    const expectedBuffer = Buffer.from(expectedSignature);
    const providedBuffer = Buffer.from(providedSignature);
    if (expectedBuffer.length !== providedBuffer.length || !timingSafeEqual(expectedBuffer, providedBuffer)) {
      await recordSecurityEvent(req, "direct_payment.webhook_signature_rejected");
      return res.status(401).json({ error: "Invalid webhook signature" });
    }
    const body = readObjectBody(req);
    const ticketId = String(body.ticket_id || "").trim();
    const transactionReference = String(body.transaction_reference || "").trim().slice(0, 255);
    const ticket = ticketId ? await appDb.getDirectTicketById(ticketId) : undefined;
    if (!ticket) return res.status(404).json({ error: "Direct ticket not found" });
    if (ticket.status === "issued" && ticket.payment_reference === transactionReference) {
      return res.json({ status: "already_verified", ticket_id: ticket.id });
    }
    const paidAt = Date.parse(String(body.paid_at || ""));
    const createdAt = Date.parse(ticket.created_at);
    const proofSubmittedAt = Date.parse(ticket.payment_proof_submitted_at || "");
    const ticketEvent = await appDb.getEventById(ticket.event_id);
    const expectedReceiver = (ticketEvent ? await resolveReceiverId(ticketEvent) : "").replace(/\D/g, "");
    const amount = typeof body.amount === "number" || (typeof body.amount === "string" && body.amount.trim())
      ? Number(body.amount)
      : NaN;
    const receivedReceiver = String(body.receiver_id || "").replace(/\D/g, "");
    const reasons = [
      body.status !== "verified" ? "provider_status" : "",
      !Number.isFinite(amount) || Math.abs(amount - ticket.price_amount) > 0.009 ? "amount" : "",
      !expectedReceiver || receivedReceiver !== expectedReceiver ? "receiver" : "",
      !transactionReference ? "transaction_reference" : "",
      !Number.isFinite(paidAt) || paidAt < createdAt - 5 * 60_000 || (Number.isFinite(proofSubmittedAt) && paidAt > proofSubmittedAt + 5 * 60_000) ? "transaction_time" : "",
    ].filter(Boolean);
    if (reasons.length) {
      await recordAudit(req, "direct_payment.queued_for_review", "direct_ticket", ticket.id, { event_id: ticket.event_id, reasons });
      return res.status(202).json({ status: "manual_review", reasons });
    }
    try {
      const verified = await appDb.updateDirectTicketPayment(ticket.id, { payment_status: "verified", payment_reference: transactionReference });
      if (!verified || verified.status !== "issued") return res.status(409).json({ error: "Ticket is no longer payable" });
      await recordAudit(req, "direct_payment.auto_verified", "direct_ticket", verified.id, { event_id: verified.event_id, transaction_reference: transactionReference });
      await sendDirectTicketDecisionEmail(verified);
      return res.json({ status: "verified", ticket_id: verified.id });
    } catch (error) {
      if ((error as { code?: string }).code === "23505" || /unique|duplicate_reference_or_proof/i.test(String((error as Error)?.message || ""))) {
        await recordAudit(req, "direct_payment.duplicate_reference_rejected", "direct_ticket", ticket.id, { event_id: ticket.event_id, transaction_reference: transactionReference });
        return res.status(409).json({ error: "Transaction reference has already been used" });
      }
      console.error("Failed to process direct payment webhook:", error);
      return res.status(500).json({ error: "Failed to process payment notification" });
    }
  });
}
