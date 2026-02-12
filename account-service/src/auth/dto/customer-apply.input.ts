import { InputType, Field, Float } from '@nestjs/graphql';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';
import { AccountType } from '../../account/entities/account.entity';
import { IsDateFormat } from '../validators/is-date-format.validator';

@InputType({
  description: 'Public input for a new customer to apply for a bank account',
})
export class CustomerApplyInput {
  // ── Personal info ──────────────────────────────────────────────

  @Field()
  @IsNotEmpty()
  @IsString()
  @Length(1, 100)
  firstName: string;

  @Field()
  @IsNotEmpty()
  @IsString()
  @Length(1, 100)
  lastName: string;

  @Field()
  @IsNotEmpty()
  @IsEmail()
  email: string;

  @Field({ description: 'Date of birth in strict dd-mm-yyyy format' })
  @IsNotEmpty()
  @IsString()
  @IsDateFormat()
  dateOfBirth: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(5, 20)
  phone?: string;

  @Field()
  @IsNotEmpty()
  @IsString()
  @Length(1, 20)
  identificationNumber: string;

  // ── Account info ───────────────────────────────────────────────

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
}
