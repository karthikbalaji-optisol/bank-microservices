import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test', 'staging')
    .default('development'),
  PORT: Joi.number().default(8080),

  // JWT
  JWT_SECRET: Joi.string().required(),
  JWT_EXPIRATION: Joi.string().default('3600s'),

  // Subgraph URLs
  ACCOUNT_SERVICE_URL: Joi.string()
    .uri()
    .default('http://localhost:8081/graphql'),
  LOAN_SERVICE_URL: Joi.string()
    .uri()
    .default('http://localhost:8082/graphql'),
  CARD_SERVICE_URL: Joi.string()
    .uri()
    .default('http://localhost:8083/graphql'),

  // Rate limiting
  RATE_LIMIT_MAX_REQUESTS: Joi.number().default(100),
  RATE_LIMIT_WINDOW_MS: Joi.number().default(60000),

  // OpenTelemetry
  OTEL_EXPORTER_OTLP_ENDPOINT: Joi.string().uri().optional(),
  OTEL_SERVICE_NAME: Joi.string().default('bank-gateway'),
});
