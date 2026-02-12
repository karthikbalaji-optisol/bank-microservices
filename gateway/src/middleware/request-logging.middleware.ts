import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

/**
 * Logs every HTTP request with method, path, status code, duration,
 * client IP, user agent, correlation ID, and authenticated user info.
 *
 * For GraphQL requests, also extracts and logs the operation name.
 */
@Injectable()
export class RequestLoggingMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction): void {
    const start = Date.now();
    const { method, originalUrl, ip } = req;
    const correlationId = req.headers['x-correlation-id'] as string;
    const userAgent = req.headers['user-agent'] || '-';

    // Capture GraphQL operation name from the body if available
    let operationName: string | undefined;
    if (req.body?.operationName) {
      operationName = req.body.operationName;
    } else if (req.body?.query) {
      const match = req.body.query.match(
        /(?:query|mutation|subscription)\s+(\w+)/,
      );
      if (match) operationName = match[1];
    }

    res.on('finish', () => {
      const duration = Date.now() - start;
      const { statusCode } = res;
      const contentLength = res.getHeader('content-length') || '-';

      // Build user identifier from JWT-decoded user if available
      const user = (req as any).user;
      const userId = user?.sub || 'anonymous';
      const userRole = user?.role || '-';

      const logMessage =
        `${method} ${originalUrl} ${statusCode} ${duration}ms ` +
        `[${contentLength}B] ${ip} "${userAgent}" ` +
        `corr=${correlationId} user=${userId} role=${userRole}` +
        (operationName ? ` op=${operationName}` : '');

      if (statusCode >= 500) {
        this.logger.error(logMessage);
      } else if (statusCode >= 400) {
        this.logger.warn(logMessage);
      } else {
        this.logger.log(logMessage);
      }
    });

    next();
  }
}
