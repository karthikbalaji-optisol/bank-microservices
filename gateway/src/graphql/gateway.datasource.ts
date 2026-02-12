import { RemoteGraphQLDataSource } from '@apollo/gateway';
import { GraphQLDataSourceProcessOptions } from '@apollo/gateway/dist/datasources/types';
import { trace, context, propagation } from '@opentelemetry/api';

/**
 * Enhanced data source that forwards to subgraphs:
 *
 *  1. Authorization header (original JWT)
 *  2. Decoded user context as individual headers (x-user-id, x-user-email, x-user-role)
 *     so subgraphs can trust the gateway-verified identity without re-verifying
 *  3. Correlation / request IDs for distributed tracing
 *  4. W3C Trace Context headers (traceparent, tracestate) for OpenTelemetry propagation
 */
export class AuthenticatedDataSource extends RemoteGraphQLDataSource {
  override willSendRequest({
    request,
    context: ctx,
  }: GraphQLDataSourceProcessOptions): void {
    if (!request.http) return;

    const headers = request.http.headers;
    const req = ctx?.req;

    // ── 1. Forward original Authorization header ──
    if (req?.headers?.authorization) {
      headers.set('authorization', req.headers.authorization);
    }

    // ── 2. Forward decoded user context from gateway-level JWT verification ──
    const user = req?.user;
    if (user) {
      headers.set('x-user-id', user.sub);
      if (user.email) headers.set('x-user-email', user.email);
      if (user.role) headers.set('x-user-role', user.role);
      if (user.customerId) headers.set('x-customer-id', user.customerId);
    }

    // ── 3. Forward correlation and request IDs ──
    if (req?.headers?.['x-correlation-id']) {
      headers.set(
        'x-correlation-id',
        req.headers['x-correlation-id'] as string,
      );
    }
    if (req?.headers?.['x-request-id']) {
      headers.set('x-request-id', req.headers['x-request-id'] as string);
    }

    // ── 4. Propagate W3C Trace Context for OpenTelemetry ──
    const carrier: Record<string, string> = {};
    propagation.inject(context.active(), carrier);
    for (const [key, value] of Object.entries(carrier)) {
      headers.set(key, value);
    }

    // Also create a child span for this subgraph call
    const tracer = trace.getTracer('gateway-datasource');
    const span = tracer.startSpan(`subgraph-request:${this.url}`, {
      attributes: {
        'subgraph.url': this.url || '',
        'user.id': user?.sub || 'anonymous',
      },
    });
    span.end();
  }
}
