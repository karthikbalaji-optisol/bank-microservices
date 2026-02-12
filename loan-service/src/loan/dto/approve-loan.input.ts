import { InputType, Field, ID } from '@nestjs/graphql';
import { IsBoolean, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

@InputType({ description: 'Input for approving or rejecting a loan application' })
export class ApproveLoanInput {
  @Field(() => ID)
  @IsUUID()
  loanId: string;

  @Field({ description: 'true = approve, false = reject' })
  @IsBoolean()
  approved: boolean;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
