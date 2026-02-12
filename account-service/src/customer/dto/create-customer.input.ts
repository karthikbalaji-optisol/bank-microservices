import { InputType, Field } from '@nestjs/graphql';
import { IsEmail, IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';

@InputType()
export class CreateCustomerInput {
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

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(5, 20)
  phone?: string;

  @Field()
  @IsNotEmpty()
  @IsString()
  identificationNumber: string;
}
