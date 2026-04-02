const IS_PRODUCTION = process.env.NODE_ENV === "production";

export type LogLevel = "info" | "warn" | "error" | "debug";

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  source?: string;
  requestId?: string;
  clinicId?: string;
  [key: string]: unknown;
}

function formatDev(entry: LogEntry): string {
  const time = new Date(entry.timestamp).toLocaleTimeString();
  const src = entry.source ? ` [${entry.source}]` : "";
  const extra: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(entry)) {
    if (!["timestamp", "level", "message", "source"].includes(k) && v !== undefined) {
      extra[k] = v;
    }
  }
  const extraStr = Object.keys(extra).length > 0 ? ` ${JSON.stringify(extra)}` : "";
  return `${time}${src} ${entry.message}${extraStr}`;
}

function emit(level: LogLevel, message: string, source?: string, extra?: Record<string, unknown>): void {
  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    source,
    ...extra,
  };

  if (IS_PRODUCTION) {
    const out = JSON.stringify(entry);
    if (level === "error") {
      process.stderr.write(out + "\n");
    } else {
      process.stdout.write(out + "\n");
    }
  } else {
    const formatted = formatDev(entry);
    if (level === "error") {
      console.error(formatted);
    } else if (level === "warn") {
      console.warn(formatted);
    } else {
      console.log(formatted);
    }
  }
}

export const logger = {
  info: (message: string, source?: string, extra?: Record<string, unknown>) => emit("info", message, source, extra),
  warn: (message: string, source?: string, extra?: Record<string, unknown>) => emit("warn", message, source, extra),
  error: (message: string, source?: string, extra?: Record<string, unknown>) => emit("error", message, source, extra),
  debug: (message: string, source?: string, extra?: Record<string, unknown>) => emit("debug", message, source, extra),
};
