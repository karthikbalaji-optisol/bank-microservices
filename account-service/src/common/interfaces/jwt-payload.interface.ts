import { Role } from '../enums/role.enum';

export interface JwtPayload {
  sub: string;
  role: Role;
  /** Present for CUSTOMER tokens, absent for BANKER tokens */
  email?: string;
  /** Present for CUSTOMER tokens — the customer record ID */
  customerId?: string;
  iat?: number;
  exp?: number;
}
