import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';

/**
 * Generates or propagates a correlation ID for every incoming request.
 * The ID is set on both the request and response so it can be traced
 * through subgraphs and back to the client.
 */
@Injectable()
export class CorrelationIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const existing = req.headers['x-correlation-id'] as string | undefined;
    const correlationId = existing || randomUUID();
    const requestId = randomUUID();

    req.headers['x-correlation-id'] = correlationId;
    req.headers['x-request-id'] = requestId;

    res.setHeader('x-correlation-id', correlationId);
    res.setHeader('x-request-id', requestId);

    next();
  }
}
