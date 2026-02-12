import { InputType, Field, Float } from '@nestjs/graphql';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Min,
} from 'class-validator';
import { AccountType } from '../entities/account.entity';

@InputType({ description: 'Input for requesting a new bank account' })
export class RequestAccountInput {
  @Field(() => AccountType)
  @IsEnum(AccountType)
  accountType: AccountType;

  @Field({ nullable: true, defaultValue: 'USD' })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @Field(() => Float, { nullable: true, defaultValue: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  initialDeposit?: number;

  @Field()
  @IsNotEmpty()
  @IsUUID()
  customerId: string;
}
