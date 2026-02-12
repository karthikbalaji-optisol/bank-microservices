import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
import { CustomerRepository } from './customer.repository';
import { Customer } from './entities/customer.entity';
import { CreateCustomerInput } from './dto/create-customer.input';
import { UpdateCustomerInput } from './dto/update-customer.input';
import { KafkaProducerService } from '../kafka/kafka.producer.service';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class CustomerService {
  private readonly logger = new Logger(CustomerService.name);

  constructor(
    private readonly customerRepository: CustomerRepository,
    private readonly kafkaProducer: KafkaProducerService,
  ) {}

  async findAll(): Promise<Customer[]> {
    return this.customerRepository.findAll();
  }

  async findById(id: string): Promise<Customer> {
    const customer = await this.customerRepository.findById(id);
    if (!customer) {
      throw new NotFoundException(`Customer with ID ${id} not found`);
    }
    return customer;
  }

  async create(input: CreateCustomerInput): Promise<Customer> {
    const existing = await this.customerRepository.findByEmail(input.email);
    if (existing) {
      throw new ConflictException(`Customer with email ${input.email} already exists`);
    }

    const customer = await this.customerRepository.create(input);

    this.logger.log(`Customer created: ${customer.id}`);

    await this.kafkaProducer.produce({
      topic: 'customer.created',
      messages: [
        {
          key: customer.id,
          value: JSON.stringify({
            eventId: uuidv4(),
            eventType: 'CUSTOMER_CREATED',
            timestamp: new Date().toISOString(),
            data: { customerId: customer.id, email: customer.email },
          }),
        },
      ],
    });

    return customer;
  }

  async update(input: UpdateCustomerInput): Promise<Customer> {
    await this.findById(input.id);
    const { id, ...updates } = input;

    const updatedCustomer = await this.customerRepository.update(id, updates);

    this.logger.log(`Customer updated: ${id}`);

    return updatedCustomer;
  }
}
