import { registerEnumType } from '@nestjs/graphql';

export enum Role {
  BANKER = 'BANKER',
  CUSTOMER = 'CUSTOMER',
}

registerEnumType(Role, {
  name: 'Role',
  description: 'User roles in the banking system',
});
