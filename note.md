
# ProcureX End-to-End Architectural Walkthrough

```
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

---

## Layer 1: Authentication, Identity & Authorization

Before any business logic runs, the system enforces identity boundaries using **JSON Web Tokens (JWT)** and **Claims-Based Role-Based Access Control (RBAC)**.

### 1. Token Issuance & Claims
* When a user registers or logs in, the authentication handler issues a digitally signed JWT.
* The token payload contains immutable identity claims:
  * **Subject (`sub`)**: The unique user ID.
  * **Role (`role`)**: Explicitly assigned as **`PROCUREMENT_OFFICER`** (default for administrative/evaluation staff) or **`SUPPLIER`** (vendor submission account).
  * **Organization ID (`orgId`)**: Links the user to a specific government agency or private vendor entity.

### 2. Request Interception & Security Guards
* Every HTTP request to the API Gateway carries the token in the `Authorization: Bearer <token>` header.
* **Global Auth Guard**: Intercepts the request before it reaches any controller. It verifies the cryptographic signature, checks token expiration, and attaches the decoded user context to the request.
* **Roles Guard**: Inspects the route metadata. If a route is decorated for `PROCUREMENT_OFFICER` (e.g., publishing a tender or creating a draft), any attempt by a `SUPPLIER` token is immediately rejected with an `HTTP 403 Forbidden` status.

---

## Layer 2: Microservice Boundaries & Communication Topology

ProcureX separates responsibilities into three autonomous services to isolate failure domains and scale resources asymmetrically:

1. **`tenders-gateway` (API Gateway & Core Domain)**: The public-facing entry point. Handles HTTP REST routing, authentication, CQRS command dispatching, S3 URL signing, and the Transactional Outbox producer.
2. **`billing-service` (Financial Ledger)**: An internal RPC microservice. It manages its own isolated database (`billing_db`) and exposes internal TCP endpoints for treasury checks and invoice tracking.
3. **`notification-worker` (Event Consumer)**: An asynchronous background worker connected to RabbitMQ. It exposes no public HTTP ports, consuming events to send batch emails, log audit entries, and route failures to Dead Letter Queues (DLQ).

---

## Layer 3: Step-by-Step Lifecycle (The Complete Journey)

### Step 1: Requisition & Tender Creation (`DRAFT` State)
1. A Procurement Officer opens the Planning module and submits a new solicitation requisition.
2. The Gateway validates the officer's JWT role and dispatches a **Create Tender Command**.
3. The system saves the tender in **`tenders_db`** with the initial status set to **`DRAFT`**. At this stage, the tender is purely internal—no events are emitted, and suppliers cannot see it.

---

### Step 2: Tender Publication & Synchronous Escrow Gate (`PUBLISHED` State)
1. The officer clicks **"Publish Tender"**.
2. **Finite State Machine (FSM) Guard**: The system verifies that the tender is currently in `DRAFT` status and that the statutory closing deadline is set to a future UTC timestamp.
3. **Synchronous Internal RPC Handshake (TCP)**:
   * The Gateway calls `billing-service` over an internal TCP connection to verify budget availability.
   * `billing-service` checks treasury reserves in `billing_db` and returns an approved **Escrow Reference Number**.
4. **Atomic Local Transaction**:
   * The Gateway updates the tender status from `DRAFT` to **`PUBLISHED`**.
   * Within the **exact same PostgreSQL ACID transaction**, the Gateway writes a serialized event record (`tender.published`) into the local `outbox_events` table.
   * *Why this matters*: Either both the status change and event record are saved, or neither is. This eliminates the "dual-write problem" where a database update succeeds but a network blip drops the message.

---

### Step 3: Outbox Relay & Asynchronous Event Processing
1. A background polling engine inside the Gateway scans the `outbox_events` table every 2 seconds for pending records.
2. It picks up the `tender.published` event and emits it to the **RabbitMQ Topic Exchange**.
3. Once the broker confirms receipt, the outbox record is marked as `PUBLISHED`.
4. **`notification-worker`** consumes the message from `tenders_queue`:
   * It logs the publication and simulates batch email invitations to all registered suppliers.
   * **Manual Acknowledgments (`ACK / NACK`)**: The worker only sends an `ACK` to RabbitMQ *after* successful processing. If an unhandled exception occurs, it issues a `NACK`, routing the failed payload straight to `tenders_dlq` (Dead Letter Queue) for investigation.

---

### Step 4: Direct-to-Cloud S3 Document Vaulting
When a supplier prepares to submit a multi-megabyte technical PDF, routing large binary files through Node.js would consume server RAM and risk gateway timeouts. ProcureX uses a **Direct-to-Storage Pattern**:

1. **Presigned URL Request**: The supplier's browser sends lightweight metadata (filename, MIME type, file size) to the Gateway.
2. **Cryptographic Signing Authority**: The Gateway verifies the supplier's token and generates a short-lived (15-minute) **AWS S3 Presigned `PUT` URL** using AWS Signature V4.
3. **Direct Binary Stream**: The supplier's browser streams the file directly to the private S3 bucket (`procurex-tender-vault`), completely bypassing the API Gateway.
4. **Client-Side SHA-256 Checksum**: The browser computes a cryptographic hash of the document bytes before upload, storing it locally as a receipt.

---

### Step 5: Two-Envelope Cryptographic Bid Sealing (`SEALED` State)
1. The supplier calls the **Seal Bid** endpoint, passing the S3 file key, the SHA-256 checksum, and their encrypted financial offer.
2. **Authoritative Server UTC Check**: The Gateway checks the current server time against `closing_at`. Only server UTC is trusted—client browser clocks are ignored.
3. **Database Unique Constraint**: PostgreSQL enforces a composite unique constraint (`tender_id` + `supplier_id`), preventing a supplier from submitting multiple competing bids for the same tender via race conditions.
4. **Physical Two-Envelope Separation**:
   * **Technical Envelope**: Saved in `technical_envelopes` with the S3 key and SHA-256 checksum.
   * **Financial Envelope**: Saved in `financial_envelopes` as encrypted ciphertext (`is_decrypted = false`). This ensures that even rogue database administrators cannot read financial bid prices prior to the formal opening ceremony.
5. An event (`bid.sealed`) is written to the Outbox table for asynchronous audit processing.

---

### Step 6: CQRS Read Stack & Materialized View Performance
When users browse active solicitations or view analytics dashboards (`GET /tenders/analytics`):

1. The query bypasses the transactional `tenders` and `bids` tables entirely.
2. Instead, the QueryBus reads from **`tender_analytics_mv`**, an on-disk **PostgreSQL Materialized View** that pre-calculates and flattens tender titles, budgets, statuses, deadlines, and total bid counts.
3. **Concurrent Background Refreshes**: A background scheduled task periodically executes `REFRESH MATERIALIZED VIEW CONCURRENTLY`. The `CONCURRENTLY` keyword uses a unique index to update the view without placing read-locks on the view, giving users sub-millisecond dashboard page loads even while heavy writes occur.

---

### Step 7: Cross-Database Data Federation (`postgres_fdw`)
When an auditor or officer views a tender's financial ledger (`GET /tenders/:id/billing`):

1. The system needs to combine tender metadata from `tenders_db` (Port 5432) with invoice status records from `billing_db` (Port 5433).
2. Rather than fetching datasets into Node.js memory and joining them with JavaScript `.map()` or `.filter()`, the Gateway relies on **PostgreSQL Foreign Data Wrapper (`postgres_fdw`)**.
3. `tenders_db` treats the remote `invoices` table as a local foreign table (`foreign_invoices`).
4. When the SQL query executes, the PostgreSQL query engine uses **Remote Predicate Pushdown** over the native wire protocol (`libpq`) to join, filter, and fetch only the required combined rows directly at the database layer.

---

## Summary of Architectural Guarantees

| Capability | How ProcureX Guarantees It |
| :--- | :--- |
| **Security & Identity** | Signed JWT claims validated at Gateway via NestJS Guards. |
| **Budget Safety** | Synchronous TCP RPC check against `billing-service` before publication. |
| **Reliable Messaging** | Transactional Outbox pattern (ACID unit) + RabbitMQ manual ACK / DLQ routing. |
| **Infrastructure Scalability** | Direct-to-S3 uploads via Presigned URLs, keeping Node.js stateless and fast. |
| **Legal Non-Repudiation** | Client-side SHA-256 document hashing and physical two-envelope encryption. |
| **High Read Performance** | CQRS Read Stack querying concurrently refreshed PostgreSQL Materialized Views. |
| **Zero In-Memory Joins** | `postgres_fdw` pushing cross-database joins down to the PostgreSQL engine. |

---


Here is the complete walkthrough for setting up **Authentication with Passport JWT & Roles** in `tenders-gateway`, followed by the exact setup required for **Coolify / MinIO S3 integration**.

---

# Part 1: Authentication Code Setup in `tenders-gateway`

We keep authentication inside **`tenders-gateway`** (the API Gateway / BFF) so every incoming request is validated in-memory before reaching any controllers, CQRS command buses, or microservice RPC transports.

### Folder Structure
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

---

### Step 1: Enums & Decorators

#### 1. Roles Decorator (`apps/tenders-gateway/src/auth/decorators/roles.decorator.ts`)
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

#### 2. Public Decorator (`apps/tenders-gateway/src/auth/decorators/public.decorator.ts`)
Allows specific routes (like `/login`, `/register`, or public tender listings) to bypass JWT verification:
```typescript
import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
```

#### 3. Current User Decorator (`apps/tenders-gateway/src/auth/decorators/current-user.decorator.ts`)
Injects the validated user payload directly into controller parameters:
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

---

### Step 2: Passport Strategy & Security Guards

#### 1. JWT Strategy (`apps/tenders-gateway/src/auth/strategies/jwt.strategy.ts`)
Extracts and verifies the `Authorization: Bearer <token>` header:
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

#### 2. JWT Auth Guard (`apps/tenders-gateway/src/auth/guards/jwt-auth.guard.ts`)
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

#### 3. Roles Guard (`apps/tenders-gateway/src/auth/guards/roles.guard.ts`)
Enforces role boundaries (e.g., preventing Suppliers from publishing tenders):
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

---

### Step 3: Auth Service, Controller, and Module

#### 1. Auth Service (`apps/tenders-gateway/src/auth/auth.service.ts`)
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

#### 2. Auth Controller (`apps/tenders-gateway/src/auth/auth.controller.ts`)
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

#### 3. Auth Module (`apps/tenders-gateway/src/auth/auth.module.ts`)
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

---

### Step 4: Register Auth in `tenders-gateway.module.ts` and `tenders-gateway.controller.ts`

Import `AuthModule` into `tenders-gateway.module.ts` and apply the guards globally to the controller:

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

---

# Part 2: Did We Set Up S3 for Coolify / MinIO?

We wrote the AWS S3 SDK integration (`S3Service`), but to run self-hosted S3 on **Coolify** (via MinIO or Rust-S3/Garage), we need to configure two specific parameters in `S3Service`:

1. **`endpoint`**: Points the AWS SDK to your Coolify MinIO instance URL (e.g., `[suspicious link removed]` or `http://localhost:9000`).
2. **`forcePathStyle: true`**: Mandatory for self-hosted MinIO/S3 so requests use `http://endpoint/bucket/key` instead of `http://bucket.endpoint/key` (which breaks on custom domains without wildcard DNS).

### Updated `apps/tenders-gateway/src/common/s3/s3.service.ts` (Coolify & AWS Compatible)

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

### Environment Variables for Coolify / Local MinIO (`.env`)

Add these variables to your `.env` file or Coolify service configuration:

```env
# AWS / Coolify S3 Credentials
AWS_S3_BUCKET_NAME=procurex-tender-vault
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=minioadmin
AWS_SECRET_ACCESS_KEY=minioadmin
# Uncomment and set for Coolify / Self-Hosted MinIO:
AWS_S3_ENDPOINT=http://localhost:9000
```


Here is the complete **`supplier-registry-service`** entity schema and architecture setup, detailing how supplier profiles, tax/license validity, debarment blacklists, and preference classifications are modeled, stored, and integrated across the 3 statutory checkpoints.

---

### 1. Database Schema & TypeORM Entities (`supplier_db`)

The `supplier-registry-service` owns its isolated database (**`supplier_db`**). It consists of three primary tables:

```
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

---

#### A. Supplier Entity (`apps/supplier-service/src/entities/supplier.entity.ts`)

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

---

#### B. Debarment / Blacklist Record Entity (`apps/supplier-service/src/entities/debarment-record.entity.ts`)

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

---

### 2. The 3 Statutory Checkpoints RPC Controller (`apps/supplier-service/src/supplier.controller.ts`)

Public procurement directives mandate that supplier eligibility **must be re-verified at 3 distinct checkpoints**:

1. **Checkpoint 1 (Registration)**: Validates TIN format, trade license expiration, and initial non-debarment status.
2. **Checkpoint 2 (Bid Sealing)**: Verifies active clearance at the exact moment a supplier calls `POST /tenders/:id/bids/seal`.
3. **Checkpoint 3 (Pre-Award Standstill)**: Re-verifies winner eligibility before contract signing to catch mid-tender blacklisting.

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

---

### 3. Integrating Supplier Eligibility in `SealBidHandler` (`tenders-gateway`)

Before saving the technical/financial envelopes in `tenders-gateway`, the `SealBidHandler` calls `supplier-registry-service` over TCP RPC:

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

---

### 4. Updated Frontend Registration Form (`components/register-form.tsx`)

To capture company metadata during supplier onboarding, expand the registration form to accept **TIN Number** and **Trade License Number**:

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

---

### Summary of Supplier Domain Architecture

1. **Terminology**: Vendor and Supplier are identical in e-procurement; **Supplier** is the legal statutory term.
2. **Database Separation**: `supplier_db` isolates company profiles, TIN numbers, trade licenses, tax clearance status, and debarment/blacklist records.
3. **Multi-Checkpoint Enforcement**: Before any bid is sealed or contract awarded, `tenders-gateway` verifies eligibility over TCP RPC to ensure blacklisted or tax-expired suppliers cannot submit proposals.

---

## Local Docker, Services, and UI Hosts

The backend runs as four independently packaged services. Traefik is the HTTP
entry point; SeaweedFS provides independent S3-compatible object storage.

### Start the backend and Docker infrastructure

From the repository root, run:

```bash
./start-all-services.sh
```

This requires Docker Engine and Docker Compose. The script creates missing
service and infrastructure `.env` files from their `.env.example` files,
without overwriting existing configuration, then builds and starts the Compose
stack in `infra/compose.yaml`. Press `Ctrl+C` to stop the stack. To stop the
containers separately while preserving database and object-storage volumes:

```bash
docker compose --env-file infra/compose-env/seaweedfs.env \
  -f infra/compose.yaml down
```

Database migrations are not run automatically. Apply the auth service's user
migrations before the tender migration that creates the vendor foreign key.

### Start the frontend

The Next.js UI is not part of the backend Compose stack. In another terminal:

```bash
cd procure-x-frontend
pnpm install --frozen-lockfile
pnpm dev
```

Set `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1` in
`procure-x-frontend/.env.local`. Open the UI at
[`http://localhost:3000`](http://localhost:3000).

### Service endpoints and browser-accessible UIs

| Host or URL | Purpose |
|---|---|
| `http://localhost:3000` | ProcureX frontend (start separately) |
| `http://localhost:8000/api/v1` | Traefik API base URL for the frontend |
| `/api/v1/auth/...` | Auth service routes through Traefik |
| `/api/v1/tenders/...` and `/api/v1/vendors/...` | Tenders service routes through Traefik |
| `/api/v1/notifications/...` | Notification service routes through Traefik |
| `http://localhost:9333` | SeaweedFS master UI/API |
| `http://localhost:8333` | SeaweedFS S3 API endpoint |
| `http://localhost:15672` | RabbitMQ management UI (default local login: `guest` / `guest`) |

Auth, tenders, and notification HTTP services are accessed through Traefik;
their container ports are not published directly. Billing listens on TCP
port `3002` for internal service-to-service requests and has no browser UI.
PostgreSQL is available on host ports `5432` (tenders/auth database) and
`5433` (billing database). The Traefik dashboard is not enabled.

SeaweedFS stores data in the persistent `seaweedfs_data` Docker volume. Its
development access credentials and bucket names are configured under
`infra/compose-env/`; replace the example credentials before exposing the
stack outside a trusted local development environment.