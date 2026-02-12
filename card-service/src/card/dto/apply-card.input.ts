import { InputType, Field, Float } from '@nestjs/graphql';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
} from 'class-validator';
import { CardType } from '../entities/card.entity';

@InputType({ description: 'Input for applying for a new card' })
export class ApplyCardInput {
  @Field(() => CardType)
  @IsEnum(CardType)
  cardType: CardType;

  @Field({ description: 'Account the card will be linked to' })
  @IsNotEmpty()
  @IsUUID()
  accountId: string;

  @Field()
  @IsNotEmpty()
  @IsUUID()
  customerId: string;

  @Field(() => Float, {
    nullable: true,
    description: 'Requested credit limit (credit cards only)',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  requestedCreditLimit?: number;
}
