import { NodeSDK } from "@opentelemetry/sdk-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-grpc";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } from "@opentelemetry/semantic-conventions";
import { trace, SpanStatusCode } from "@opentelemetry/api";

const OTEL_ENDPOINT = process.env.OTEL_EXPORTER_OTLP_ENDPOINT || "http://localhost:4317";
const CLICKHOUSE_URL = process.env.CLICKHOUSE_URL || "http://localhost:8123";
const CLICKHOUSE_USER = process.env.CLICKHOUSE_USER || "clickhouse";
const CLICKHOUSE_PASS = process.env.CLICKHOUSE_PASSWORD || "clickhouse";

const sdk = new NodeSDK({
  resource: resourceFromAttributes({
    [ATTR_SERVICE_NAME]: "capstone-backend",
    [ATTR_SERVICE_VERSION]: "0.1.0",
  }),
  traceExporter: new OTLPTraceExporter({
    url: OTEL_ENDPOINT,
  }),
});

export function initTelemetry() {
  try {
    sdk.start();
    console.log(`[OTEL] Tracing initialized, exporting to ${OTEL_ENDPOINT}`);
    console.log(`[OTEL] ClickHouse: ${CLICKHOUSE_URL}`);
  } catch (err) {
    console.error("[OTEL] Failed to initialize:", err);
  }
}

export function shutdownTelemetry() {
  return sdk.shutdown();
}

// ── Insert trace directly into ClickHouse ────────────────

async function insertTrace(traceData: {
  trace_id: string;
  span_id: string;
  name: string;
  service_name: string;
  duration_nano: number;
  status_code: string;
  attributes: Record<string, string>;
}) {
  try {
    const attrs = Object.entries(traceData.attributes)
      .map(([k, v]) => `'${k.replace(/'/g, "''")}', '${v.replace(/'/g, "''")}'`)
      .join(", ");

    const sql = `INSERT INTO signoz.traces_v3 (trace_id, span_id, name, service_name, duration_nano, status_code, resource) VALUES
      ('${traceData.trace_id}', '${traceData.span_id}', '${traceData.name}', '${traceData.service_name}', ${traceData.duration_nano}, '${traceData.status_code}', map(${attrs}))`;

    const auth = Buffer.from(`${CLICKHOUSE_USER}:${CLICKHOUSE_PASS}`).toString("base64");

    const res = await fetch(`${CLICKHOUSE_URL}/`, {
      method: "POST",
      headers: {
        "Authorization": `Basic ${auth}`,
      },
      body: sql,
    });

    if (!res.ok) {
      const err = await res.text();
      console.error("[ClickHouse] Insert failed:", err);
    }
  } catch (err) {
    console.error("[ClickHouse] Failed to insert trace:", err);
  }
}

// ── Helper to create spans ───────────────────────────────

const tracer = trace.getTracer("capstone-backend");

export async function withSpan<T>(
  name: string,
  attributes: Record<string, string>,
  fn: () => Promise<T>
): Promise<T> {
  const span = tracer.startSpan(name, { attributes });
  const startTime = Date.now();

  try {
    const result = await fn();
    span.setStatus({ code: SpanStatusCode.OK });

    // Insert into ClickHouse
    const durationMs = Date.now() - startTime;
    await insertTrace({
      trace_id: span.spanContext().traceId,
      span_id: span.spanContext().spanId,
      name,
      service_name: "capstone-backend",
      duration_nano: durationMs * 1000000,
      status_code: "OK",
      attributes,
    });

    return result;
  } catch (err: any) {
    span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
    span.recordException(err);

    // Insert error trace
    const durationMs = Date.now() - startTime;
    await insertTrace({
      trace_id: span.spanContext().traceId,
      span_id: span.spanContext().spanId,
      name,
      service_name: "capstone-backend",
      duration_nano: durationMs * 1000000,
      status_code: "ERROR",
      attributes: { ...attributes, error: err.message },
    });

    throw err;
  } finally {
    span.end();
  }
}
