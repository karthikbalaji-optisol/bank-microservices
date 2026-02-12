import { InputType, Field } from '@nestjs/graphql';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { IsDateFormat } from '../validators/is-date-format.validator';

@InputType({ description: 'Customer login credentials' })
export class CustomerLoginInput {
  @Field()
  @IsNotEmpty()
  @IsEmail()
  email: string;

  @Field({ description: 'Date of birth in strict dd-mm-yyyy format' })
  @IsNotEmpty()
  @IsString()
  @IsDateFormat()
  dateOfBirth: string;
}
