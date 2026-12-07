# ProcureX Code Examples

## Contents

- [Create vendor service](#snippet-01-create-vendor-service)
- [Install vendor service dependencies](#snippet-02-install-vendor-service-dependencies)
- [Register vendor database and service in Compose](#snippet-03-register-vendor-database-and-service-in-compose)
- [Start all services](#snippet-04-start-all-services)
- [Start only the vendor service](#snippet-05-start-only-the-vendor-service)
- [Run the vendor service with hot reload](#snippet-06-run-the-vendor-service-with-hot-reload)
- [OIDC provider environment settings](#snippet-07-oidc-provider-environment-settings)
- [Phase 1 architecture plan](#snippet-08-phase-1-architecture-plan)
- [Scaffold the NestJS monorepo](#snippet-09-scaffold-the-nestjs-monorepo)
- [Install monorepo dependencies](#snippet-10-install-monorepo-dependencies)
- [Monorepo Compose stack](#snippet-11-monorepo-compose-stack)
- [Start the monorepo infrastructure](#snippet-12-start-the-monorepo-infrastructure)
- [Tender entity](#snippet-13-tender-entity)
- [Bid entity](#snippet-14-bid-entity)
- [Two-envelope entities](#snippet-15-two-envelope-entities)
- [Transactional outbox entity](#snippet-16-transactional-outbox-entity)
- [TypeORM CLI data source](#snippet-17-typeorm-cli-data-source)
- [Migration scripts](#snippet-18-migration-scripts)
- [Generate and run the baseline migration](#snippet-19-generate-and-run-the-baseline-migration)
- [End-to-end architecture diagram](#snippet-20-end-to-end-architecture-diagram)
- [Authentication folder structure](#snippet-21-authentication-folder-structure)
- [Roles decorator](#snippet-22-roles-decorator)
- [Public decorator](#snippet-23-public-decorator)
- [Current user decorator](#snippet-24-current-user-decorator)
- [JWT strategy](#snippet-25-jwt-strategy)
- [JWT authentication guard](#snippet-26-jwt-authentication-guard)
- [Roles guard](#snippet-27-roles-guard)
- [Auth service](#snippet-28-auth-service)
- [Auth controller](#snippet-29-auth-controller)
- [Auth module](#snippet-30-auth-module)
- [Register AuthModule](#snippet-31-register-authmodule)
- [Apply guards to the controller](#snippet-32-apply-guards-to-the-controller)
- [S3 storage service](#snippet-33-s3-storage-service)
- [S3 environment variables](#snippet-34-s3-environment-variables)
- [Supplier database schema](#snippet-35-supplier-database-schema)
- [Supplier entity](#snippet-36-supplier-entity)
- [Debarment record entity](#snippet-37-debarment-record-entity)
- [Statutory checkpoints RPC controller](#snippet-38-statutory-checkpoints-rpc-controller)
- [Check supplier eligibility before bid sealing](#snippet-39-check-supplier-eligibility-before-bid-sealing)
- [Supplier registration form](#snippet-40-supplier-registration-form)
- [Start services with the launcher](#snippet-41-start-services-with-the-launcher)
- [Stop the Compose stack](#snippet-42-stop-the-compose-stack)
- [Run the frontend locally](#snippet-43-run-the-frontend-locally)

## Snippets

### Snippet 01: Create vendor service
```bash
pnpm dlx @nestjs/cli new vendor-service --strict --package-manager pnpm --skip-git
cd vendor-service
```

### Snippet 02: Install vendor service dependencies
```bash
pnpm add @nestjs/typeorm typeorm pg class-validator class-transformer
pnpm add -D @types/pg
```

### Snippet 03: Register vendor database and service in Compose
```yaml
  vendor-db:
    image: postgres:17
    env_file:
      - ./compose-env/vendor-db.env
    ports:
      - "5434:5432"
    volumes:
      - vendor_db_data:/var/lib/postgresql/data
    healthcheck:
      test:
        ["CMD-SHELL", 'pg_isready -U "$${POSTGRES_USER}" -d "$${POSTGRES_DB}"']
      interval: 10s
      timeout: 5s
      retries: 5

  vendor-service:
    build:
      context: ..
      dockerfile: infra/service.Dockerfile
      args:
        SERVICE_DIR: vendor-service
    env_file:
      - ../vendor-service/.env
    environment:
      VENDOR_SERVICE_PORT: "3005"
      VENDOR_DB_HOST: vendor-db
      VENDOR_DB_PORT: "5432"
    depends_on:
      vendor-db:
        condition: service_healthy
    labels:
      - traefik.enable=true
      - "traefik.http.routers.vendors.rule=Path(`/api/v1/vendors`) || PathPrefix(`/api/v1/vendors/`)"
      - traefik.http.routers.vendors.entrypoints=web
      - traefik.http.services.vendors.loadbalancer.server.port=3005
    restart: unless-stopped
```

### Snippet 04: Start all services
```bash
./start-all-services.sh
```

### Snippet 05: Start only the vendor service
```bash
docker compose up --build -d vendor-service
```

### Snippet 06: Run the vendor service with hot reload
```bash
cd vendor-service
pnpm install --frozen-lockfile
pnpm run start:dev
```

### Snippet 07: OIDC provider environment settings
```env
OIDC_ISSUER=https://identity.example.com/
OIDC_AUDIENCE=procurex-api
OIDC_JWKS_URI=https://identity.example.com/.well-known/jwks.json
```

### Snippet 08: Phase 1 architecture plan
```text
 1. Scaffolding       2. Infrastructure       3. Shared Domain      4. TypeORM Migrations
 ──────────────       ─────────────────       ────────────────      ─────────────────────
 • NestJS Monorepo    • Docker Compose v2     • Status Enums        • DataSource Config
 • 3 Service Apps     • Dual Postgres DBs     • Monetary Decimal    • Baseline Tables
 • Strict TS & pnpm   • RabbitMQ with Mgt       & UTC Timestamps    • synchronize: false
```

### Snippet 09: Scaffold the NestJS monorepo
```bash
# 1. Scaffold root workspace using pnpm dlx (no global npm installation required)
pnpm dlx @nestjs/cli new procurex --strict --package-manager pnpm --skip-git

cd procurex

# 2. Convert standard app to NestJS Monorepo and generate the 3 discrete services
# (Nest CLI automatically reconfigures nest-cli.json into a monorepo multi-compiler)
pnpm dlx @nestjs/cli generate app tenders-gateway
pnpm dlx @nestjs/cli generate app notification-worker
pnpm dlx @nestjs/cli generate app billing-service

# 3. Clean up the default initial root app if generated, or keep tenders-gateway as root
```

### Snippet 10: Install monorepo dependencies
```bash
# Core architectural dependencies
pnpm add @nestjs/typeorm typeorm pg @nestjs/cqrs @nestjs/microservices amqplib amqp-connection-manager @aws-sdk/client-s3 @aws-sdk/s3-request-presigner dotenv class-validator class-transformer

# Modern development & TypeScript typing dependencies
pnpm add -D @types/pg @types/amqplib ts-node typescript
```

### Snippet 11: Monorepo Compose stack
```yaml
# compose.yaml (Docker Compose v2 standard)
services:
  tenders-db:
    image: postgres:16-alpine
    container_name: procurex_tenders_db
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgrespassword
      POSTGRES_DB: tenders_db
    ports:
      - "5432:5432"
    volumes:
      - tenders_pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d tenders_db"]
      interval: 5s
      timeout: 5s
      retries: 5

  billing-db:
    image: postgres:16-alpine
    container_name: procurex_billing_db
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgrespassword
      POSTGRES_DB: billing_db
    ports:
      - "5433:5432" # Host port 5433 mapped to container 5432
    volumes:
      - billing_pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d billing_db"]
      interval: 5s
      timeout: 5s
      retries: 5

  rabbitmq:
    image: rabbitmq:3.13-management-alpine
    container_name: procurex_rabbitmq
    environment:
      RABBITMQ_DEFAULT_USER: guest
      RABBITMQ_DEFAULT_PASS: guest
    ports:
      - "5672:5672"   # AMQP protocol
      - "15672:15672" # Management Web UI (http://localhost:15672)
    volumes:
      - rabbitmq_data:/var/lib/rabbitmq
    healthcheck:
      test: ["CMD", "rabbitmq-diagnostics", "check_running"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  tenders_pgdata:
  billing_pgdata:
  rabbitmq_data:
```

### Snippet 12: Start the monorepo infrastructure
```bash
docker compose up -d
```

### Snippet 13: Tender entity
```typescript
// apps/tenders-gateway/src/tenders/entities/tender.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  VersionColumn,
  OneToMany,
} from 'typeorm';
import { BidEntity } from './bid.entity.js';

export enum TenderStatus {
  Draft = 'DRAFT',
  Published = 'PUBLISHED',
  Closed = 'CLOSED',
  TechOpened = 'TECH_OPENED',
  FinOpened = 'FIN_OPENED',
  Awarded = 'AWARDED',
  Cancelled = 'CANCELLED',
}

@Entity({ name: 'tenders' })
export class TenderEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Index('idx_tenders_ref_number', { unique: true })
  @Column({ type: 'varchar', length: 64, name: 'reference_number' })
  referenceNumber: string;

  // Exact 18-digit precision, 4 decimal places for currency safety
  @Column({ type: 'numeric', precision: 18, scale: 4, name: 'estimated_budget' })
  estimatedBudget: string;

  @Column({
    type: 'enum',
    enum: TenderStatus,
    default: TenderStatus.Draft,
  })
  status: TenderStatus;

  // Statutory deadline: stored strictly as timestamptz in UTC
  @Column({ type: 'timestamptz', name: 'closing_at' })
  closingAt: Date;

  @Column({ type: 'uuid', name: 'procurement_officer_id' })
  procurementOfficerId: string;

  // Optimistic locking version counter to prevent concurrent overwrite races
  @VersionColumn()
  version: number;

  @OneToMany(() => BidEntity, (bid) => bid.tender)
  bids: BidEntity[];

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;
}
```

### Snippet 14: Bid entity
```typescript
// apps/tenders-gateway/src/tenders/entities/bid.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  Unique,
} from 'typeorm';
import { TenderEntity } from './tender.entity.js';

export enum BidStatus {
  Sealed = 'SEALED',
  TechQualified = 'TECH_QUALIFIED',
  TechDisqualified = 'TECH_DISQUALIFIED',
  Awarded = 'AWARDED',
}

@Entity({ name: 'bids' })
// Database-level constraint: Prevents duplicate bids for the same supplier on a tender
@Unique('uq_tender_supplier', ['tenderId', 'supplierId'])
export class BidEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'tender_id' })
  tenderId: string;

  @ManyToOne(() => TenderEntity, (tender) => tender.bids, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'tender_id' })
  tender: TenderEntity;

  @Index('idx_bids_supplier')
  @Column({ type: 'uuid', name: 'supplier_id' })
  supplierId: string;

  @Column({
    type: 'enum',
    enum: BidStatus,
    default: BidStatus.Sealed,
  })
  status: BidStatus;

  // Technical Score recorded by committee (e.g. 82.50)
  @Column({ type: 'numeric', precision: 5, scale: 2, nullable: true, name: 'tech_score' })
  techScore?: string;

  // Cryptographic receipt generated at submission
  @Column({ type: 'varchar', length: 64, name: 'submission_hash' })
  submissionHash: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'sealed_at' })
  sealedAt: Date;
}
```

### Snippet 15: Two-envelope entities
```typescript
// apps/tenders-gateway/src/tenders/entities/envelopes.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

// Physical Table 1: Technical Proposal (Auditable during TECH_OPENED)
@Entity({ name: 'technical_envelopes' })
export class TechnicalEnvelopeEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column({ type: 'uuid', name: 'bid_id' })
  bidId: string;

  @Column({ type: 'varchar', length: 512, name: 's3_document_key' })
  s3DocumentKey: string;

  @Column({ type: 'varchar', length: 64, name: 'sha256_checksum' })
  sha256Checksum: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;
}

// Physical Table 2: Financial Proposal (Sealed & Encrypted until FIN_OPENED)
@Entity({ name: 'financial_envelopes' })
export class FinancialEnvelopeEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column({ type: 'uuid', name: 'bid_id' })
  bidId: string;

  // Encrypted ciphertext: Prevents rogue DBAs from reading amounts
  @Column({ type: 'text', name: 'encrypted_payload' })
  encryptedPayload: string;

  @Column({ type: 'boolean', default: false, name: 'is_decrypted' })
  isDecrypted: boolean;

  // Populated ONLY after formal statutory opening ceremony
  @Column({ type: 'numeric', precision: 18, scale: 4, nullable: true, name: 'decrypted_amount' })
  decryptedAmount?: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;
}
```

### Snippet 16: Transactional outbox entity
```typescript
// apps/tenders-gateway/src/common/outbox/outbox.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

export enum OutboxStatus {
  Pending = 'PENDING',
  Published = 'PUBLISHED',
  Failed = 'FAILED',
}

@Entity({ name: 'outbox_events' })
export class OutboxEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 128, name: 'aggregate_type' })
  aggregateType: string;

  @Column({ type: 'uuid', name: 'aggregate_id' })
  aggregateId: string;

  @Column({ type: 'varchar', length: 128, name: 'event_type' })
  eventType: string;

  @Column({ type: 'jsonb' })
  payload: Record<string, any>;

  @Index()
  @Column({
    type: 'enum',
    enum: OutboxStatus,
    default: OutboxStatus.Pending,
  })
  status: OutboxStatus;

  @Column({ type: 'int', default: 0, name: 'retry_count' })
  retryCount: number;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;
}
```

### Snippet 17: TypeORM CLI data source
```typescript
// apps/tenders-gateway/src/data-source.ts
import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { resolve } from 'node:path';

config({ path: resolve(process.cwd(), '.env') });

export const TendersDataSource = new DataSource({
  type: 'postgres',
  host: process.env.TENDERS_DB_HOST ?? 'localhost',
  port: Number(process.env.TENDERS_DB_PORT ?? 5432),
  username: process.env.TENDERS_DB_USER ?? 'postgres',
  password: process.env.TENDERS_DB_PASSWORD ?? 'postgrespassword',
  database: process.env.TENDERS_DB_NAME ?? 'tenders_db',
  entities: ['apps/tenders-gateway/src/**/*.entity.ts'],
  migrations: ['apps/tenders-gateway/src/migrations/*.ts'],
  synchronize: false, // MANDATORY: Never true in enterprise setups
  logging: true,
});
```

### Snippet 18: Migration scripts
```json
{
  "scripts": {
    "typeorm": "typeorm --dataSource apps/tenders-gateway/src/data-source.ts",
    "migration:generate": "typeorm migration:generate apps/tenders-gateway/src/migrations/BaselineProcureXSchema --dataSource apps/tenders-gateway/src/data-source.ts",
    "migration:run": "typeorm migration:run --dataSource apps/tenders-gateway/src/data-source.ts",
    "migration:revert": "typeorm migration:revert --dataSource apps/tenders-gateway/src/data-source.ts"
  }
}
```

### Snippet 19: Generate and run the baseline migration
```bash
# Generate the migration diff from your entities
pnpm run migration:generate

# Execute the migration inside tenders_db
pnpm run migration:run
```

### Snippet 20: End-to-end architecture diagram
```text
                      [ Client (Web / Mobile) ]
                                  │
                                  ▼ (1. JWT Auth Header + REST Payload)
       ┌────────────────────────────────────────────────────────┐
       │ Service 1: tenders-gateway (API Gateway & Gateway Core) │
       │ • Validates JWT Claims & Guards (Officer vs. Supplier) │
       │ • Dispatches Commands to CQRS Write Stack              │
       │ • Issues S3 Presigned Upload Signatures               │
       └──────────────┬──────────────────────────┬──────────────┘
                      │                          │
   2. Synchronous TCP │                          │ 4. SQL MED (`postgres_fdw`)
      Budget Escrow   │                          │    Cross-DB Joins
                      ▼                          ▼
       ┌────────────────────────┐     ┌────────────────────────┐
       │ Service 3: billing-service │     │ tenders_db             │
       │ • Manages billing_db   │     │ • `tenders`, `bids`    │
       │ • Treasury Allocations │     │ • `tender_analytics_mv`│
       └────────────────────────┘     │ • `foreign_invoices`   │
                                      └───────────┬────────────┘
                                                  │
                                                  │ 3. Atomic Outbox Event
                                                  ▼
                                      ┌────────────────────────┐
                                      │ RabbitMQ Message Broker│
                                      └───────────┬────────────┘
                                                  │
                                                  ▼ (AMQP Consumer)
                                      ┌────────────────────────┐
                                      │ Service 2:             │
                                      │ notification-worker    │
                                      └────────────────────────┘
```

### Snippet 21: Authentication folder structure
```text
apps/tenders-gateway/src/auth/
├── decorators/
│   ├── roles.decorator.ts
│   ├── current-user.decorator.ts
│   └── public.decorator.ts
├── guards/
│   ├── jwt-auth.guard.ts
│   └── roles.guard.ts
├── strategies/
│   └── jwt.strategy.ts
├── auth.controller.ts
├── auth.service.ts
└── auth.module.ts
```

### Snippet 22: Roles decorator
```typescript
import { SetMetadata } from '@nestjs/common';

export enum UserRole {
  ProcurementOfficer = 'PROCUREMENT_OFFICER',
  Supplier = 'SUPPLIER',
  Admin = 'ADMIN',
}

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
```

### Snippet 23: Public decorator
```typescript
import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
```

### Snippet 24: Current user decorator
```typescript
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UserRole } from './roles.decorator.js';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  orgId?: string;
}

export const CurrentUser = createParamDecorator(
  (data: keyof JwtPayload | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as JwtPayload;
    return data ? user?.[data] : user;
  },
);
```

### Snippet 25: JWT strategy
```typescript
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { JwtPayload } from '../decorators/current-user.decorator.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET ?? 'procurex_jwt_secret_key_2026',
    });
  }

  async validate(payload: JwtPayload): Promise<JwtPayload> {
    if (!payload.sub || !payload.role) {
      throw new UnauthorizedException('Malformed or invalid JWT claims payload');
    }
    return payload;
  }
}
```

### Snippet 26: JWT authentication guard
```typescript
import { Injectable, ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    return super.canActivate(context);
  }
}
```

### Snippet 27: Roles guard
```typescript
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, UserRole } from '../decorators/roles.decorator.js';
import { JwtPayload } from '../decorators/current-user.decorator.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    const jwtUser = user as JwtPayload;

    if (!jwtUser || !jwtUser.role) {
      throw new ForbiddenException('Access Denied: Missing user claims context');
    }

    const hasRole = requiredRoles.includes(jwtUser.role);
    if (!hasRole) {
      throw new ForbiddenException(
        `Access Denied: Endpoint requires [${requiredRoles.join(', ')}]. User role is '${jwtUser.role}'`,
      );
    }

    return true;
  }
}
```

### Snippet 28: Auth service
```typescript
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from './decorators/roles.decorator.js';

@Injectable()
export class AuthService {
  constructor(private readonly jwtService: JwtService) {}

  async login(email: string, roleInput?: UserRole) {
    // Defaults role to PROCUREMENT_OFFICER for initial registration/testing
    const role = roleInput ?? UserRole.ProcurementOfficer;
    const userId = `usr_${Date.now().toString(36)}`;

    const payload = {
      sub: userId,
      email,
      role,
    };

    return {
      accessToken: this.jwtService.sign(payload),
      user: {
        id: userId,
        email,
        role,
      },
    };
  }
}
```

### Snippet 29: Auth controller
```typescript
import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { Public } from './decorators/public.decorator.js';
import { UserRole } from './decorators/roles.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() body: { email: string; role?: UserRole }) {
    return this.authService.login(body.email, body.role);
  }
}
```

### Snippet 30: Auth module
```typescript
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({
      secret: process.env.JWT_SECRET ?? 'procurex_jwt_secret_key_2026',
      signOptions: { expiresIn: '8h' },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, JwtAuthGuard, RolesGuard],
  exports: [AuthService, JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
```

### Snippet 31: Register AuthModule
```typescript
// apps/tenders-gateway/src/tenders-gateway.module.ts
import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
// ... remaining imports ...

@Module({
  imports: [
    AuthModule,
    // ... CqrsModule, TypeOrmModule, ClientsModule ...
  ],
  controllers: [TendersGatewayController],
  providers: [/* ... handlers ... */],
})
export class TendersGatewayModule {}
```

### Snippet 32: Apply guards to the controller
```typescript
// apps/tenders-gateway/src/tenders-gateway.controller.ts
import { Controller, Post, Get, Param, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard.js';
import { RolesGuard } from './auth/guards/roles.guard.js';
import { Roles, UserRole } from './auth/decorators/roles.decorator.js';
import { CurrentUser, JwtPayload } from './auth/decorators/current-user.decorator.js';
import { PublisherTenderCommand, SealBidCommand } from './tenders/commands/impl/tender.commands.js';

@Controller({ path: 'tenders', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard) // Global protection across Gateway routes
export class TendersGatewayController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  // Only Procurement Officers can publish tenders and trigger escrow checks
  @Post(':id/publish')
  @Roles(UserRole.ProcurementOfficer, UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async publishTender(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.commandBus.execute(new PublisherTenderCommand(id, user.sub));
  }

  // Suppliers seal bids (Officer or Supplier accounts permitted)
  @Post(':id/bids/seal')
  @Roles(UserRole.Supplier, UserRole.ProcurementOfficer)
  @HttpCode(HttpStatus.CREATED)
  async sealBid(
    @Param('id') tenderId: string,
    @Body() body: { s3Key: string; checksum: string; encryptedFinancial: string },
    @CurrentUser() user: JwtPayload,
  ) {
    return this.commandBus.execute(
      new SealBidCommand(tenderId, user.sub, body.s3Key, body.checksum, body.encryptedFinancial),
    );
  }
}
```

### Snippet 33: S3 storage service
```typescript
// apps/tenders-gateway/src/common/s3/s3.service.ts
import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';

export interface PresignedUrlResult {
  uploadUrl: string;
  fileKey: string;
  expiresInSeconds: number;
}

@Injectable()
export class S3Service {
  private readonly logger = new Logger(S3Service.name);
  private readonly s3Client: S3Client;
  private readonly bucketName: string;

  constructor() {
    this.bucketName = process.env.AWS_S3_BUCKET_NAME ?? 'procurex-tender-vault';

    const endpoint = process.env.AWS_S3_ENDPOINT; // Set this in Coolify .env (e.g. http://minio:9000)

    this.s3Client = new S3Client({
      region: process.env.AWS_REGION ?? 'us-east-1',
      endpoint: endpoint ? endpoint : undefined, // Coolify / MinIO self-hosted URL
      forcePathStyle: Boolean(endpoint), // MANDATORY for MinIO / Coolify path-style buckets
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID ?? 'minioadmin',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? 'minioadmin',
      },
    });
  }

  async generatePresignedUploadUrl(
    tenderId: string,
    filename: string,
    contentType: string,
  ): Promise<PresignedUrlResult> {
    const sanitizedFilename = filename.replace(/[^a-zA-Z0-9.-]/g, '_');
    const fileKey = `tenders/${tenderId}/${randomUUID()}_${sanitizedFilename}`;
    const expiresInSeconds = 900; // 15 minutes

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: fileKey,
      ContentType: contentType,
    });

    try {
      const uploadUrl = await getSignedUrl(this.s3Client, command, {
        expiresIn: expiresInSeconds,
      });

      this.logger.log(`Issued pre-signed PUT URL for key: ${fileKey}`);

      return {
        uploadUrl,
        fileKey,
        expiresInSeconds,
      };
    } catch (error: any) {
      this.logger.error(`Presigner failure: ${error.message}`);
      throw new BadRequestException('Could not generate secure cloud upload signature');
    }
  }

  async generatePresignedDownloadUrl(fileKey: string): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: fileKey,
    });

    return getSignedUrl(this.s3Client, command, { expiresIn: 3600 });
  }
}
```

### Snippet 34: S3 environment variables
```env
# AWS / Coolify S3 Credentials
AWS_S3_BUCKET_NAME=procurex-tender-vault
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=minioadmin
AWS_SECRET_ACCESS_KEY=minioadmin
# Uncomment and set for Coolify / Self-Hosted MinIO:
AWS_S3_ENDPOINT=http://localhost:9000
```

### Snippet 35: Supplier database schema
```text
┌─────────────────────────────────┐       ┌─────────────────────────────────┐
│           suppliers             │       │        debarment_records        │
├─────────────────────────────────┤       ├─────────────────────────────────┤
│ id: UUID (PK)                   │       │ id: UUID (PK)                   │
│ company_name: VARCHAR(255)      │ 1   * │ supplier_id: UUID (FK)          │
│ tin_number: VARCHAR(32) [UNIQUE]│◄──────┤ sanction_reason: TEXT           │
│ trade_license_no: VARCHAR(64)   │       │ debarred_from: TIMESTAMPTZ      │
│ license_expires_at: TIMESTAMPTZ │       │ debarred_until: TIMESTAMPTZ     │
│ tax_clearance_status: ENUM      │       │ issuing_authority: VARCHAR(128) │
│ agpo_classification: ENUM       │       │ is_active: BOOLEAN              │
│ created_at: TIMESTAMPTZ         │       └─────────────────────────────────┘
└─────────────────────────────────┘
```

### Snippet 36: Supplier entity
```typescript
// apps/supplier-service/src/entities/supplier.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  OneToMany,
} from 'typeorm';
import { DebarmentRecordEntity } from './debarment-record.entity.js';

export enum TaxClearanceStatus {
  Valid = 'VALID',
  Expired = 'EXPIRED',
  UnderAudit = 'UNDER_AUDIT',
}

export enum AgpoClassification {
  None = 'NONE',
  Youth = 'YOUTH',
  Women = 'WOMEN',
  Pwd = 'PERSONS_WITH_DISABILITIES',
  Sme = 'SMALL_MEDIUM_ENTERPRISE',
}

@Entity({ name: 'suppliers' })
export class SupplierEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'user_id', unique: true })
  userId: string; // Links 1:1 to the Auth identity in tenders-gateway

  @Column({ type: 'varchar', length: 255, name: 'company_name' })
  companyName: string;

  @Index('idx_supplier_tin', { unique: true })
  @Column({ type: 'varchar', length: 32, name: 'tin_number' })
  tinNumber: string; // Tax Identification Number

  @Column({ type: 'varchar', length: 64, name: 'trade_license_number' })
  tradeLicenseNumber: string;

  @Column({ type: 'timestamptz', name: 'license_expires_at' })
  licenseExpiresAt: Date;

  @Column({
    type: 'enum',
    enum: TaxClearanceStatus,
    default: TaxClearanceStatus.Valid,
    name: 'tax_clearance_status',
  })
  taxClearanceStatus: TaxClearanceStatus;

  // Socio-economic classification for statutory price preferences (e.g. 7.5% - 15% preference margins)
  @Column({
    type: 'enum',
    enum: AgpoClassification,
    default: AgpoClassification.None,
    name: 'agpo_classification',
  })
  agpoClassification: AgpoClassification;

  @OneToMany(() => DebarmentRecordEntity, (debarment) => debarment.supplier)
  debarments: DebarmentRecordEntity[];

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;
}
```

### Snippet 37: Debarment record entity
```typescript
// apps/supplier-service/src/entities/debarment-record.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { SupplierEntity } from './supplier.entity.js';

@Entity({ name: 'debarment_records' })
export class DebarmentRecordEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'supplier_id' })
  supplierId: string;

  @ManyToOne(() => SupplierEntity, (supplier) => supplier.debarments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'supplier_id' })
  supplier: SupplierEntity;

  @Column({ type: 'text', name: 'sanction_reason' })
  sanctionReason: string; // e.g. "Fraudulent document submission under Procurement Directive Section 42"

  @Column({ type: 'varchar', length: 128, name: 'issuing_authority' })
  issuingAuthority: string; // e.g. "Federal Public Procurement & Property Authority (FPPA)"

  @Column({ type: 'timestamptz', name: 'debarred_from' })
  debarredFrom: Date;

  @Column({ type: 'timestamptz', name: 'debarred_until' })
  debarredUntil: Date;

  @Index('idx_debarment_active')
  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive: boolean;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;
}
```

### Snippet 38: Statutory checkpoints RPC controller
```typescript
// apps/supplier-service/src/supplier.controller.ts
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan, LessThanOrEqual } from 'typeorm';
import { SupplierEntity, TaxClearanceStatus } from './entities/supplier.entity.js';
import { DebarmentRecordEntity } from './entities/debarment-record.entity.js';

export interface VerifyEligibilityPayload {
  supplierId: string;
  checkpoint: 'REGISTRATION' | 'BID_SEAL' | 'PRE_AWARD';
}

export interface EligibilityResponse {
  isEligible: boolean;
  reason?: string;
  companyName: string;
  tinNumber: string;
  agpoClassification: string;
}

@Controller()
export class SupplierController {
  private readonly logger = new Logger(SupplierController.name);

  constructor(
    @InjectRepository(SupplierEntity)
    private readonly supplierRepo: Repository<SupplierEntity>,
    @InjectRepository(DebarmentRecordEntity)
    private readonly debarmentRepo: Repository<DebarmentRecordEntity>,
  ) {}

  @MessagePattern({ cmd: 'verify_supplier_eligibility' })
  async verifyEligibility(@Payload() data: VerifyEligibilityPayload): Promise<EligibilityResponse> {
    this.logger.log(`[RPC] Verifying eligibility for Supplier #${data.supplierId} at Checkpoint: ${data.checkpoint}`);

    const supplier = await this.supplierRepo.findOne({
      where: { id: data.supplierId },
    });

    if (!supplier) {
      return {
        isEligible: false,
        reason: 'Supplier profile not found in Regulatory Registry',
        companyName: '',
        tinNumber: '',
        agpoClassification: 'NONE',
      };
    }

    // 1. Check active debarment/blacklisting
    const now = new Date();
    const activeDebarment = await this.debarmentRepo.findOne({
      where: {
        supplierId: supplier.id,
        isActive: true,
        debarredFrom: LessThanOrEqual(now),
        debarredUntil: MoreThan(now),
      },
    });

    if (activeDebarment) {
      return {
        isEligible: false,
        reason: `Supplier is DEBARRED by ${activeDebarment.issuingAuthority} until ${activeDebarment.debarredUntil.toISOString()}. Reason: ${activeDebarment.sanctionReason}`,
        companyName: supplier.companyName,
        tinNumber: supplier.tinNumber,
        agpoClassification: supplier.agpoClassification,
      };
    }

    // 2. Check trade license expiration
    if (new Date(supplier.licenseExpiresAt).getTime() <= now.getTime()) {
      return {
        isEligible: false,
        reason: 'Trade license has expired. Submission rejected until license renewal.',
        companyName: supplier.companyName,
        tinNumber: supplier.tinNumber,
        agpoClassification: supplier.agpoClassification,
      };
    }

    // 3. Check tax clearance status
    if (supplier.taxClearanceStatus !== TaxClearanceStatus.Valid) {
      return {
        isEligible: false,
        reason: `Tax clearance status is '${supplier.taxClearanceStatus}'. Must be 'VALID' to submit bids.`,
        companyName: supplier.companyName,
        tinNumber: supplier.tinNumber,
        agpoClassification: supplier.agpoClassification,
      };
    }

    return {
      isEligible: true,
      companyName: supplier.companyName,
      tinNumber: supplier.tinNumber,
      agpoClassification: supplier.agpoClassification,
    };
  }
}
```

### Snippet 39: Check supplier eligibility before bid sealing
```typescript
// Inside SealBidHandler.execute():

// Synchronous RPC check to Supplier Registry Service
const supplierCheck = await firstValueFrom(
  this.supplierClient.send(
    { cmd: 'verify_supplier_eligibility' },
    {
      supplierId: command.supplierId,
      checkpoint: 'BID_SEAL',
    },
  ).pipe(timeout(3000)),
);

if (!supplierCheck?.isEligible) {
  throw new ForbiddenException(`Bid rejected by Compliance Engine: ${supplierCheck?.reason}`);
}
```

### Snippet 40: Supplier registration form
```tsx
// components/register-form.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

export function RegisterForm() {
  const router = useRouter();
  const [role, setRole] = useState<'PROCUREMENT_OFFICER' | 'SUPPLIER'>('SUPPLIER');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    companyName: '',
    tinNumber: '',
    tradeLicenseNumber: '',
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const toastId = toast.loading('Creating account & validating regulatory registry...');

    try {
      const res = await fetch('http://localhost:3000/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          role,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Registration failed');
      }

      toast.success('Account created successfully!', { id: toastId });
      router.push('/tenders');
    } catch (err: any) {
      toast.error(err.message, { id: toastId });
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 border p-6 rounded-lg bg-card shadow-sm max-w-md mx-auto">
      <h2 className="text-xl font-bold">ProcureX Account Registration</h2>

      <div className="space-y-1">
        <Label>Account Role</Label>
        <Select value={role} onValueChange={(v: any) => setRole(v)}>
          <SelectTrigger>
            <SelectValue placeholder="Select Role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="SUPPLIER">Supplier / Bidding Vendor</SelectItem>
            <SelectItem value="PROCUREMENT_OFFICER">Procurement Officer</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label htmlFor="name">Full Name / Officer Name</Label>
        <Input
          id="name"
          placeholder="John Doe"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          required
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="email">Work Email</Label>
        <Input
          id="email"
          type="email"
          placeholder="john@company.com"
          value={formData.email}
          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          required
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          value={formData.password}
          onChange={(e) => setFormData({ ...formData, password: e.target.value })}
          required
        />
      </div>

      {/* Supplier Specific Fields */}
      {role === 'SUPPLIER' && (
        <div className="space-y-4 border-t pt-4">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase">Company Compliance Details</h3>
          <div className="space-y-1">
            <Label htmlFor="company">Registered Company Name</Label>
            <Input
              id="company"
              placeholder="Acme Trading PLC"
              value={formData.companyName}
              onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="tin">Tax Identification Number (TIN)</Label>
            <Input
              id="tin"
              placeholder="0012345678"
              value={formData.tinNumber}
              onChange={(e) => setFormData({ ...formData, tinNumber: e.target.value })}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="license">Trade License Number</Label>
            <Input
              id="license"
              placeholder="TL-2026-8899"
              value={formData.tradeLicenseNumber}
              onChange={(e) => setFormData({ ...formData, tradeLicenseNumber: e.target.value })}
              required
            />
          </div>
        </div>
      )}

      <Button type="submit" className="w-full">
        Register Account
      </Button>
    </form>
  );
}
```

### Snippet 41: Start services with the launcher
```bash
./start-all-services.sh
```

### Snippet 42: Stop the Compose stack
```bash
docker compose --env-file infra/compose-env/seaweedfs.env \
  -f infra/compose.yaml down
```

### Snippet 43: Run the frontend locally
```bash
cd procure-x-frontend
pnpm install --frozen-lockfile
pnpm dev
```
