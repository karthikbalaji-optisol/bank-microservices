import { ObjectType, Field } from '@nestjs/graphql';
import { Role } from '../../common/enums/role.enum';

@ObjectType({ description: 'Authentication response returned on successful login or registration' })
export class AuthResponse {
  @Field({ description: 'JWT access token' })
  token: string;

  @Field(() => Role, { description: 'User role' })
  role: Role;

  @Field({ description: 'Primary ID — accountId for customers, bankerId for bankers' })
  id: string;

  @Field({ nullable: true, description: 'Customer email (null for bankers)' })
  email?: string;

  @Field({ nullable: true, description: 'Display name' })
  name?: string;

  @Field({ nullable: true, description: 'Customer ID (null for bankers)' })
  customerId?: string;
}
