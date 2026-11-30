import type { Application, RequestHandler, Response } from "express";
import { PaidBookingError } from "../db/paidRegistration";
import type { AppDatabase, UserRole } from "../db/types";
import type { AuthenticatedRequest } from "../http/requestTypes";

type Dependencies = {
  appDb: Pick<AppDatabase, "getAdminNotificationState" | "mutateAdminNotificationState" | "readPaidEventSummary">;
  requireRoles: (roles: UserRole[]) => RequestHandler;
  paidSettingsScope: RequestHandler;
  paidNotificationRoles: UserRole[];
};

export function registerNotificationRoutes(app: Application, {
  appDb, requireRoles, paidSettingsScope, paidNotificationRoles: PAID_NOTIFICATION_ROLES,
}: Dependencies) {
  // Admin inbox acknowledgement is per individual user, organizer and event.
  // Never delete the underlying paid audit events, bookings or proof images.
  app.get("/api/events/:eventId/admin-notifications/state",
    requireRoles(PAID_NOTIFICATION_ROLES),paidSettingsScope,async(req:AuthenticatedRequest,res:Response)=>{
      try{
        const state=await appDb.getAdminNotificationState(
          req.auth!.user.organization_id,req.auth!.user.id,req.eventScope!.eventId);
        return res.set("Cache-Control","private, no-store").json({state});
      }catch(error){
        console.error("Notification state read failed",error);
        return res.status(500).json({error:"notification_state_unavailable"});
      }
    });
  app.post("/api/events/:eventId/admin-notifications/state",
    requireRoles(PAID_NOTIFICATION_ROLES),paidSettingsScope,async(req:AuthenticatedRequest,res:Response)=>{
      const body=req.body??{};
      const actions=["read","read_all","unread","archive","restore","restore_all","delete","restore_deleted","import"];
      const validIds=(value:unknown)=>Array.isArray(value)&&value.length<=2000&&
        value.every(id=>typeof id==="string"&&id.length>0&&id.length<=128);
      if(!actions.includes(body.action)||!validIds(body.ids??[])||
        !validIds(body.archivedIds??[]) ||
        (body.ids?.length??0)+(body.archivedIds?.length??0)>4000 ||
        (body.action!=="import"&&body.archivedIds?.length) ||
        (body.action==="import"&&(!Number.isSafeInteger(body.time)||
          body.time<0||body.time>Date.now()+60000))){
        return res.status(400).json({error:"invalid_notification_operation"});
      }
      try{
        const state=await appDb.mutateAdminNotificationState(
          req.auth!.user.organization_id,req.auth!.user.id,req.eventScope!.eventId,
          {action:body.action,ids:body.ids??[],archivedIds:body.archivedIds??[],
            time:body.action==="import"?body.time:undefined});
        return res.set("Cache-Control","private, no-store").json({state});
      }catch(error){
        console.error("Notification state update failed",error);
        return res.status(500).json({error:"notification_state_update_failed"});
      }
    });

  app.get("/api/events/:eventId/paid-registration/summary",
    requireRoles(PAID_NOTIFICATION_ROLES), paidSettingsScope, async (req: AuthenticatedRequest, res) => {
      try {
        const includeActivity=req.query.activity==="1";
        const limit=Number(req.query.activity_limit??100);
        const offset=Number(req.query.activity_offset??0);
        if(includeActivity && (!Number.isInteger(limit)||limit<1||limit>200||
          !Number.isSafeInteger(offset)||offset<0||offset>1_000_000)){
          return res.status(400).json({error:"invalid_activity_pagination"});
        }
        const summary = await appDb.readPaidEventSummary(req.eventScope!.eventId,
          req.auth!.user.organization_id,includeActivity,
          includeActivity?limit:100,includeActivity?offset:0);
        return res.set("Cache-Control", "private, no-store").json({ summary: summary ?? null });
      } catch (error) {
        if (error instanceof PaidBookingError) return res.status(404).json({ error: "event_not_found" });
        return res.status(500).json({ error: "paid_summary_unavailable" });
      }
    },
  );
}
