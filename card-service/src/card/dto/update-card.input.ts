import { InputType, Field, ID, Float } from '@nestjs/graphql';
import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
} from 'class-validator';
import { CardStatus } from '../entities/card.entity';

@InputType({ description: 'Input for updating card details' })
export class UpdateCardInput {
  @Field(() => ID)
  @IsUUID()
  id: string;

  @Field(() => CardStatus, { nullable: true })
  @IsOptional()
  @IsEnum(CardStatus)
  status?: CardStatus;

  @Field(() => Float, { nullable: true, description: 'New credit limit (credit cards only)' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  creditLimit?: number;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  dailyLimit?: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  isContactless?: boolean;
}
