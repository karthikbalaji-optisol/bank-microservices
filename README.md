# Banking Microservices Platform

A production-ready banking system built with **NestJS**, **Apollo Federation v2**, **PostgreSQL**, **Redis**, **Kafka**, and **OpenTelemetry**.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     Client Applications                      │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                   API Gateway (:8080)                         │
│              Apollo Federation Gateway                        │
│         JWT Validation · Header Forwarding                   │
│            IntrospectAndCompose · CORS                       │
└────┬──────────────────┬──────────────────┬──────────────────┘
     │                  │                  │
     ▼                  ▼                  ▼
┌──────────┐    ┌──────────┐    ┌──────────┐
│ Account  │    │   Loan   │    │   Card   │
│ Service  │    │ Service  │    │ Service  │
│  (:8081) │    │  (:8082) │    │  (:8083) │
│          │    │          │    │          │
│ GraphQL  │    │ GraphQL  │    │ GraphQL  │
│ Subgraph │    │ Subgraph │    │ Subgraph │
└────┬─────┘    └────┬─────┘    └────┬─────┘
     │               │               │
     ▼               ▼               ▼
┌──────────┐  ┌──────────┐  ┌──────────┐
│PostgreSQL│  │PostgreSQL│  │PostgreSQL│
│  :5432   │  │  :5433   │  │  :5434   │
│bank_accts│  │bank_loans│  │bank_cards│
└──────────┘  └──────────┘  └──────────┘

Shared Infrastructure:
┌───────────┐  ┌───────────┐  ┌───────────┐
│   Redis   │  │   Kafka   │  │  Jaeger   │
│   :6379   │  │   :9092   │  │  :16686   │
│  Caching  │  │  Events   │  │  Tracing  │
└───────────┘  └───────────┘  └───────────┘
```

## Services

| Service | Port | Description | Database |
|---------|------|-------------|----------|
| **Gateway** | 8080 | Apollo Federation Gateway, JWT validation, header forwarding | - |
| **Account Service** | 8081 | Customer & account management | `bank_accounts` (PostgreSQL :5432) |
| **Loan Service** | 8082 | Loan applications & payments | `bank_loans` (PostgreSQL :5433) |
| **Card Service** | 8083 | Card issuing & transactions | `bank_cards` (PostgreSQL :5434) |

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | NestJS 10 |
| API Layer | GraphQL (Apollo Federation v2) |
| Database | PostgreSQL 16 (TypeORM) |
| Cache | Redis 7 |
| Messaging | Apache Kafka (KRaft mode) |
| Auth | JWT (Passport.js) |
| Tracing | OpenTelemetry → Jaeger |
| Health | @nestjs/terminus |

## Prerequisites

- **Node.js** >= 18
- **Docker** & **Docker Compose** (for infrastructure)
- **npm** >= 9

## Quick Start

### 1. Start Infrastructure

```bash
docker-compose up -d
```

This starts:
- 3 PostgreSQL instances (ports 5432, 5433, 5434)
- Redis (port 6379)
- Kafka in KRaft mode (port 9092)
- Jaeger for tracing (UI at http://localhost:16686)

### 2. Configure Environment

Copy the `.env.example` file in each service directory and customize:

```bash
cp gateway/.env.example gateway/.env
cp account-service/.env.example account-service/.env
cp loan-service/.env.example loan-service/.env
cp card-service/.env.example card-service/.env
```

**Important:** Update `JWT_SECRET` with a strong, shared secret across all services.

### 3. Install Dependencies

```bash
cd gateway && npm install && cd ..
cd account-service && npm install && cd ..
cd loan-service && npm install && cd ..
cd card-service && npm install && cd ..
```

### 4. Start Services

Start each service in a separate terminal (order matters — start subgraphs first):

```bash
# Terminal 1 - Account Service
cd account-service && npm run start:dev

# Terminal 2 - Loan Service
cd loan-service && npm run start:dev

# Terminal 3 - Card Service
cd card-service && npm run start:dev

# Terminal 4 - Gateway (start after subgraphs are ready)
cd gateway && npm run start:dev
```

### 5. Access GraphQL Playground

- **Federated Gateway**: http://localhost:8080/graphql
- **Account Service**: http://localhost:8081/graphql
- **Loan Service**: http://localhost:8082/graphql
- **Card Service**: http://localhost:8083/graphql

## Federation Schema

### Account Service (Owns)
- `Account` — Bank accounts with balance, currency, status
- `Customer` — Customer profiles with identification

### Loan Service (Extends Account, Customer)
- `Loan` — Loan applications with terms, rates, status
- `LoanPayment` — Individual payment records
- `Account.loans` — Federated field
- `Customer.loans` — Federated field

### Card Service (Extends Account, Customer)
- `Card` — Debit/Credit/Prepaid cards
- `CardTransaction` — Transaction records
- `Account.cards` — Federated field
- `Customer.cards` — Federated field

## Authentication & Authorization

### JWT Token Structure

```json
{
  "sub": "user-uuid",
  "email": "user@bank.com",
  "role": "BANKER"
}
```

### Roles

| Role | Permissions |
|------|------------|
| `BANKER` | Full CRUD on all entities |
| `CUSTOMER` | Read own accounts, cards, loans; create transactions |

### Usage

Include the JWT token in the `Authorization` header:

```
Authorization: Bearer <your-jwt-token>
```

## Health Checks

Each service exposes a health endpoint:

```bash
# Gateway (checks all subgraphs)
curl http://localhost:8080/health

# Individual services (checks database)
curl http://localhost:8081/health
curl http://localhost:8082/health
curl http://localhost:8083/health
```

## Kafka Event Topics

| Topic | Producer | Description |
|-------|----------|-------------|
| `account.created` | Account Service | New account created |
| `account.updated` | Account Service | Account status changed |
| `customer.created` | Account Service | New customer registered |
| `loan.created` | Loan Service | New loan application |
| `loan.updated` | Loan Service | Loan status changed |
| `loan.payment.created` | Loan Service | Loan payment recorded |
| `card.created` | Card Service | New card issued |
| `card.updated` | Card Service | Card status changed |
| `card.transaction.created` | Card Service | Card transaction recorded |

## Observability

### OpenTelemetry Tracing

All services export traces to Jaeger via OTLP HTTP.

- **Jaeger UI**: http://localhost:16686
- **OTLP Endpoint**: http://localhost:4318/v1/traces

Auto-instrumented:
- HTTP requests
- Express middleware
- NestJS lifecycle
- GraphQL operations
- PostgreSQL queries
- Redis commands

## Project Structure

```
bank/
├── docker-compose.yml          # Infrastructure (PG, Redis, Kafka, Jaeger)
├── README.md
│
├── gateway/                    # API Gateway (:8080)
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts
│   │   ├── config/            # Configuration & validation
│   │   ├── auth/              # JWT strategy, guards, decorators
│   │   ├── graphql/           # Federation data source
│   │   ├── health/            # Health check controller
│   │   └── tracing/           # OpenTelemetry setup
│   └── package.json
│
├── account-service/            # Account Service (:8081)
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts
│   │   ├── config/            # Configuration & validation
│   │   ├── common/            # Guards, decorators, strategies
│   │   ├── account/           # Account entity, resolver, service, repository
│   │   ├── customer/          # Customer entity, resolver, service, repository
│   │   ├── health/            # Health check
│   │   ├── kafka/             # Producer & consumer
│   │   ├── redis/             # Redis service
│   │   └── tracing/           # OpenTelemetry setup
│   └── package.json
│
├── loan-service/               # Loan Service (:8082)
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts
│   │   ├── config/
│   │   ├── common/
│   │   ├── loan/              # Loan entity + federation resolvers
│   │   ├── loan-payment/      # Payment entity & resolver
│   │   ├── health/
│   │   ├── kafka/
│   │   ├── redis/
│   │   └── tracing/
│   └── package.json
│
└── card-service/               # Card Service (:8083)
    ├── src/
    │   ├── main.ts
    │   ├── app.module.ts
    │   ├── config/
    │   ├── common/
    │   ├── card/              # Card entity + federation resolvers
    │   ├── transaction/       # Transaction entity & resolver
    │   ├── health/
    │   ├── kafka/
    │   ├── redis/
    │   └── tracing/
    └── package.json
```

## Building for Production

```bash
# Build each service
cd gateway && npm run build
cd account-service && npm run build
cd loan-service && npm run build
cd card-service && npm run build

# Run production builds
cd gateway && npm run start:prod
cd account-service && npm run start:prod
cd loan-service && npm run start:prod
cd card-service && npm run start:prod
```

## Environment Variables

All services share these common variables:

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment | `development` |
| `PORT` | Service port | Service-specific |
| `JWT_SECRET` | JWT signing secret | **Required** |
| `REDIS_HOST` | Redis host | `localhost` |
| `REDIS_PORT` | Redis port | `6379` |
| `KAFKA_BROKERS` | Kafka broker list | `localhost:9092` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | OTLP trace endpoint | `http://localhost:4318/v1/traces` |

Database services additionally use:

| Variable | Description |
|----------|-------------|
| `DB_HOST` | PostgreSQL host |
| `DB_PORT` | PostgreSQL port |
| `DB_USERNAME` | Database user |
| `DB_PASSWORD` | Database password |
| `DB_NAME` | Database name |
| `DB_SYNCHRONIZE` | Auto-sync schema (disable in production) |
| `DB_LOGGING` | Enable SQL logging |

## License

Private — All rights reserved.
