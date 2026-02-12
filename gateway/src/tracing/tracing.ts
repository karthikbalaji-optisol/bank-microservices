import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { Resource } from '@opentelemetry/resources';
import {
  W3CTraceContextPropagator,
} from '@opentelemetry/core';

/**
 * Initialise OpenTelemetry SDK with:
 *   - W3C Trace Context propagation so trace IDs flow to subgraphs
 *   - Auto-instrumentation for HTTP, Express, NestJS, and GraphQL
 *   - OTLP/HTTP trace exporter (to Jaeger or any OTLP-compatible backend)
 */
const otelSDK = new NodeSDK({
  resource: new Resource({
    'service.name': process.env.OTEL_SERVICE_NAME || 'bank-gateway',
    'service.version': '1.0.0',
    'deployment.environment': process.env.NODE_ENV || 'development',
  }),
  textMapPropagator: new W3CTraceContextPropagator(),
  traceExporter: new OTLPTraceExporter({
    url:
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT ||
      'http://localhost:4318/v1/traces',
  }),
  instrumentations: [
    getNodeAutoInstrumentations({
      '@opentelemetry/instrumentation-nestjs-core': { enabled: true },
      '@opentelemetry/instrumentation-http': {
        enabled: true,
        // Tag outbound requests to subgraphs
        requestHook: (span, request) => {
          if (request && typeof request === 'object' && 'hostname' in request) {
            span.setAttribute('http.target_host', (request as any).hostname || '');
          }
        },
      },
      '@opentelemetry/instrumentation-express': { enabled: true },
      '@opentelemetry/instrumentation-graphql': {
        enabled: true,
        mergeItems: true,
        allowValues: true,
      },
    }),
  ],
});

otelSDK.start();

process.on('SIGTERM', () => {
  otelSDK
    .shutdown()
    .then(() => console.log('OpenTelemetry SDK shut down successfully'))
    .catch((error) =>
      console.error('Error shutting down OpenTelemetry SDK', error),
    )
    .finally(() => process.exit(0));
});

export default otelSDK;
