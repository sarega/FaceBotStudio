import { loadRegistrationRosterPage } from "../services/registrationRoster";
import type { Application, Request, RequestHandler } from "express";
import type { AppDatabase, RegistrationStatus, UserRole } from "../db/types";
import type { EventScopeOptions } from "../http/requestTypes";

type Dependencies = {
  appDb: Pick<AppDatabase, "listRegistrations" | "searchRegistrations" | "getRegistrationCountsByEvent">;
  requireRoles: (roles: UserRole[]) => RequestHandler;
  requireEventScope: (options?: EventScopeOptions) => RequestHandler;
  getRequestedEventId: (req: Request) => string;
  normalizeOptionalText: (value: unknown) => string;
  normalizeRegistrationStatusInput: (value: unknown) => RegistrationStatus | null;
  parsePositiveInteger: (value: unknown, fallback: number, max: number) => number;
  parseNonNegativeInteger: (value: unknown, fallback: number, max: number) => number;
  rosterRoles: UserRole[];
};

export function registerRegistrationReadRoutes(app: Application, {
  appDb, requireRoles, requireEventScope, getRequestedEventId, normalizeOptionalText, normalizeRegistrationStatusInput,
  parsePositiveInteger, parseNonNegativeInteger, rosterRoles: REGISTRATION_ROSTER_ROLES,
}: Dependencies) {
  app.get(
    "/api/registrations",
    requireRoles(REGISTRATION_ROSTER_ROLES),
    requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false }),
    async (req, res) => {
    try {
      const eventId = getRequestedEventId(req);
      const search = normalizeOptionalText(req.query?.search || req.query?.q).slice(0, 160);
      const status = normalizeRegistrationStatusInput(req.query?.status);
      const sortBy = String(req.query?.sort_by || "").trim().toLowerCase() === "name" ? "name" : "timestamp";
      const sortDirection = String(req.query?.sort_direction || "").trim().toLowerCase() === "asc" ? "asc" : "desc";
      const pageRequested = req.query?.limit !== undefined || req.query?.offset !== undefined || Boolean(search) || Boolean(status);
      if (pageRequested) {
        const pageSize = parsePositiveInteger(req.query?.limit, 120, 200);
        const offset = parseNonNegativeInteger(req.query?.offset, 0, 5000);
        const { counts, items, hasMore } = await loadRegistrationRosterPage(appDb, {
          eventId, search, pageSize, offset, sortBy, sortDirection, status: status || undefined,
        });
        res.setHeader("X-Registration-Page-Size", String(pageSize));
        res.setHeader("X-Registration-Offset", String(offset));
        res.setHeader("X-Registration-Has-More", String(hasMore));
        res.setHeader("X-Registration-Total", String(counts.total));
        res.setHeader("X-Registration-Registered", String(counts.registered));
        res.setHeader("X-Registration-Cancelled", String(counts.cancelled));
        res.setHeader("X-Registration-Checked-In", String(counts.checked_in));
        return res.json(items);
      }
      const rows = await appDb.listRegistrations(undefined, eventId);
      res.json(rows);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch registrations" });
    }
    },
  );
}
