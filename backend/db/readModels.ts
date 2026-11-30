import type { LlmUsageModelSummaryRow, LlmUsageTotalsRow } from "./types";

export function mapLlmUsageTotalsRow(row?: Record<string, unknown>): LlmUsageTotalsRow {
  return {
    request_count: Number(row?.request_count || 0),
    prompt_tokens: Number(row?.prompt_tokens || 0),
    completion_tokens: Number(row?.completion_tokens || 0),
    total_tokens: Number(row?.total_tokens || 0),
    estimated_cost_usd: Number(row?.estimated_cost_usd || 0),
    unknown_cost_count: Number(row?.unknown_cost_count || 0),
    last_used_at: typeof row?.last_used_at === "string" ? row.last_used_at : null,
  };
}

export function mapLlmUsageModelSummaryRow(row: Record<string, unknown>): LlmUsageModelSummaryRow {
  return {
    provider: String(row.provider || "openrouter"),
    model: String(row.model || ""),
    ...mapLlmUsageTotalsRow(row),
  };
}

export function eventModelAssignmentsSql(organizationParameter: "$1" | "?") {
  return `SELECT event.id, event.name, COALESCE(assignment.value, legacy.value, '') AS model
    FROM events AS event
    LEFT JOIN event_settings AS assignment ON assignment.event_id = event.id AND assignment.key = 'llm_model'
    LEFT JOIN settings AS legacy ON legacy.key = 'llm_model'
    WHERE event.organizer_id = ${organizationParameter}
    ORDER BY event.is_default DESC, event.created_at ASC`;
}
