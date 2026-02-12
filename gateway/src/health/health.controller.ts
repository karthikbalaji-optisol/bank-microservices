import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService, HttpHealthIndicator } from '@nestjs/terminus';
import { ConfigService } from '@nestjs/config';

@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly http: HttpHealthIndicator,
    private readonly configService: ConfigService,
  ) {}

  @Get()
  @HealthCheck()
  check() {
    return this.health.check([
      () =>
        this.http.pingCheck(
          'account-service',
          `${this.configService.get<string>('services.account', 'http://localhost:8081/graphql').replace('/graphql', '')}/health`,
        ),
      () =>
        this.http.pingCheck(
          'loan-service',
          `${this.configService.get<string>('services.loan', 'http://localhost:8082/graphql').replace('/graphql', '')}/health`,
        ),
      () =>
        this.http.pingCheck(
          'card-service',
          `${this.configService.get<string>('services.card', 'http://localhost:8083/graphql').replace('/graphql', '')}/health`,
        ),
    ]);
  }
}
