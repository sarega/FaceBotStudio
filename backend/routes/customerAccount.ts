import type { Application, Request, RequestHandler } from "express";
import type { AppDatabase, CustomerAccountRow } from "../db/types";
import type { AuthenticatedRequest } from "../http/requestTypes";

type Dependencies = {
  appDb: Pick<AppDatabase, "getCustomerNotificationPreferences" | "updateCustomerNotificationPreferences" | "listCustomerRegistrations" | "listCustomerOrders">;
  requireCustomerAuth: RequestHandler;
  readObjectBody: (req: Request) => Record<string, unknown>;
  recordCustomerAudit: (req: AuthenticatedRequest, action: string, type: string, id: string, customerId: string, metadata?: Record<string, unknown>) => Promise<void>;
  toPublicCustomerAccount: (account: CustomerAccountRow) => unknown;
  serializeCustomerRegistration: (registration: Awaited<ReturnType<AppDatabase["listCustomerRegistrations"]>>[number]) => unknown;
  serializeCustomerOrder: (order: Awaited<ReturnType<AppDatabase["listCustomerOrders"]>>[number]) => unknown;
};

export function registerCustomerAccountRoutes(app: Application, {
  appDb, requireCustomerAuth, readObjectBody, recordCustomerAudit, toPublicCustomerAccount,
  serializeCustomerRegistration, serializeCustomerOrder,
}: Dependencies) {
  app.get("/api/customer/notification-preferences", requireCustomerAuth, async (req: AuthenticatedRequest, res) => {
    const preferences = await appDb.getCustomerNotificationPreferences(req.customer!.account.id);
    return res.json({ preferences });
  });

  app.patch("/api/customer/notification-preferences", requireCustomerAuth, async (req: AuthenticatedRequest, res) => {
    const body = readObjectBody(req);
    const smsMarketing = typeof body.sms_marketing_enabled === "boolean" ? body.sms_marketing_enabled : undefined;
    const smsTransactional = typeof body.sms_transactional_enabled === "boolean" ? body.sms_transactional_enabled : undefined;
    const emailTransactional = typeof body.email_transactional_enabled === "boolean" ? body.email_transactional_enabled : undefined;
    const preferences = await appDb.updateCustomerNotificationPreferences(req.customer!.account.id, {
      email_transactional_enabled: emailTransactional,
      sms_transactional_enabled: smsTransactional,
      sms_marketing_enabled: smsMarketing,
      sms_consent_at: smsTransactional || smsMarketing ? new Date() : undefined,
      sms_opted_out_at: smsTransactional === false || smsMarketing === false ? new Date() : undefined,
    });
    await recordCustomerAudit(req, "customer.notification_preferences_updated", "customer_account", req.customer!.account.id, req.customer!.account.id, { sms_transactional_enabled: preferences.sms_transactional_enabled, sms_marketing_enabled: preferences.sms_marketing_enabled });
    return res.json({ preferences });
  });

  app.get("/api/customer/account/export", requireCustomerAuth, async (req: AuthenticatedRequest, res) => {
    const account = req.customer!.account;
    const registrations = await appDb.listCustomerRegistrations(account.id);
    const orders = await appDb.listCustomerOrders(account.id);
    await recordCustomerAudit(req, "customer.account_exported", "customer_account", account.id, account.id);
    return res.json({ account: toPublicCustomerAccount(account), registrations: registrations.map(serializeCustomerRegistration), orders: orders.map((order) => serializeCustomerOrder(order)) });
  });
}
