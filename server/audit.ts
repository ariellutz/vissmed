import type { Request } from "express";
import { db } from "./db/drizzle";
import { auditLogs } from "@shared/schema";
import { and, eq, gte, lte, desc, sql, ilike } from "drizzle-orm";

export type AuditAction =
  | "LOGIN"
  | "LOGOUT"
  | "LOGIN_FAILED"
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "VIEW"
  | "EXPORT"
  | "SUSPICIOUS_ACCESS";

export type AuditEntity =
  | "users"
  | "team_members"
  | "clients"
  | "appointments"
  | "attendance_records"
  | "patient_notes"
  | "medical_documents"
  | "cash_register_sessions"
  | "cash_register_transactions"
  | "patient_credits"
  | "convenios"
  | "clinics"
  | "doctor_signatures"
  | "signed_documents"
  | "whatsapp_api_config"
  | "payment_method_fees"
  | "app_settings"
  | "nfse_emissions"
  | "session";

interface AuditEntry {
  clinicId?: string | null;
  userId?: string | null;
  userName?: string | null;
  userRole?: string | null;
  action: AuditAction;
  entity: AuditEntity;
  entityId?: string | null;
  oldData?: Record<string, any> | null;
  newData?: Record<string, any> | null;
  ip?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, any> | null;
}

const SENSITIVE_FIELDS = new Set([
  "password",
  "signatureData",
  "fileData",
  "accessToken",
  "key",
  "aiConsultationToken",
  "aiPsychologyToken",
  "defaultAiConsultationToken",
  "defaultAiPsychologyToken",
  "focusNfeToken",
  "defaultFocusNfeToken",
]);

function sanitizeData(data: Record<string, any> | null | undefined): Record<string, any> | null {
  if (!data) return null;
  const sanitized: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
    if (SENSITIVE_FIELDS.has(key)) {
      sanitized[key] = value ? "[REDACTED]" : null;
    } else if (value && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date)) {
      sanitized[key] = sanitizeData(value);
    } else if (Array.isArray(value)) {
      sanitized[key] = value.map((item) =>
        item && typeof item === "object" && !(item instanceof Date) ? sanitizeData(item) : item
      );
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

function computeDiff(
  oldData: Record<string, any> | null | undefined,
  newData: Record<string, any> | null | undefined
): { oldData: Record<string, any> | null; newData: Record<string, any> | null } {
  if (!oldData || !newData) {
    return { oldData: sanitizeData(oldData), newData: sanitizeData(newData) };
  }

  const changedOld: Record<string, any> = {};
  const changedNew: Record<string, any> = {};

  const allKeys = new Set([...Object.keys(oldData), ...Object.keys(newData)]);
  for (const key of allKeys) {
    const oldVal = oldData[key];
    const newVal = newData[key];
    if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      changedOld[key] = SENSITIVE_FIELDS.has(key) && oldVal ? "[REDACTED]" : oldVal;
      changedNew[key] = SENSITIVE_FIELDS.has(key) && newVal ? "[REDACTED]" : newVal;
    }
  }

  if (Object.keys(changedOld).length === 0) return { oldData: null, newData: null };
  return { oldData: changedOld, newData: changedNew };
}

function extractRequestInfo(req: Request): { ip: string | null; userAgent: string | null; clinicId: string | null; userId: string | null; userName: string | null; userRole: string | null } {
  return {
    ip: (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.ip || null,
    userAgent: (req.headers["user-agent"] as string) || null,
    clinicId: req.session?.user?.clinicId || null,
    userId: req.session?.user?.id || null,
    userName: req.session?.user?.name || null,
    userRole: req.session?.user?.role || null,
  };
}

export function audit(req: Request, action: AuditAction, entity: AuditEntity, entityId?: string | null, options?: {
  oldData?: Record<string, any> | null;
  newData?: Record<string, any> | null;
  metadata?: Record<string, any> | null;
  clinicId?: string | null;
  userId?: string | null;
  userName?: string | null;
  userRole?: string | null;
}): void {
  const reqInfo = extractRequestInfo(req);
  const { oldData, newData } = action === "UPDATE"
    ? computeDiff(options?.oldData, options?.newData)
    : { oldData: sanitizeData(options?.oldData), newData: sanitizeData(options?.newData) };

  const entry: AuditEntry = {
    clinicId: options?.clinicId ?? reqInfo.clinicId,
    userId: options?.userId ?? reqInfo.userId,
    userName: options?.userName ?? reqInfo.userName,
    userRole: options?.userRole ?? reqInfo.userRole,
    action,
    entity,
    entityId: entityId || null,
    oldData,
    newData,
    ip: reqInfo.ip,
    userAgent: reqInfo.userAgent,
    metadata: options?.metadata || null,
  };

  setImmediate(() => {
    writeAuditLog(entry).catch((err) => {
      console.error("[audit] Failed to write audit log:", err.message);
    });
  });
}

async function writeAuditLog(entry: AuditEntry): Promise<void> {
  await db.insert(auditLogs).values({
    clinicId: entry.clinicId,
    userId: entry.userId,
    userName: entry.userName,
    userRole: entry.userRole,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId,
    oldData: entry.oldData,
    newData: entry.newData,
    ip: entry.ip,
    userAgent: entry.userAgent,
    metadata: entry.metadata,
  });
}

export function auditSuspiciousAccess(
  req: Request,
  entity: string,
  entityId: string,
  reason: string
): void {
  const reqInfo = extractRequestInfo(req);
  setImmediate(async () => {
    try {
      await db.insert(auditLogs).values({
        clinicId: reqInfo.clinicId,
        userId: reqInfo.userId,
        userName: reqInfo.userName,
        userRole: reqInfo.userRole,
        action: "SUSPICIOUS_ACCESS",
        entity,
        entityId,
        ip: reqInfo.ip,
        userAgent: reqInfo.userAgent,
        metadata: {
          reason,
          path: req.originalUrl,
          method: req.method,
        },
      });

      const recentAttempts = await db
        .select({ count: sql<number>`count(*)` })
        .from(auditLogs)
        .where(
          and(
            eq(auditLogs.action, "SUSPICIOUS_ACCESS"),
            eq(auditLogs.userId, reqInfo.userId!),
            gte(auditLogs.createdAt, sql`NOW() - INTERVAL '5 minutes'`)
          )
        );

      const count = Number(recentAttempts[0]?.count || 0);
      if (count > 10) {
        console.warn(
          `[SECURITY] Possível ataque IDOR: user=${reqInfo.userId} clinic=${reqInfo.clinicId} — ${count} tentativas em 5min`
        );
      }
    } catch (err: any) {
      console.error("[audit] Failed to write suspicious access log:", err.message);
    }
  });
}

export interface AuditQueryParams {
  clinicId?: string;
  userId?: string;
  entity?: string;
  action?: string;
  entityId?: string;
  startDate?: Date;
  endDate?: Date;
  search?: string;
  limit?: number;
  offset?: number;
}

export async function queryAuditLogs(params: AuditQueryParams) {
  const conditions: any[] = [];
  if (params.clinicId) conditions.push(eq(auditLogs.clinicId, params.clinicId));

  if (params.userId) conditions.push(eq(auditLogs.userId, params.userId));
  if (params.entity) conditions.push(eq(auditLogs.entity, params.entity));
  if (params.action) conditions.push(eq(auditLogs.action, params.action));
  if (params.entityId) conditions.push(eq(auditLogs.entityId, params.entityId));
  if (params.startDate) conditions.push(gte(auditLogs.createdAt, params.startDate));
  if (params.endDate) {
    const end = new Date(params.endDate);
    end.setHours(23, 59, 59, 999);
    conditions.push(lte(auditLogs.createdAt, end));
  }
  if (params.search) conditions.push(ilike(auditLogs.userName, `%${params.search}%`));

  const limit = Math.min(params.limit || 50, 200);
  const offset = params.offset || 0;

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [logs, countResult] = await Promise.all([
    db
      .select()
      .from(auditLogs)
      .where(whereClause)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(auditLogs)
      .where(whereClause),
  ]);

  return {
    logs,
    total: Number(countResult[0]?.count || 0),
    limit,
    offset,
  };
}
