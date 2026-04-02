import { db } from "./db/drizzle";
import { auditLogs } from "@shared/schema";
import { eq, gte, and, sql } from "drizzle-orm";
import { logger } from "./logger";

const IS_PRODUCTION = process.env.NODE_ENV === "production";

interface AlertConfig {
  webhookUrl: string | null;
  suspiciousAccessThreshold: number;
  errorRateThreshold: number;
  errorRateWindowMs: number;
  checkIntervalMs: number;
}

const config: AlertConfig = {
  webhookUrl: process.env.ALERT_WEBHOOK_URL || null,
  suspiciousAccessThreshold: 5,
  errorRateThreshold: 50,
  errorRateWindowMs: 60_000,
  checkIntervalMs: 60_000,
};

const errorCounts: { total: number; errors4xx: number; errors5xx: number; windowStart: number } = {
  total: 0,
  errors4xx: 0,
  errors5xx: 0,
  windowStart: Date.now(),
};

const metrics = {
  requests: new Map<string, { count: number; totalMs: number; errors: number }>(),
  startTime: Date.now(),
};

export function recordRequest(method: string, path: string, statusCode: number, durationMs: number) {
  const route = normalizeRoute(path);
  const key = `${method} ${route}`;
  const entry = metrics.requests.get(key) || { count: 0, totalMs: 0, errors: 0 };
  entry.count++;
  entry.totalMs += durationMs;
  if (statusCode >= 400) entry.errors++;
  metrics.requests.set(key, entry);

  errorCounts.total++;
  if (statusCode >= 400 && statusCode < 500) errorCounts.errors4xx++;
  if (statusCode >= 500) errorCounts.errors5xx++;
}

function normalizeRoute(path: string): string {
  return path
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "/:id")
    .replace(/\/\d+/g, "/:n");
}

export function getMetrics(): {
  uptime: number;
  requests: Record<string, { count: number; avgMs: number; errorRate: number }>;
  errorRate: { window: string; total: number; errors4xx: number; errors5xx: number; rate: number };
} {
  const now = Date.now();
  const windowMs = now - errorCounts.windowStart;
  const requestMetrics: Record<string, { count: number; avgMs: number; errorRate: number }> = {};

  for (const [key, val] of metrics.requests.entries()) {
    requestMetrics[key] = {
      count: val.count,
      avgMs: Math.round(val.totalMs / val.count),
      errorRate: Math.round((val.errors / val.count) * 100),
    };
  }

  return {
    uptime: Math.round((now - metrics.startTime) / 1000),
    requests: requestMetrics,
    errorRate: {
      window: `${Math.round(windowMs / 1000)}s`,
      total: errorCounts.total,
      errors4xx: errorCounts.errors4xx,
      errors5xx: errorCounts.errors5xx,
      rate: errorCounts.total > 0 ? Math.round(((errorCounts.errors4xx + errorCounts.errors5xx) / errorCounts.total) * 100) : 0,
    },
  };
}

export function getPrometheusMetrics(): string {
  const lines: string[] = [];
  const now = Date.now();

  lines.push(`# HELP app_uptime_seconds Application uptime in seconds`);
  lines.push(`# TYPE app_uptime_seconds gauge`);
  lines.push(`app_uptime_seconds ${Math.round((now - metrics.startTime) / 1000)}`);

  lines.push(`# HELP http_requests_total Total HTTP requests`);
  lines.push(`# TYPE http_requests_total counter`);
  lines.push(`# HELP http_request_duration_ms_avg Average request duration in ms`);
  lines.push(`# TYPE http_request_duration_ms_avg gauge`);
  lines.push(`# HELP http_request_errors_total Total HTTP request errors`);
  lines.push(`# TYPE http_request_errors_total counter`);

  for (const [key, val] of metrics.requests.entries()) {
    const [method, route] = key.split(" ", 2);
    const labels = `method="${method}",route="${route}"`;
    lines.push(`http_requests_total{${labels}} ${val.count}`);
    lines.push(`http_request_duration_ms_avg{${labels}} ${Math.round(val.totalMs / val.count)}`);
    lines.push(`http_request_errors_total{${labels}} ${val.errors}`);
  }

  lines.push(`# HELP http_error_rate_4xx Total 4xx errors in current window`);
  lines.push(`# TYPE http_error_rate_4xx counter`);
  lines.push(`http_error_rate_4xx ${errorCounts.errors4xx}`);

  lines.push(`# HELP http_error_rate_5xx Total 5xx errors in current window`);
  lines.push(`# TYPE http_error_rate_5xx counter`);
  lines.push(`http_error_rate_5xx ${errorCounts.errors5xx}`);

  return lines.join("\n") + "\n";
}

async function sendAlert(title: string, message: string, severity: "critical" | "warning" | "info") {
  const emoji = severity === "critical" ? "🔴" : severity === "warning" ? "🟡" : "🔵";
  const logFn = severity === "critical" ? logger.error : severity === "warning" ? logger.warn : logger.info;
  logFn(`[ALERT] ${title}: ${message}`, "monitoring");

  if (!config.webhookUrl) return;

  try {
    const isDiscord = config.webhookUrl.includes("discord.com");
    const body = isDiscord
      ? {
          embeds: [{
            title: `${emoji} ${title}`,
            description: message,
            color: severity === "critical" ? 0xff0000 : severity === "warning" ? 0xffaa00 : 0x0099ff,
            timestamp: new Date().toISOString(),
          }],
        }
      : {
          text: `${emoji} *${title}*\n${message}`,
        };

    await fetch(config.webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (err: any) {
    logger.error(`Failed to send alert webhook: ${err.message}`, "monitoring");
  }
}

async function checkSuspiciousAccess() {
  try {
    const since = new Date(Date.now() - 60_000);
    const results = await db
      .select({
        userId: auditLogs.userId,
        ip: auditLogs.ip,
        count: sql<number>`count(*)`,
      })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.action, "SUSPICIOUS_ACCESS"),
          gte(auditLogs.createdAt, since)
        )
      )
      .groupBy(auditLogs.userId, auditLogs.ip);

    for (const row of results) {
      const count = Number(row.count);
      if (count >= config.suspiciousAccessThreshold) {
        await sendAlert(
          "Suspicious Access Detected",
          `User ${row.userId || "unknown"} (IP: ${row.ip || "unknown"}) — ${count} IDOR attempts in the last minute`,
          "critical"
        );
      }
    }
  } catch (err: any) {
    logger.error(`Suspicious access check failed: ${err.message}`, "monitoring");
  }
}

function checkErrorRate() {
  const now = Date.now();
  const windowMs = now - errorCounts.windowStart;

  if (windowMs >= config.errorRateWindowMs && errorCounts.total > 10) {
    const errorRate = Math.round(((errorCounts.errors4xx + errorCounts.errors5xx) / errorCounts.total) * 100);
    if (errorRate >= config.errorRateThreshold) {
      sendAlert(
        "High Error Rate",
        `${errorRate}% error rate in the last ${Math.round(windowMs / 1000)}s (${errorCounts.errors5xx} 5xx, ${errorCounts.errors4xx} 4xx out of ${errorCounts.total} requests)`,
        errorCounts.errors5xx > 5 ? "critical" : "warning"
      );
    }

    errorCounts.total = 0;
    errorCounts.errors4xx = 0;
    errorCounts.errors5xx = 0;
    errorCounts.windowStart = now;
  }
}

export async function checkReadiness(): Promise<{ healthy: boolean; details: string }> {
  try {
    const res = await fetch(`http://localhost:${process.env.PORT || 5000}/readyz`);
    const body = await res.json();
    if (res.status !== 200) {
      return { healthy: false, details: JSON.stringify(body) };
    }
    return { healthy: true, details: "ok" };
  } catch (err: any) {
    return { healthy: false, details: err.message };
  }
}

let monitoringInterval: ReturnType<typeof setInterval> | null = null;

export function startMonitoring() {
  if (monitoringInterval) return;

  logger.info("Monitoring started", "monitoring", {
    webhookConfigured: !!config.webhookUrl,
    intervalMs: config.checkIntervalMs,
  });

  monitoringInterval = setInterval(async () => {
    await checkSuspiciousAccess();
    checkErrorRate();

    if (IS_PRODUCTION) {
      const readiness = await checkReadiness();
      if (!readiness.healthy) {
        await sendAlert("Readiness Check Failed", `System not ready: ${readiness.details}`, "critical");
      }
    }
  }, config.checkIntervalMs);

  monitoringInterval.unref();
}

export function stopMonitoring() {
  if (monitoringInterval) {
    clearInterval(monitoringInterval);
    monitoringInterval = null;
  }
}
