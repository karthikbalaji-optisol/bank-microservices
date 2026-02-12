import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test', 'staging').default('development'),
  PORT: Joi.number().default(8082),
  DB_HOST: Joi.string().default('localhost'),
  DB_PORT: Joi.number().default(5434),
  DB_USERNAME: Joi.string().default('postgres'),
  DB_PASSWORD: Joi.string().default('postgres'),
  DB_NAME: Joi.string().default('bank_loans'),
  DB_SYNCHRONIZE: Joi.string().default('true'),
  DB_LOGGING: Joi.string().default('true'),
  JWT_SECRET: Joi.string().required(),
  REDIS_HOST: Joi.string().default('localhost'),
  REDIS_PORT: Joi.number().default(6379),
  KAFKA_BROKERS: Joi.string().default('localhost:9092'),
  KAFKA_CLIENT_ID: Joi.string().default('loan-service'),
  KAFKA_CONSUMER_GROUP: Joi.string().default('loan-service-group'),
  OTEL_EXPORTER_OTLP_ENDPOINT: Joi.string().uri().optional(),
  OTEL_SERVICE_NAME: Joi.string().default('loan-service'),
});
