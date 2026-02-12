import { InputType, Field, ID } from '@nestjs/graphql';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

@InputType({ description: 'Input for approving or rejecting an account request' })
export class ApproveAccountInput {
  @Field(() => ID, { description: 'The ID of the account request to review' })
  @IsUUID()
  requestId: string;

  @Field({ description: 'true to approve, false to reject' })
  @IsBoolean()
  approved: boolean;

  @Field({ nullable: true, description: 'Optional review notes' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
