import type { Application, Request, RequestHandler } from "express";
import type { AppDatabase, AuthUserRow } from "../db/types";
import type { AuthenticatedRequest } from "../http/requestTypes";

type Dependencies = {
  appDb: Pick<AppDatabase, "updateUserDisplayName" | "getUserById" | "getUserPreferences" | "upsertUserPreferences">;
  requireAuth: RequestHandler;
  readObjectBody: (req: Request) => Record<string, unknown>;
  toPublicAuthUser: (user: AuthUserRow) => unknown;
  recordAudit: (req: AuthenticatedRequest, action: string, type: string, id: string, metadata?: Record<string, unknown>) => Promise<void>;
};

export function registerStaffProfileRoutes(app: Application, {
  appDb, requireAuth, readObjectBody, toPublicAuthUser, recordAudit,
}: Dependencies) {
  app.get("/api/auth/me", async (req: AuthenticatedRequest, res) => {
    if (!req.auth?.user) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    return res.json({ user: toPublicAuthUser(req.auth.user) });
  });

  app.patch("/api/auth/profile", requireAuth, async (req: AuthenticatedRequest, res) => {
    const body = readObjectBody(req);
    const displayName = typeof body.display_name === "string" ? body.display_name.trim() : "";
    if (!displayName || displayName.length > 120 || /[\u0000-\u001f\u007f]/.test(displayName)) {
      return res.status(400).json({ error: "Enter a valid display name between 1 and 120 characters" });
    }
    const userId = req.auth!.user.id;
    try {
      if (!(await appDb.updateUserDisplayName(userId, displayName))) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const user = await appDb.getUserById(userId);
      if (!user?.is_active) return res.status(401).json({ error: "Not authenticated" });
      await recordAudit(req, "auth.profile_updated", "user", userId)
        .catch(() => console.error("Could not audit staff profile update"));
      return res.json({ user: toPublicAuthUser(user) });
    } catch {
      console.error("Could not update staff profile");
      return res.status(500).json({ error: "Failed to update profile" });
    }
  });

  app.get("/api/auth/preferences", requireAuth, async (req: AuthenticatedRequest, res) => {
    const preferences = await appDb.getUserPreferences(req.auth!.user.id);
    return res.json(preferences || {
      user_id: req.auth!.user.id,
      language: "th",
      timezone: "Asia/Bangkok",
      updated_at: null,
    });
  });

  app.post("/api/auth/preferences", requireAuth, async (req: AuthenticatedRequest, res) => {
    const body = readObjectBody(req);
    const language = body.language === "en" ? "en" : body.language === "th" ? "th" : "";
    const timezone = String(body.timezone || "").trim();
    if (!language) return res.status(400).json({ error: "Language must be th or en" });
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format(new Date());
    } catch {
      return res.status(400).json({ error: "Enter a valid IANA time zone, for example Asia/Bangkok" });
    }
    const preferences = await appDb.upsertUserPreferences(req.auth!.user.id, { language, timezone });
    await recordAudit(req, "auth.preferences_updated", "user", req.auth!.user.id, { language, timezone });
    return res.json(preferences);
  });
}
