import type { Request } from "express";
import type { AuthUserRow, CustomerAccountRow } from "../db/types";

type AuthContext = {
  sessionId: string;
  tokenHash: string;
  user: AuthUserRow;
};

type CustomerAuthContext = {
  sessionId: string;
  tokenHash: string;
  account: CustomerAccountRow;
};

export type CheckinAccessContext = {
  sessionId: string;
  checkinSessionId: string;
  tokenHash: string;
  eventId: string;
  label: string;
  expiresAt: string;
  lastUsedAt: string | null;
};

type EventScopeSource = "query" | "body" | "params" | "default" | "checkin_access";

export type EventScopeContext = {
  eventId: string;
  source: EventScopeSource;
};

export type ValidationIssue = {
  field: string;
  message: string;
};

export type EventScopeOptions = {
  queryKey?: string | null;
  bodyKey?: string | null;
  paramKey?: string | null;
  allowDefault?: boolean;
  allowCheckinAccess?: boolean;
  allowLogistics?: boolean;
};

export type AuthenticatedRequest = Request & {
  auth?: AuthContext;
  rolePreview?: { assignedEventIds: string[] };
  staffLogin?: { password: string; user?: AuthUserRow };
  customer?: CustomerAuthContext;
  checkinAccess?: CheckinAccessContext;
  eventScope?: EventScopeContext;
};

export type RawBodyRequest = Request & {
  rawBody?: Buffer;
};
