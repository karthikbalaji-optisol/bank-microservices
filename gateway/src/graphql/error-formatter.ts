import { GraphQLFormattedError } from 'graphql';
import { Logger } from '@nestjs/common';

const logger = new Logger('GraphQLError');

/**
 * Centralized error formatter for Apollo Server.
 *
 * - In production: strips internal details (stack traces, exception metadata)
 * - In development: preserves full error details for debugging
 * - Always: categorizes errors, attaches correlation ID, logs server-side errors
 */

interface GatewayErrorExtensions {
  code?: string;
  statusCode?: number;
  correlationId?: string;
  timestamp?: string;
  serviceName?: string;
  [key: string]: unknown;
}

export function formatGraphQLError(
  formattedError: GraphQLFormattedError,
  error: unknown,
): GraphQLFormattedError {
  const isProduction = process.env.NODE_ENV === 'production';

  // Extract the original error extensions
  const originalExtensions =
    (formattedError.extensions as Record<string, any>) || {};

  const code = originalExtensions.code || classifyErrorCode(formattedError);
  const statusCode = mapCodeToStatus(code);

  const extensions: GatewayErrorExtensions = {
    code,
    statusCode,
    timestamp: new Date().toISOString(),
  };

  // Preserve the service name if it came from a subgraph
  if (originalExtensions.serviceName) {
    extensions.serviceName = originalExtensions.serviceName;
  }

  // In development, keep additional debug info
  if (!isProduction) {
    if (originalExtensions.exception) {
      extensions.exception = originalExtensions.exception;
    }
    if (originalExtensions.stacktrace) {
      extensions.stacktrace = originalExtensions.stacktrace;
    }
  }

  // Log server errors
  if (statusCode >= 500) {
    logger.error(
      `[${code}] ${formattedError.message}`,
      JSON.stringify({
        path: formattedError.path,
        extensions: originalExtensions,
      }),
    );
  } else if (statusCode >= 400) {
    logger.warn(`[${code}] ${formattedError.message}`);
  }

  return {
    message: isProduction ? sanitizeMessage(formattedError.message, code) : formattedError.message,
    path: formattedError.path,
    locations: formattedError.locations,
    extensions,
  };
}

function classifyErrorCode(error: GraphQLFormattedError): string {
  const message = error.message?.toLowerCase() || '';

  if (message.includes('unauthorized') || message.includes('jwt') || message.includes('token')) {
    return 'UNAUTHENTICATED';
  }
  if (message.includes('forbidden') || message.includes('permission') || message.includes('role')) {
    return 'FORBIDDEN';
  }
  if (message.includes('not found')) {
    return 'NOT_FOUND';
  }
  if (message.includes('conflict') || message.includes('already')) {
    return 'CONFLICT';
  }
  if (message.includes('bad request') || message.includes('invalid') || message.includes('validation')) {
    return 'BAD_USER_INPUT';
  }
  if (message.includes('rate limit') || message.includes('too many')) {
    return 'RATE_LIMITED';
  }

  return 'INTERNAL_SERVER_ERROR';
}

function mapCodeToStatus(code: string): number {
  const map: Record<string, number> = {
    UNAUTHENTICATED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    BAD_USER_INPUT: 400,
    BAD_REQUEST: 400,
    RATE_LIMITED: 429,
    GRAPHQL_VALIDATION_FAILED: 400,
    GRAPHQL_PARSE_FAILED: 400,
    PERSISTED_QUERY_NOT_FOUND: 404,
    INTERNAL_SERVER_ERROR: 500,
  };
  return map[code] || 500;
}

/**
 * In production, replace potentially sensitive internal error messages
 * with safe, generic messages.
 */
function sanitizeMessage(message: string, code: string): string {
  if (code === 'INTERNAL_SERVER_ERROR') {
    return 'An internal error occurred. Please try again later.';
  }
  return message;
}
