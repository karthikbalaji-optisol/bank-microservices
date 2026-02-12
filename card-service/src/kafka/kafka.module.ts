import { Module, Global, forwardRef } from '@nestjs/common';
import { KafkaProducerService } from './kafka.producer.service';
import { KafkaConsumerService } from './kafka.consumer.service';
import { AccountEventsHandler } from './account-events.handler';
import { CardModule } from '../card/card.module';

@Global()
@Module({
  imports: [forwardRef(() => CardModule)],
  providers: [KafkaProducerService, KafkaConsumerService, AccountEventsHandler],
  exports: [KafkaProducerService, KafkaConsumerService],
})
export class KafkaModule {}
