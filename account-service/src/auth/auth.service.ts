import {
  Injectable,
  Logger,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { trace, SpanStatusCode, Tracer } from '@opentelemetry/api';

import { Customer } from '../customer/entities/customer.entity';
import { Account, AccountStatus } from '../account/entities/account.entity';
import {
  AccountRequest,
  RequestStatus,
} from '../account/entities/account-request.entity';
import { Banker } from './entities/banker.entity';

import { CustomerApplyInput } from './dto/customer-apply.input';
import { CustomerLoginInput } from './dto/customer-login.input';
import { BankerRegisterInput } from './dto/banker-register.input';
import { BankerLoginInput } from './dto/banker-login.input';
import { AuthResponse } from './dto/auth-response';
import { Role } from '../common/enums/role.enum';
import { parseDateToISO, normalizeDateToISO } from './utils/date.util';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly tracer: Tracer;

  constructor(
    @InjectRepository(Customer)
    private readonly customerRepo: Repository<Customer>,

    @InjectRepository(Account)
    private readonly accountRepo: Repository<Account>,

    @InjectRepository(AccountRequest)
    private readonly accountRequestRepo: Repository<AccountRequest>,

    @InjectRepository(Banker)
    private readonly bankerRepo: Repository<Banker>,

    private readonly jwtService: JwtService,
  ) {
    this.tracer = trace.getTracer('account-service');
  }

  // ═══════════════════════════════════════════════════════════════════
  //  CUSTOMER APPLY  (public — no authentication required)
  // ═══════════════════════════════════════════════════════════════════

  async customerApply(input: CustomerApplyInput): Promise<AccountRequest> {
    return this.withSpan('AuthService.customerApply', async (span) => {
      span.setAttribute('email', input.email);

      const email = input.email.toLowerCase().trim();

      // ── Check if customer already exists by email ──
      let customer = await this.customerRepo.findOne({ where: { email } });

      if (customer) {
        // Existing customer — validate identity before creating another request
        const inputDob = parseDateToISO(input.dateOfBirth);
        const storedDob = normalizeDateToISO(customer.dateOfBirth);
        if (inputDob !== storedDob) {
          throw new BadRequestException(
            'A customer with this email already exists. Provide the correct date of birth.',
          );
        }
        if (customer.identificationNumber !== input.identificationNumber.trim()) {
          throw new BadRequestException(
            'A customer with this email already exists with different identification.',
          );
        }
      } else {
        // ── Uniqueness check on identification number ──
        const existingById = await this.customerRepo.findOne({
          where: { identificationNumber: input.identificationNumber.trim() },
        });
        if (existingById) {
          throw new ConflictException(
            'A customer with this identification number already exists.',
          );
        }

        // ── Create new customer record ──
        customer = this.customerRepo.create({
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          email,
          dateOfBirth: parseDateToISO(input.dateOfBirth) as any, // pg accepts 'YYYY-MM-DD'
          phone: input.phone?.trim(),
          identificationNumber: input.identificationNumber.trim(),
        });
        customer = await this.customerRepo.save(customer);

        this.logger.log(
          `New customer created: ${customer.id} (${customer.email})`,
        );
      }

      // ── Create account request (PENDING) ──
      const requestNumber = this.generateRequestNumber();
      const accountRequest = this.accountRequestRepo.create({
        requestNumber,
        accountType: input.accountType,
        currency: input.currency || 'USD',
        initialDeposit: input.initialDeposit || 0,
        customerId: customer.id,
        status: RequestStatus.PENDING,
      });
      const saved = await this.accountRequestRepo.save(accountRequest);

      this.logger.log(
        `Account request ${requestNumber} created for customer ${customer.email}`,
      );

      span.setAttribute('customerId', customer.id);
      span.setAttribute('requestId', saved.id);
      span.setAttribute('requestNumber', requestNumber);

      return saved;
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  CUSTOMER LOGIN
  // ═══════════════════════════════════════════════════════════════════

  async customerLogin(input: CustomerLoginInput): Promise<AuthResponse> {
    return this.withSpan('AuthService.customerLogin', async (span) => {
      span.setAttribute('email', input.email);

      const email = input.email.toLowerCase().trim();

      // ── Find customer by email ──
      const customer = await this.customerRepo.findOne({
        where: { email },
      });
      if (!customer) {
        throw new UnauthorizedException('Invalid credentials');
      }

      // ── Validate date of birth ──
      const inputDob = parseDateToISO(input.dateOfBirth);
      const storedDob = normalizeDateToISO(customer.dateOfBirth);
      if (inputDob !== storedDob) {
        throw new UnauthorizedException('Invalid credentials');
      }

      // ── Ensure at least one ACTIVE (approved) account exists ──
      const activeAccount = await this.accountRepo.findOne({
        where: { customerId: customer.id, status: AccountStatus.ACTIVE },
        order: { createdAt: 'DESC' },
      });

      if (!activeAccount) {
        // Provide meaningful feedback based on request status
        const pendingRequest = await this.accountRequestRepo.findOne({
          where: { customerId: customer.id, status: RequestStatus.PENDING },
        });
        if (pendingRequest) {
          throw new UnauthorizedException(
            'Your account application is still pending approval. Please wait for banker review.',
          );
        }

        const rejectedRequest = await this.accountRequestRepo.findOne({
          where: { customerId: customer.id, status: RequestStatus.REJECTED },
          order: { createdAt: 'DESC' },
        });
        if (rejectedRequest) {
          throw new UnauthorizedException(
            'Your account application was rejected. Please contact support or apply again.',
          );
        }

        throw new UnauthorizedException(
          'No approved account found. Please apply for an account first.',
        );
      }

      // ── Generate JWT ──
      const payload = {
        sub: activeAccount.id,
        customerId: customer.id,
        role: Role.CUSTOMER,
        email: customer.email,
      };
      const token = this.jwtService.sign(payload);

      this.logger.log(
        `Customer login successful: ${customer.email} → account ${activeAccount.accountNumber}`,
      );

      span.setAttribute('customerId', customer.id);
      span.setAttribute('accountId', activeAccount.id);

      return {
        token,
        role: Role.CUSTOMER,
        id: activeAccount.id,
        email: customer.email,
        name: `${customer.firstName} ${customer.lastName}`,
        customerId: customer.id,
      };
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  BANKER REGISTER
  // ═══════════════════════════════════════════════════════════════════

  async bankerRegister(input: BankerRegisterInput): Promise<AuthResponse> {
    return this.withSpan('AuthService.bankerRegister', async (span) => {
      span.setAttribute('mobileNumber', input.mobileNumber);

      const mobile = input.mobileNumber.trim();

      // ── Check uniqueness ──
      const existing = await this.bankerRepo.findOne({
        where: { mobileNumber: mobile },
      });
      if (existing) {
        throw new ConflictException(
          'A banker with this mobile number is already registered.',
        );
      }

      // ── Hash password ──
      const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

      // ── Create banker ──
      const banker = this.bankerRepo.create({
        fullName: input.fullName.trim(),
        mobileNumber: mobile,
        passwordHash,
      });
      const saved = await this.bankerRepo.save(banker);

      this.logger.log(
        `New banker registered: ${saved.id} (${saved.fullName})`,
      );

      // ── Generate JWT ──
      const payload = {
        sub: saved.id,
        role: Role.BANKER,
      };
      const token = this.jwtService.sign(payload);

      span.setAttribute('bankerId', saved.id);

      return {
        token,
        role: Role.BANKER,
        id: saved.id,
        name: saved.fullName,
      };
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  BANKER LOGIN
  // ═══════════════════════════════════════════════════════════════════

  async bankerLogin(input: BankerLoginInput): Promise<AuthResponse> {
    return this.withSpan('AuthService.bankerLogin', async (span) => {
      span.setAttribute('mobileNumber', input.mobileNumber);

      const mobile = input.mobileNumber.trim();

      // ── Find banker by mobile ──
      const banker = await this.bankerRepo.findOne({
        where: { mobileNumber: mobile },
      });
      if (!banker) {
        throw new UnauthorizedException('Invalid credentials');
      }

      // ── Validate password ──
      const isPasswordValid = await bcrypt.compare(
        input.password,
        banker.passwordHash,
      );
      if (!isPasswordValid) {
        throw new UnauthorizedException('Invalid credentials');
      }

      // ── Generate JWT ──
      const payload = {
        sub: banker.id,
        role: Role.BANKER,
      };
      const token = this.jwtService.sign(payload);

      this.logger.log(
        `Banker login successful: ${banker.fullName} (${banker.id})`,
      );

      span.setAttribute('bankerId', banker.id);

      return {
        token,
        role: Role.BANKER,
        id: banker.id,
        name: banker.fullName,
      };
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  PRIVATE HELPERS
  // ═══════════════════════════════════════════════════════════════════

  private generateRequestNumber(): string {
    const prefix = 'REQ';
    const ts = Date.now().toString().slice(-8);
    const rand = Math.floor(Math.random() * 10000)
      .toString()
      .padStart(4, '0');
    return `${prefix}${ts}${rand}`;
  }

  private async withSpan<T>(
    spanName: string,
    fn: (span: ReturnType<Tracer['startSpan']>) => Promise<T>,
  ): Promise<T> {
    const span = this.tracer.startSpan(spanName);
    try {
      const result = await fn(span);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error: any) {
      span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
      span.recordException(error);
      throw error;
    } finally {
      span.end();
    }
  }
}
