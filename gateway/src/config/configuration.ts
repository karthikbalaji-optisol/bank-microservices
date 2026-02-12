export default () => ({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '8080', 10) || 8080,
  jwt: {
    secret: process.env.JWT_SECRET,
    expiration: process.env.JWT_EXPIRATION || '3600s',
  },
  services: {
    account: process.env.ACCOUNT_SERVICE_URL || 'http://localhost:8081/graphql',
    loan: process.env.LOAN_SERVICE_URL || 'http://localhost:8082/graphql',
    card: process.env.CARD_SERVICE_URL || 'http://localhost:8083/graphql',
  },
  rateLimit: {
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
  },
  otel: {
    endpoint:
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT ||
      'http://localhost:4318/v1/traces',
    serviceName: process.env.OTEL_SERVICE_NAME || 'bank-gateway',
  },
});
