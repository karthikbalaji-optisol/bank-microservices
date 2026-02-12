import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Card } from './entities/card.entity';
import { CardApplication } from './entities/card-application.entity';
import { AccountReadModel } from './entities/account-read-model.entity';
import { CardTransaction } from '../transaction/entities/transaction.entity';
import { CardResolver, CardApplicationResolver } from './card.resolver';
import { CardService } from './card.service';
import { CardRepository } from './card.repository';
import { AccountCardsResolver } from './resolvers/account-cards.resolver';
import { CustomerCardsResolver } from './resolvers/customer-cards.resolver';

@Module({
  imports: [
    TypeOrmModule.forFeature([Card, CardApplication, AccountReadModel, CardTransaction]),
  ],
  providers: [
    CardResolver,
    CardApplicationResolver,
    CardService,
    CardRepository,
    AccountCardsResolver,
    CustomerCardsResolver,
  ],
  exports: [CardService],
})
export class CardModule {}
