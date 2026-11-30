import type { Application, RequestHandler } from "express";
import { ALLOWED_CHANNEL_PLATFORMS, CHANNEL_PLATFORM_DEFINITIONS } from "../channelPlatforms";
import type { AppDatabase, ChannelAccountRow, ChannelPlatform, EventRow, UserRole } from "../db/types";
import type { AuthenticatedRequest } from "../http/requestTypes";

type Dependencies = {
  appDb: Pick<AppDatabase, "getEventById" | "listChannelAccounts">;
  requireAuth: RequestHandler;
  requireRoles: (roles: UserRole[]) => RequestHandler;
  getRequestOrganizationId: (req: AuthenticatedRequest) => string;
  getEventOrganizationId: (event: EventRow) => string;
  channelBelongsToOrganization: (channel: ChannelAccountRow, organizationId: string) => boolean;
  serializeChannelAccount: (channel: ChannelAccountRow) => unknown;
  normalizeOptionalText: (value: unknown) => string;
  recordAudit: (req: AuthenticatedRequest, action: string, type: string, id: string, metadata: Record<string, unknown>) => Promise<void>;
  defaultOrganizationId: string;
};

export function registerChannelCatalogRoutes(app: Application, {
  appDb, requireAuth, requireRoles, getRequestOrganizationId, getEventOrganizationId, channelBelongsToOrganization,
  serializeChannelAccount, normalizeOptionalText, recordAudit, defaultOrganizationId,
}: Dependencies) {
  app.get("/api/channels", requireRoles(["owner", "admin"]), async (req: AuthenticatedRequest, res) => {
    try {
      const platform = typeof req.query.platform === "string" ? req.query.platform.trim() as ChannelPlatform : undefined;
      if (platform && !ALLOWED_CHANNEL_PLATFORMS.includes(platform)) {
        return res.status(400).json({ error: "Invalid channel platform" });
      }
      const eventId = typeof req.query.event_id === "string" ? req.query.event_id.trim() : "";
      const event = eventId ? await appDb.getEventById(eventId) : undefined;
      if (eventId && !event) {
        return res.status(404).json({ error: "Event not found" });
      }
      const organizationId = getRequestOrganizationId(req);
      if (event && getEventOrganizationId(event) !== organizationId) {
        return res.status(404).json({ error: "Event not found" });
      }
      const channels = await appDb.listChannelAccounts(platform);
      const visibleChannels = channels.filter((channel) => channelBelongsToOrganization(channel, organizationId));
      return res.json(visibleChannels.map(serializeChannelAccount));
    } catch (error) {
      console.error("Failed to fetch channels:", error);
      return res.status(500).json({ error: "Failed to fetch channels" });
    }
  });

  app.get(
    "/api/channels/:id/access-token",
    requireRoles(["owner", "admin"]),
    async (req: AuthenticatedRequest, res) => {
      try {
        const channelId = String(req.params.id || "").trim();
        const channel = (await appDb.listChannelAccounts()).find((item) => item.id === channelId);
        if (!channel) {
          return res.status(404).json({ error: "Channel not found" });
        }
        const userOrganizerId = normalizeOptionalText(req.auth?.user.organization_id) || defaultOrganizationId;
        const channelOrganizerId = normalizeOptionalText(channel.organizer_id) || defaultOrganizationId;
        if (channelOrganizerId !== userOrganizerId) {
          return res.status(404).json({ error: "Channel not found" });
        }

        res.setHeader("Cache-Control", "no-store");
        await recordAudit(req, "channel.access_token_viewed", "channel", channel.id, {
          platform: channel.platform,
          external_id: channel.external_id,
        });
        return res.json({ access_token: channel.access_token || "" });
      } catch (error) {
        console.error("Failed to reveal channel access token:", error);
        return res.status(500).json({ error: "Failed to reveal channel access token" });
      }
    },
  );

  app.get("/api/channel-platforms", requireAuth, async (_req, res) => {
    try {
      return res.json(ALLOWED_CHANNEL_PLATFORMS.map((platform) => CHANNEL_PLATFORM_DEFINITIONS[platform]));
    } catch (error) {
      console.error("Failed to fetch channel platform definitions:", error);
      return res.status(500).json({ error: "Failed to fetch channel platform definitions" });
    }
  });
}
