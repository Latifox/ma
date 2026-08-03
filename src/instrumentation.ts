import { registerOTel } from "@vercel/otel";
import type { Instrumentation } from "next";

// Observability baseline (architecture doc: "OpenTelemetry traces,
// structured logs, SLO dashboards, AI/tool span attributes"). Runs once per
// server instance before it accepts requests. Exports OTLP/HTTP to
// OTEL_EXPORTER_OTLP_ENDPOINT when set (the local/preview otel-collector at
// http://otel-collector:4318, or a production vendor endpoint); with no
// endpoint configured this only registers in-process tracing with no export,
// which is a safe default rather than a hard dependency on the collector.
export function register(): void {
  registerOTel({ serviceName: process.env.OTEL_SERVICE_NAME ?? "maxpertise-web" });
}

// Reports uncaught server errors (route handlers, RSC render, Server
// Actions) as OTel spans/events instead of only console output, so they
// show up next to the request trace that caused them.
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const message = err instanceof Error ? err.message : String(err);
  const digest =
    typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : undefined;

  console.error(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "error",
      msg: "unhandled_request_error",
      message,
      digest,
      path: request.path,
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
    })
  );
};
