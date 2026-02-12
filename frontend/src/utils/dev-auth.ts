import type { Role } from './constants';

/**
 * Decode a JWT payload without verification.
 * Used only for reading token claims on the client side;
 * the server always verifies the token on every request.
 */
export function decodeToken(
  token: string,
): { sub: string; email?: string; role: Role; customerId?: string } | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      customerId: payload.customerId,
    };
  } catch {
    return null;
  }
}
