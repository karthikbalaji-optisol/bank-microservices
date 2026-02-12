import { Module, Global, forwardRef } from '@nestjs/common';
import { KafkaProducerService } from './kafka.producer.service';
import { KafkaConsumerService } from './kafka.consumer.service';
import { AccountEventsHandler } from './account-events.handler';
import { LoanModule } from '../loan/loan.module';

@Global()
@Module({
  imports: [forwardRef(() => LoanModule)],
  providers: [KafkaProducerService, KafkaConsumerService, AccountEventsHandler],
  exports: [KafkaProducerService, KafkaConsumerService],
})
export class KafkaModule {}
