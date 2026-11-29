type LogLevel = "debug" | "info" | "warn" | "error";

type LogFields = Record<string, unknown>;

const LEVEL_ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

const SENSITIVE_KEY =
  /pass(word)?|secret|token|authorization|cookie|api[-_]?key|hash|recovery|otp|code_verifier|session_id|refresh/i;

const MAX_DEPTH = 6;

export function redact(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) return "[Truncated]";
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack };
  }
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      output[key] = SENSITIVE_KEY.test(key) ? "[Redacted]" : redact(inner, depth + 1);
    }
    return output;
  }
  return value;
}

function minimumLevel(): LogLevel {
  const configured = process.env.LOG_LEVEL;
  if (configured === "debug" || configured === "info" || configured === "warn" || configured === "error") {
    return configured;
  }
  return process.env.NODE_ENV === "production" ? "info" : "debug";
}

function write(level: LogLevel, message: string, bindings: LogFields, fields?: LogFields) {
  if (LEVEL_ORDER[level] < LEVEL_ORDER[minimumLevel()]) return;
  const entry = {
    level,
    time: new Date().toISOString(),
    msg: message,
    ...(redact({ ...bindings, ...fields }) as LogFields),
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export interface Logger {
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
  child(bindings: LogFields): Logger;
}

function createLogger(bindings: LogFields = {}): Logger {
  return {
    debug: (message, fields) => write("debug", message, bindings, fields),
    info: (message, fields) => write("info", message, bindings, fields),
    warn: (message, fields) => write("warn", message, bindings, fields),
    error: (message, fields) => write("error", message, bindings, fields),
    child: (more) => createLogger({ ...bindings, ...more }),
  };
}

export const logger = createLogger({ service: "ccc-web" });
