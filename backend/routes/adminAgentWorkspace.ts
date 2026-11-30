import type { Application, RequestHandler } from "express";
import { isEventScopedUser } from "../../src/lib/staffRoles";
import type { AppDatabase, UserRole } from "../db/types";
import type { AuthenticatedRequest } from "../http/requestTypes";

type Dependencies = {
  appDb: Pick<AppDatabase, "listUserEventIds">;
  requireRoles: (roles: UserRole[]) => RequestHandler;
  adminAgentRateLimit: RequestHandler;
  clearAdminAgentSharedHistory: (scope: string) => void;
  recordAudit: (req: AuthenticatedRequest, action: string, type: string, id: string, metadata: Record<string, unknown>) => Promise<void>;
  normalizeOptionalText: (value: unknown) => string;
  getRequestOrganizationId: (req: AuthenticatedRequest) => string;
  buildAdminAgentDashboard: (eventId: string, organizationId: string, allowedEventIds?: string[]) => Promise<unknown>;
};

export function registerAdminAgentWorkspaceRoutes(app: Application, {
  appDb, requireRoles, adminAgentRateLimit, clearAdminAgentSharedHistory, recordAudit,
  normalizeOptionalText, getRequestOrganizationId, buildAdminAgentDashboard,
}: Dependencies) {
  app.post("/api/admin-agent/history/reset", requireRoles(["owner", "admin", "operator"]), adminAgentRateLimit, async (req: AuthenticatedRequest, res) => {
    try {
      clearAdminAgentSharedHistory(`ui:${req.auth?.user.id || "anonymous"}`);
      await recordAudit(req, "admin_agent.history_reset", "workspace", "admin_agent", {
        source: "ui",
      });
      return res.json({ status: "ok" });
    } catch (error) {
      console.error("Admin agent history reset error:", error);
      return res.status(500).json({ error: "Failed to reset admin agent history" });
    }
  });

  app.get(
    "/api/admin-agent/dashboard",
    requireRoles(["owner", "admin", "operator"]),
    async (req: AuthenticatedRequest, res) => {
      try {
        const selectedEventId = normalizeOptionalText(req.query?.event_id);
        const allowedEventIds = req.auth?.user && isEventScopedUser(req.auth.user)
          ? req.rolePreview?.assignedEventIds ?? await appDb.listUserEventIds(req.auth.user.id)
          : undefined;
        const dashboard = await buildAdminAgentDashboard(selectedEventId, getRequestOrganizationId(req), allowedEventIds);
        return res.json(dashboard);
      } catch (error) {
        console.error("Admin agent dashboard error:", error);
        return res.status(500).json({ error: "Failed to fetch admin agent dashboard" });
      }
    },
  );
}
