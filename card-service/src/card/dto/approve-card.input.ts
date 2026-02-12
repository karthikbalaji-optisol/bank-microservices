import { InputType, Field, ID, Float } from '@nestjs/graphql';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

@InputType({ description: 'Input for approving or rejecting a card application' })
export class ApproveCardInput {
  @Field(() => ID)
  @IsUUID()
  applicationId: string;

  @Field({ description: 'true = approve, false = reject' })
  @IsBoolean()
  approved: boolean;

  @Field(() => Float, {
    nullable: true,
    description: 'Final credit limit set by banker (overrides requested)',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  creditLimit?: number;

  @Field(() => Float, {
    nullable: true,
    description: 'Daily spending limit',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  dailyLimit?: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
