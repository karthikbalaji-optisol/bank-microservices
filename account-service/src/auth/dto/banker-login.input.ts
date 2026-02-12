import { InputType, Field } from '@nestjs/graphql';
import { IsNotEmpty, IsString } from 'class-validator';

@InputType({ description: 'Banker login credentials' })
export class BankerLoginInput {
  @Field()
  @IsNotEmpty()
  @IsString()
  mobileNumber: string;

  @Field()
  @IsNotEmpty()
  @IsString()
  password: string;
}
