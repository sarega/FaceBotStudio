import type { ImageAttachment } from "../types";

export type ChatPart = {
  text?: string;
  image?: {
    id?: string;
    kind?: "image";
    url?: string;
    absolute_url?: string;
    mime_type?: string;
    name?: string;
    size_bytes?: number;
  };
  functionCall?: any;
  functionResponse?: any;
};

const CSRF_COOKIE_NAME = "fbs_csrf";
const CSRF_HEADER_NAME = "x-csrf-token";

function readCookieValue(name: string) {
  if (typeof document === "undefined") return "";
  const prefix = `${name}=`;
  const segments = document.cookie ? document.cookie.split(";") : [];
  for (const segment of segments) {
    const trimmed = segment.trim();
    if (!trimmed.startsWith(prefix)) continue;
    const rawValue = trimmed.slice(prefix.length);
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue;
    }
  }
  return "";
}

function buildJsonPostHeaders() {
  const headers = new Headers({ "Content-Type": "application/json" });
  const csrfToken = readCookieValue(CSRF_COOKIE_NAME);
  if (csrfToken) {
    headers.set(CSRF_HEADER_NAME, csrfToken);
  }
  return headers;
}

type ChatHistoryMessage = {
  role: "user" | "model";
  parts: ChatPart[];
};

type ChatResponse = {
  candidates: Array<{
    content: {
      parts: ChatPart[];
    };
  }>;
  functionCalls?: Array<{
    name: string;
    args: Record<string, unknown>;
  }>;
};

type AdminAgentAction = {
  name: string;
  args: Record<string, unknown>;
  source?: "llm" | "rule";
};

export type AdminAgentImageAttachment = {
  id: string;
  kind: "image";
  url: string;
  absolute_url?: string;
  mime_type?: string;
  name?: string;
  size_bytes?: number;
};

export type AdminAgentResponse = {
  reply: string;
  action: AdminAgentAction | null;
  event_id?: string;
  result?: Record<string, unknown> | null;
  meta?: {
    model?: string;
    provider?: string;
    usage?: {
      prompt_tokens: number;
      completion_tokens: number;
      total_tokens: number;
      estimated_cost_usd: number | null;
    };
  };
};

export async function getChatResponse(
  message: string,
  settings: any,
  history: ChatHistoryMessage[],
  eventId?: string,
  attachments: ImageAttachment[] = [],
): Promise<ChatResponse> {
  const res = await fetch("/api/llm/chat", {
    method: "POST",
    headers: buildJsonPostHeaders(),
    body: JSON.stringify({ message, settings, history, event_id: eventId, attachments }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = data && typeof data === "object" && "error" in data && typeof (data as any).error === "string"
      ? (data as any).error
      : `LLM request failed (${res.status})`;
    throw new Error(message);
  }

  return data as ChatResponse;
}

async function readAdminAgentProgress(res: Response, onProgress?: (stage: string) => void) {
  if (!res.headers.get("content-type")?.includes("application/x-ndjson")) {
    return res.json().catch(() => ({}));
  }
  const reader = res.body?.getReader();
  if (!reader) throw new Error("ไม่ได้รับผลจาก Admin Agent");
  const decoder = new TextDecoder();
  let pending = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      if (done && pending.trim()) lines.push(pending);
      for (const raw of lines) {
        if (!raw.trim()) continue;
        const frame = JSON.parse(raw);
        if (frame.type === "progress" && typeof frame.stage === "string") onProgress?.(frame.stage);
        if (frame.type === "result") return frame.payload;
      }
      if (done) break;
    }
    throw new Error("การเชื่อมต่อกับ Admin Agent สิ้นสุดก่อนส่งผล");
  } finally {
    reader.releaseLock();
  }
}

export async function getAdminAgentResponse(
  message: string,
  settings: any,
  history: ChatHistoryMessage[],
  eventId?: string,
  attachments: AdminAgentImageAttachment[] = [],
  onProgress?: (stage: string) => void,
): Promise<AdminAgentResponse> {
  const headers = buildJsonPostHeaders();
  if (onProgress) headers.set("Accept", "application/x-ndjson, application/json");
  const res = await fetch("/api/admin-agent/chat", {
    method: "POST",
    headers,
    body: JSON.stringify({ message, settings, history, event_id: eventId, attachments }),
  });

  const data = await readAdminAgentProgress(res, onProgress);
  if (!res.ok || typeof data?.error === "string") {
    const message = typeof data?.error === "string" && data.error.trim()
      ? data.error
      : `Admin Agent request failed (${res.status})`;
    throw new Error(message);
  }

  return {
    reply: typeof data?.reply === "string" ? data.reply : "",
    action: data?.action && typeof data.action === "object"
      ? {
          name: String((data.action as Record<string, unknown>).name || ""),
          args: ((data.action as Record<string, unknown>).args as Record<string, unknown>) || {},
          source: (data.action as Record<string, unknown>).source === "rule" ? "rule" : "llm",
        }
      : null,
    event_id: typeof data?.event_id === "string" ? data.event_id : undefined,
    result: data?.result && typeof data.result === "object" ? data.result as Record<string, unknown> : null,
    meta: data?.meta && typeof data.meta === "object" ? data.meta as AdminAgentResponse["meta"] : undefined,
  };
}
