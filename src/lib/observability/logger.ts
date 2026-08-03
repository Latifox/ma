import { trace } from "@opentelemetry/api";

type LogLevel = "debug" | "info" | "warn" | "error";
type LogFields = Record<string, unknown>;

// Baseline structured-logging helper (NFR "Observability": structured logs
// correlated with traces). Emits one JSON object per line on stdout so any
// log collector (Docker log driver, otel-collector's filelog receiver,
// a hosting platform's log pipeline) can ingest it without a parser plugin.
// Deliberately dependency-free — swap for a full logging library if/when
// the Backend Engineer needs more (redaction rules, sampling, sinks).
function log(level: LogLevel, msg: string, fields: LogFields = {}): void {
  const span = trace.getActiveSpan();
  const spanContext = span?.spanContext();

  const record = {
    timestamp: new Date().toISOString(),
    level,
    msg,
    ...fields,
    ...(spanContext && {
      traceId: spanContext.traceId,
      spanId: spanContext.spanId,
    }),
  };

  const line = JSON.stringify(record);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  debug: (msg: string, fields?: LogFields) => log("debug", msg, fields),
  info: (msg: string, fields?: LogFields) => log("info", msg, fields),
  warn: (msg: string, fields?: LogFields) => log("warn", msg, fields),
  error: (msg: string, fields?: LogFields) => log("error", msg, fields),
};
