import type { Application, RequestHandler, Request } from "express";
import { isEventScopedUser } from "../../src/lib/staffRoles";
import { dedicatedModel, globalModelKeys, validateOpenRouterModel } from "../ai/modelAssignments";
import { openRouterHeaders } from "../ai/openRouter";
import type { createOpenRouterAccountReader } from "../ai/openRouterAccount";
import type { AppDatabase, UserRole } from "../db/types";
import { getEmbeddingModelName } from "../documents";
import type { AuthenticatedRequest, EventScopeOptions } from "../http/requestTypes";
import { fetchWithTimeout } from "../runtime/fetchWithTimeout";

type Dependencies = {
  appDb: Pick<AppDatabase, "getSettingsMap" | "getSettingValue" | "getLlmUsageSummary" | "getLlmUsageDetails" | "listEvents" | "listUsers" | "getEventById" | "upsertSettings">;
  requireAuth: RequestHandler;
  requireRoles: (roles: UserRole[]) => RequestHandler;
  requireEventScope: (options?: EventScopeOptions) => RequestHandler;
  llmModelsRateLimit: RequestHandler;
  getRequestedEventId: (req: AuthenticatedRequest) => string;
  readObjectBody: (req: Request) => Record<string, unknown>;
  recordAudit: (req: AuthenticatedRequest, action: string, type: string, id: string, metadata: Record<string, unknown>) => Promise<void>;
  organizationId: string;
  defaultModel: string;
  readOpenRouterAccount: ReturnType<typeof createOpenRouterAccountReader>;
};

export function registerAiManagementRoutes(app: Application, {
  appDb, requireAuth, requireRoles, requireEventScope, llmModelsRateLimit,
  getRequestedEventId, readObjectBody, recordAudit, organizationId, defaultModel, readOpenRouterAccount,
}: Dependencies) {
  let modelModalities = new Map<string, readonly string[]>();

  async function canManagePlatformAI(req: AuthenticatedRequest) {
    const user=req.auth?.user;
    if(!user||user.organization_id!==organizationId)return false;
    if(user.role==="owner")return true;
    if(user.role!=="admin"||isEventScopedUser(user))return false;
    try {const ids=JSON.parse(await appDb.getSettingValue("ai_management_admin_ids")||"[]");return Array.isArray(ids)&&ids.includes(user.id);}catch{return false;}
  }
  app.get("/api/ai-management/access",requireAuth,async(req:AuthenticatedRequest,res)=>{
    res.set("Cache-Control","no-store").json({allowed:await canManagePlatformAI(req)});
  });
  app.get("/api/ai-management",requireAuth,async(req:AuthenticatedRequest,res)=>{
    if(!await canManagePlatformAI(req))return res.status(403).json({error:"AI management access denied"});
    try{
      const settings=await appDb.getSettingsMap();
      const [usage,details]=await Promise.all([appDb.getLlmUsageSummary(organizationId),appDb.getLlmUsageDetails(organizationId)]);
      const owner=req.auth!.user.role==="owner";
      const events=await Promise.all((await appDb.listEvents(organizationId)).map(async e=>({id:e.id,name:e.name,model:await appDb.getSettingValue("llm_model",e.id)||""})));
      const admins=owner?(await appDb.listUsers()).filter(u=>u.organization_id===organizationId&&u.role==="admin"&&u.is_active&&!isEventScopedUser(u)).map(u=>({id:u.id,name:u.display_name||u.username})): [];
      let grants:string[]=[];try{grants=JSON.parse(await appDb.getSettingValue("ai_management_admin_ids")||"[]");}catch{}
      const slipModel = await appDb.getSettingValue("ai_slip_model");
      const translationModel = await appDb.getSettingValue("ai_translation_model");
      return res.set("Cache-Control", "no-store").json({
        configured: !!process.env.OPENROUTER_API_KEY,
        usage, details, owner, admins, events,
        grants: owner ? grants : [],
        models: {
          global_llm_model: dedicatedModel(settings.global_llm_model, undefined, defaultModel),
          admin_agent_model: settings.admin_agent_model || "",
          slip_model: slipModel || "",
          translation_model: translationModel || "",
        },
        defaults: {
          slip_model: dedicatedModel("", process.env.PAID_SLIP_VISION_MODEL, defaultModel),
          translation_model: dedicatedModel("", process.env.EVENT_TRANSLATION_MODEL, defaultModel),
          embedding_model: getEmbeddingModelName(),
        },
      });
    }catch{return res.status(500).json({error:"AI management unavailable"});}
  });
  app.get("/api/ai-management/balance",requireAuth,async(req:AuthenticatedRequest,res)=>{
    if(!await canManagePlatformAI(req))return res.status(403).json({error:"AI management access denied"});
    const { account, key } = await readOpenRouterAccount();
    if (!account && !key) return res.status(502).json({ error: "Provider account and key data unavailable" });
    return res.set("Cache-Control", "no-store").json({ ...account, account, key });
  });
  app.post("/api/ai-management",requireAuth,async(req:AuthenticatedRequest,res)=>{
    if(!await canManagePlatformAI(req))return res.status(403).json({error:"AI management access denied"});
    try{
      const body=readObjectBody(req);
      const updates:Record<string,string>={};
      for (const key of globalModelKeys) {
        if (body[key] === undefined) continue;
        const model = validateOpenRouterModel(body[key], key !== "global_llm_model", key === "ai_slip_model" ? "image" : "text", modelModalities);
        if (model === null) return res.status(400).json({ error: "Invalid model assignment", field: key });
        updates[key] = model;
      }
      if(body.grants!==undefined){
        if(req.auth!.user.role!=="owner")return res.status(403).json({error:"Owner required"});
        const ids=body.grants;
        const allowed=new Set((await appDb.listUsers()).filter(u=>u.organization_id===organizationId&&u.role==="admin"&&u.is_active&&!isEventScopedUser(u)).map(u=>u.id));
        if(!Array.isArray(ids)||ids.some(id=>typeof id!=="string"||!allowed.has(id)))return res.status(400).json({error:"Invalid admin grant"});
        updates.ai_management_admin_ids=JSON.stringify([...new Set(ids)]);
      }
      if(body.event_model!==undefined){
        const item=body.event_model as {id?:unknown;model?:unknown};
        const model = validateOpenRouterModel(item?.model, true, "text", modelModalities);
        if (!item || typeof item.id !== "string" || model === null) return res.status(400).json({ error: "Invalid event model" });
        const event=await appDb.getEventById(item.id);
        if(!event||event.organizer_id!==organizationId)return res.status(404).json({error:"Event not found"});
        await appDb.upsertSettings({ llm_model: model }, item.id);
        await recordAudit(req,"ai_management.event_model_updated","event",item.id,{ model });
      }
      await appDb.upsertSettings(updates);
      await recordAudit(req,"ai_management.updated","settings","ai_management",{keys:Object.keys(updates)});
      return res.json({status:"ok"});
    }catch{return res.status(500).json({error:"Could not save AI settings"});}
  });
  app.get("/api/llm/models", requireRoles(["owner", "admin", "operator"]), llmModelsRateLimit, async (req, res) => {
    if (!process.env.OPENROUTER_API_KEY) {
      return res.status(400).json({ error: "OPENROUTER_API_KEY is not configured in .env" });
    }

    try {
      const upstream = await fetchWithTimeout("https://openrouter.ai/api/v1/models", {
        headers: openRouterHeaders(),
      });

      const payload = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        return res.status(upstream.status).json({
          error: payload?.error?.message || "Failed to fetch OpenRouter models",
        });
      }

      const rows = Array.isArray(payload?.data) ? payload.data : [];
      modelModalities = new Map(rows
        .filter(row => typeof row?.id === "string" && Array.isArray(row?.architecture?.input_modalities))
        .map(row => [row.id, row.architecture.input_modalities]));
      const models = rows.length
        ? rows
            .map((model: any) => ({
              id: model.id,
              name: model.name || model.id,
              context_length: model.context_length,
              pricing: model.pricing || null,
            }))
            .filter((model: any) => Boolean(model.id))
            .sort((a: any, b: any) => String(a.id).localeCompare(String(b.id)))
        : [];

      res.json(models);
    } catch (error) {
      console.error("OpenRouter models error:", error);
      res.status(500).json({ error: "Failed to fetch OpenRouter models" });
    }
  });

  app.get(
    "/api/llm/usage-summary",
    requireRoles(["owner", "admin"]),
    requireEventScope({ queryKey: "event_id", allowDefault: true, allowCheckinAccess: false }),
    async (req, res) => {
    try {
      const eventId = getRequestedEventId(req);
      if(!await canManagePlatformAI(req as AuthenticatedRequest))return res.status(403).json({error:"AI management access denied"});
      const summary = await appDb.getLlmUsageSummary(organizationId, eventId);
      res.json(summary);
    } catch (error) {
      console.error("LLM usage summary error:", error);
      res.status(500).json({ error: "Failed to fetch LLM usage summary" });
    }
    },
  );
}
