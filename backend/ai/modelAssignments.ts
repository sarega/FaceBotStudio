export const globalModelKeys = [
  "global_llm_model", "admin_agent_model", "ai_slip_model", "ai_translation_model",
] as const;

export type GlobalModelKey = typeof globalModelKeys[number];

function modelId(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function chatbotModel(settings: Record<string, unknown>, fallback: string) {
  return modelId(settings.llm_model) || modelId(settings.global_llm_model) || fallback;
}

export function adminAgentModel(settings: Record<string, unknown>, fallback: string) {
  return modelId(settings.admin_agent_model) || chatbotModel(settings, fallback);
}

export function dedicatedModel(value: unknown, environment: unknown, fallback: string) {
  return modelId(value) || modelId(environment) || fallback;
}

export function validateOpenRouterModel(
  value: unknown,
  allowInherit: boolean,
  modality: "text" | "image",
  modelModalities: ReadonlyMap<string, readonly string[]>,
) {
  if (typeof value !== "string" || value.length > 200) return null;
  const model = value.trim();
  if (!model) return allowInherit ? "" : null;
  if (!/^[a-z\d][a-z\d_.-]*\/[a-z\d][a-z\d_.:/-]*$/i.test(model)) return null;
  const modalities = modelModalities.get(model);
  return modalities && !modalities.includes(modality) ? null : model;
}
