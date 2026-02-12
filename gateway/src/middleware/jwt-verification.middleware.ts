import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

/**
 * Verifies JWT tokens at the gateway level before requests reach Apollo Server.
 * On success, attaches the decoded user payload to `req.user`.
 * Does NOT reject unauthenticated requests — downstream resolvers decide
 * via their own @UseGuards whether auth is required.
 *
 * This middleware:
 *  - Extracts Bearer token from Authorization header
 *  - Verifies signature and expiry using the configured JWT secret
 *  - Attaches decoded payload to req.user for context propagation
 *  - Skips verification for health-check and introspection endpoints
 */
@Injectable()
export class JwtVerificationMiddleware implements NestMiddleware {
  private readonly logger = new Logger(JwtVerificationMiddleware.name);
  private readonly secret: string;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    this.secret = this.configService.get<string>('jwt.secret') || '';
  }

  use(req: Request, _res: Response, next: NextFunction): void {
    // Skip for health checks
    if (req.path === '/health') {
      return next();
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.slice(7);
    try {
      const payload = this.jwtService.verify(token, { secret: this.secret });
      (req as any).user = {
        sub: payload.sub,
        role: payload.role,
        email: payload.email,
        customerId: payload.customerId,
      };
    } catch (error: any) {
      // Log the failure but do not reject — let downstream guards decide
      this.logger.debug(
        `JWT verification failed: ${error.message}`,
      );
    }

    next();
  }
}
