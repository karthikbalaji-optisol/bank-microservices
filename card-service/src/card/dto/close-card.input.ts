import { InputType, Field, ID } from '@nestjs/graphql';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

@InputType({ description: 'Input for closing / cancelling a card' })
export class CloseCardInput {
  @Field(() => ID)
  @IsUUID()
  cardId: string;

  @Field({ nullable: true, description: 'Reason for closure' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
