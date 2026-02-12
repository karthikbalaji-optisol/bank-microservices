import { Injectable, NestMiddleware, Logger, HttpStatus } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { ConfigService } from '@nestjs/config';

interface RateLimitBucket {
  tokens: number;
  lastRefill: number;
}

/**
 * Token-bucket rate limiter per client IP.
 *
 * Configuration (via env):
 *   RATE_LIMIT_MAX_REQUESTS   – bucket capacity  (default: 100)
 *   RATE_LIMIT_WINDOW_MS      – refill window ms  (default: 60000)
 *
 * Response headers:
 *   X-RateLimit-Limit      – max requests per window
 *   X-RateLimit-Remaining  – remaining tokens
 *   X-RateLimit-Reset      – timestamp (ms) when bucket is fully refilled
 *   Retry-After            – seconds to wait (only on 429)
 *
 * Periodically prunes stale entries to prevent memory leaks.
 */
@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  private readonly logger = new Logger(RateLimitMiddleware.name);
  private readonly buckets = new Map<string, RateLimitBucket>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private lastPrune = Date.now();

  constructor(private readonly configService: ConfigService) {
    this.maxRequests =
      this.configService.get<number>('rateLimit.maxRequests') || 100;
    this.windowMs =
      this.configService.get<number>('rateLimit.windowMs') || 60_000;

    this.logger.log(
      `Rate limiter: ${this.maxRequests} requests per ${this.windowMs}ms window`,
    );
  }

  use(req: Request, res: Response, next: NextFunction): void {
    // Skip health checks
    if (req.path === '/health') {
      return next();
    }

    const clientIp = this.getClientIp(req);
    const now = Date.now();

    this.pruneIfNeeded(now);

    let bucket = this.buckets.get(clientIp);
    if (!bucket) {
      bucket = { tokens: this.maxRequests, lastRefill: now };
      this.buckets.set(clientIp, bucket);
    }

    // Refill tokens proportionally to elapsed time
    const elapsed = now - bucket.lastRefill;
    if (elapsed > 0) {
      const refill = (elapsed / this.windowMs) * this.maxRequests;
      bucket.tokens = Math.min(this.maxRequests, bucket.tokens + refill);
      bucket.lastRefill = now;
    }

    // Set rate-limit headers
    const remaining = Math.max(0, Math.floor(bucket.tokens) - 1);
    const resetTime = now + this.windowMs;

    res.setHeader('X-RateLimit-Limit', this.maxRequests);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, remaining));
    res.setHeader('X-RateLimit-Reset', resetTime);

    if (bucket.tokens < 1) {
      const retryAfterSec = Math.ceil(
        ((1 - bucket.tokens) / this.maxRequests) * this.windowMs / 1000,
      );
      res.setHeader('Retry-After', retryAfterSec);
      this.logger.warn(`Rate limit exceeded for ${clientIp}`);

      res.status(HttpStatus.TOO_MANY_REQUESTS).json({
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        message: 'Too many requests. Please try again later.',
        retryAfter: retryAfterSec,
      });
      return;
    }

    bucket.tokens -= 1;
    next();
  }

  private getClientIp(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string') {
      return forwarded.split(',')[0].trim();
    }
    return req.ip || req.socket.remoteAddress || 'unknown';
  }

  /**
   * Prune entries older than 2× the window to avoid unbounded growth.
   * Runs at most once every windowMs.
   */
  private pruneIfNeeded(now: number): void {
    if (now - this.lastPrune < this.windowMs) return;
    this.lastPrune = now;
    const cutoff = now - this.windowMs * 2;
    let pruned = 0;
    for (const [key, val] of this.buckets.entries()) {
      if (val.lastRefill < cutoff) {
        this.buckets.delete(key);
        pruned++;
      }
    }
    if (pruned > 0) {
      this.logger.debug(`Pruned ${pruned} stale rate-limit entries`);
    }
  }
}
