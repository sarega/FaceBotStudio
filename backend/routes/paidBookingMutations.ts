import type { Application, Request, RequestHandler } from "express";
import { isOptionalAttendeePhone } from "../../src/lib/attendeePhone";
import { PaidBookingError } from "../db/paidRegistration";
import type { AppDatabase, UserRole } from "../db/types";
import type { AuthenticatedRequest } from "../http/requestTypes";

type Dependencies = {
  appDb: Pick<AppDatabase, "managePaidBooking" | "reviewPaidProof">;
  requireRoles: (roles: UserRole[]) => RequestHandler;
  paidSettingsScope: RequestHandler;
  readObjectBody: (req: Request) => Record<string, unknown>;
};

export function registerPaidBookingMutationRoutes(app: Application, {
  appDb, requireRoles, paidSettingsScope, readObjectBody,
}: Dependencies) {
  app.post("/api/events/:eventId/paid-registration/bookings/:id/manage",
    requireRoles(["owner", "admin"]), paidSettingsScope, async (req: AuthenticatedRequest, res) => {
      const body = readObjectBody(req);
      const action = String(body.action || "");
      const key = req.get("Idempotency-Key")?.trim() || "";
      if (!["extend","cancel","reinstate","refund","credit","correct_price","payment_notice","apply_coupon","flag_price","clear_price_flag","set_attendee_phone","revoke_slip","correct_slip_amount","edit_registration_answer","set_registration_field_lock","settle_surplus","adjust_room","correct_slip_date"].includes(action) ||
          !key || key.length > 128 || !Number.isSafeInteger(body.version) ||
          typeof body.reason !== "string" || !body.reason.trim() || body.reason.length > 1000 ||
          (["extend","reinstate","revoke_slip"].includes(action) && (!Number.isSafeInteger(body.hold_minutes) ||
            Number(body.hold_minutes) < 5 || Number(body.hold_minutes) > 43200)) ||
          (["correct_price", "flag_price", "clear_price_flag", "set_attendee_phone"].includes(action) &&
            (typeof body.attendee_id !== "string" || !body.attendee_id.trim() || body.attendee_id.length > 128)) ||
          (["revoke_slip","correct_slip_amount"].includes(action) && (typeof body.attempt_id !== "string" || !body.attempt_id.trim() || body.attempt_id.length>128)) ||
          (action === "correct_slip_amount" && (!Number.isSafeInteger(body.slip_amount_minor)||Number(body.slip_amount_minor)<1||Number(body.slip_amount_minor)>2147483647)) ||
          (action === "set_registration_field_lock" && (typeof body.answer_key!=="string" || typeof body.field_locked!=="boolean" || (body.attendee_id!==undefined&&(typeof body.attendee_id!=="string"||!body.attendee_id||body.attendee_id.length>128)))) ||
          (action === "edit_registration_answer" && (typeof body.answer_key!=="string" || typeof body.answer_value!=="string" || body.answer_value.length>500 || (body.attendee_id!==undefined&&(typeof body.attendee_id!=="string"||!body.attendee_id||body.attendee_id.length>128)))) ||
          (action === "set_attendee_phone" && !isOptionalAttendeePhone(body.attendee_phone)) ||
          (action === "correct_price" && !Number.isSafeInteger(body.unit_minor)) ||
          (action === "apply_coupon" && (typeof body.coupon_code !== "string" || body.coupon_code.length > 64)) ||
          (action === "refund" && (typeof body.refund_reference !== "string" || !body.refund_reference.trim()))) {
        return res.status(400).json({ error: "invalid_admin_action" });
      }
      try {
        const result = await appDb.managePaidBooking({
          eventId:req.eventScope!.eventId,bookingId:req.params.id,organizationId:req.auth!.user.organization_id,
          actorId:req.auth!.user.id,key,version:Number(body.version),
          action:action as "extend"|"cancel"|"reinstate"|"refund"|"credit"|"correct_price"|"payment_notice"|"apply_coupon"|"flag_price"|"clear_price_flag"|"set_attendee_phone"|"revoke_slip"|"correct_slip_amount"|"edit_registration_answer"|"set_registration_field_lock"|"settle_surplus"|"adjust_room"|"correct_slip_date",reason:body.reason.trim(),
          settlementKind:body.settlement_kind as "external"|"refund",
          settlementMinor:typeof body.settlement_minor==="number"?body.settlement_minor:undefined,
          holdMinutes:body.hold_minutes == null ? undefined : Number(body.hold_minutes),
          attemptId:typeof body.attempt_id === "string" ? body.attempt_id : undefined,
          answerKey:body.answer_key as import("../paidSeminarFields").PaidSeminarKey,
          answerValue:typeof body.answer_value==="string"?body.answer_value:undefined,
          fieldLocked:typeof body.field_locked==="boolean"?body.field_locked:undefined,
          slipTransferMs:typeof body.slip_transfer_ms==="number"?body.slip_transfer_ms:undefined,
          slipAmountMinor:typeof body.slip_amount_minor === "number" ? body.slip_amount_minor : undefined,
          attendeeId: typeof body.attendee_id === "string" ? body.attendee_id : undefined,
          attendeePhone: typeof body.attendee_phone === "string" ? body.attendee_phone : undefined,
          unitMinor: typeof body.unit_minor === "number" ? body.unit_minor : undefined,
          couponCode: typeof body.coupon_code === "string" ? body.coupon_code : undefined,
          refundReference:typeof body.refund_reference === "string" ? body.refund_reference : undefined,
        });
        return res.set("Cache-Control","private, no-store").json(result);
      } catch (error) {
        if (error instanceof PaidBookingError) return res.status(
          error.code === "booking_not_found" || error.code === "event_not_found" ? 404 :
          error.code === "invalid_admin_action" ? 400 : 409,
        ).json({ error:error.code });
        if (/unique/i.test(String((error as Error).message))) return res.status(409).json({ error:"duplicate_refund_reference" });
        return res.status(500).json({ error:"booking_management_unavailable" });
      }
    },
  );

  app.post("/api/events/:eventId/paid-registration/bookings/:id/review",
    requireRoles(["owner", "admin"]), paidSettingsScope, async (req: AuthenticatedRequest, res) => {
      const body = readObjectBody(req);
      const key = req.get("Idempotency-Key")?.trim() || "";
      const { decision, version, attempt_id, reason, confirm_early_transfer, balance_amount_minor } = body;
      const observed = body.observed as Record<string, unknown> | undefined;
      if(body.verified_transfer_dates!=null&&(typeof body.verified_transfer_dates!=="object"||Array.isArray(body.verified_transfer_dates)))return res.status(400).json({error:"invalid_transfer_date"});
      const invalidObservation = observed == null ? !attempt_id : (
        observed.currency !== "THB" || typeof observed.reference !== "string" ||
        typeof observed.receiver_id !== "string" || typeof observed.paid_at !== "string" ||
        !Number.isSafeInteger(observed.amount_minor)
      );
      if (!key || key.length > 128 || (decision !== "approve" && decision !== "reject" && decision !== "flag" && decision !== "apply_supporting") ||
          !Number.isSafeInteger(version) || Number(version) < 1 ||
          (confirm_early_transfer != null && typeof confirm_early_transfer !== "boolean") ||
          (attempt_id == null ? decision !== "approve" : typeof attempt_id !== "string" || !attempt_id || attempt_id.length > 128) ||
          typeof reason !== "string" || !reason.trim() || reason.length > 1000 ||
          (decision === "approve" && invalidObservation) ||
          (decision === "apply_supporting" && (observed != null || !Number.isSafeInteger(balance_amount_minor) || Number(balance_amount_minor) <= 0))) {
        return res.status(400).json({ error: "invalid_review" });
      }
      try {
        const result = await appDb.reviewPaidProof({
          eventId: req.eventScope!.eventId, bookingId: req.params.id, attemptId: typeof attempt_id === "string" ? attempt_id : undefined,
          organizationId: req.auth!.user.organization_id, reviewerId: req.auth!.user.id,
          key, version: Number(version), decision, reason: reason.trim(),
          verifiedTransferDates:body.verified_transfer_dates as Record<string,number>|undefined,
          verifiedAmountMinor: body.verified_amount_minor as number | undefined,
          balanceAmountMinor: decision === "apply_supporting" ? Number(balance_amount_minor) : undefined, confirmEarlyTransfer: confirm_early_transfer === true,
          observed: decision === "approve" && observed ? {
            amountMinor: Number(observed.amount_minor), transferMs: Date.parse(String(observed.paid_at)),
            reference: String(observed.reference), receiverNamespace: String(observed.receiver_id),
          } : undefined,
        });
        return res.set("Cache-Control", "private, no-store").json(result);
      } catch (error) {
        if (error instanceof PaidBookingError) {
          const missing = ["event_not_found", "booking_not_found", "attempt_not_found"].includes(error.code);
          return res.status(missing ? 404 : error.code === "invalid_review" ? 400 : 409).json({ error: error.code });
        }
        return res.status(500).json({ error: "review_unavailable" });
      }
    },
  );
}
