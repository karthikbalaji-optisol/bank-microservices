import { InputType, Field } from '@nestjs/graphql';
import { IsNotEmpty, IsString, Length, Matches, MinLength } from 'class-validator';

@InputType({ description: 'Input for registering a new banker' })
export class BankerRegisterInput {
  @Field()
  @IsNotEmpty()
  @IsString()
  @Length(2, 200)
  fullName: string;

  @Field()
  @IsNotEmpty()
  @IsString()
  @Matches(/^\+?[0-9]{7,15}$/, {
    message: 'mobileNumber must be a valid phone number (7–15 digits, optional leading +)',
  })
  mobileNumber: string;

  @Field()
  @IsNotEmpty()
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  password: string;
}
