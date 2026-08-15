import { NodeSDK } from "@opentelemetry/sdk-node";
import { ZipkinExporter } from "@opentelemetry/exporter-zipkin";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } from "@opentelemetry/semantic-conventions";
import { trace, SpanStatusCode } from "@opentelemetry/api";

const ZIPKIN_ENDPOINT = process.env.ZIPKIN_ENDPOINT || "http://localhost:9411";

const sdk = new NodeSDK({
  resource: resourceFromAttributes({
    [ATTR_SERVICE_NAME]: "capstone-backend",
    [ATTR_SERVICE_VERSION]: "0.1.0",
  }),
  traceExporter: new ZipkinExporter({
    url: `${ZIPKIN_ENDPOINT}/api/v2/spans`,
  }),
});

export function initTelemetry() {
  try {
    sdk.start();
    console.log(`[OTEL] Tracing initialized → ${ZIPKIN_ENDPOINT}`);
  } catch (err) {
    console.error("[OTEL] Failed to initialize:", err);
  }
}

export function shutdownTelemetry() {
  return sdk.shutdown();
}

// ── Helper to create spans ───────────────────────────────

const tracer = trace.getTracer("capstone-backend");

export async function withSpan<T>(
  name: string,
  attributes: Record<string, string>,
  fn: () => Promise<T>
): Promise<T> {
  const span = tracer.startSpan(name, { attributes });

  try {
    const result = await fn();
    span.setStatus({ code: SpanStatusCode.OK });
    return result;
  } catch (err: any) {
    span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
    span.recordException(err);
    throw err;
  } finally {
    span.end();
  }
}
