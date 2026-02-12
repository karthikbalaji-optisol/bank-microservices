import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { KafkaConsumerService } from './kafka.consumer.service';
import { LoanService } from '../loan/loan.service';

/**
 * Subscribes to account.events Kafka topic and maintains
 * a local read model of account eligibility in the Loan Service.
 *
 * Events handled:
 *  - ACCOUNT_CREATED → upsert AccountReadModel with status ACTIVE
 *  - ACCOUNT_CLOSED  → update AccountReadModel status to CLOSED
 */
@Injectable()
export class AccountEventsHandler implements OnModuleInit {
  private readonly logger = new Logger(AccountEventsHandler.name);

  constructor(
    private readonly kafkaConsumer: KafkaConsumerService,
    private readonly loanService: LoanService,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.kafkaConsumer.subscribe({
        topics: ['account.events'],
        fromBeginning: true,
      });

      await this.kafkaConsumer.run({
        eachMessage: async ({ message }) => {
          await this.handleMessage(message);
        },
      });

      this.logger.log('Subscribed to account.events topic');
    } catch (error) {
      this.logger.error('Failed to subscribe to account.events', error);
    }
  }

  private async handleMessage(message: any): Promise<void> {
    try {
      if (!message.value) return;

      const event = JSON.parse(message.value.toString());
      const eventType = event.eventType as string;
      const data = event.data;

      this.logger.debug(`Received event: ${eventType}`);

      switch (eventType) {
        case 'ACCOUNT_CREATED':
          await this.loanService.handleAccountCreated({
            accountId: data.accountId,
            accountNumber: data.accountNumber,
            customerId: data.customerId,
            accountType: data.accountType,
          });
          break;

        case 'ACCOUNT_CLOSED':
          await this.loanService.handleAccountClosed({
            accountId: data.accountId,
          });
          break;

        default:
          this.logger.debug(`Ignoring unhandled event type: ${eventType}`);
      }
    } catch (error) {
      this.logger.error('Error processing account event', error);
    }
  }
}
