# ProcureX Microservices Notes

## Contents

- [Adding a Microservice in multiple independent apps](#adding-a-microservice-in-multiple-independent-apps)
- [Example: Add an independent vendor service](#example-add-an-independent-vendor-service)
  - [1. Create the app in its own folder](#1-create-the-app-in-its-own-folder)
  - [2. Give the service its own configuration and data](#2-give-the-service-its-own-configuration-and-data)
  - [3. Register it in `infra/compose.yaml`](#3-register-it-in-infracomposeyaml)
  - [4. Add it to the all-services launcher](#4-add-it-to-the-all-services-launcher)
  - [5. Start and develop it](#5-start-and-develop-it)
- [OIDC setup for ProcureX](#oidc-setup-for-procurex)
  - [Provider-neutral setup](#provider-neutral-setup)
  - [OIDC trade-offs](#oidc-trade-offs)
- [Microservice Architecture & Execution Plan for monorepo `procurex`](#microservice-architecture-execution-plan-for-monorepo-procurex)
  - [Phase 1 Execution Plan](#phase-1-execution-plan)
  - [Step 1: Initialize the Monorepo Workspace](#step-1-initialize-the-monorepo-workspace)
  - [Step 2: Modern Multi-Database & Message Broker (`compose.yaml`)](#step-2-modern-multi-database-message-broker-composeyaml)
  - [Step 3: Domain Enums & Entities (e-Procurement Blueprint Aligned)](#step-3-domain-enums-entities-e-procurement-blueprint-aligned)
  - [Step 4: Standalone TypeORM DataSource (`apps/tenders-gateway/src/data-source.ts`)](#step-4-standalone-typeorm-datasource-appstenders-gatewaysrcdata-sourcets)
  - [Step 5: Generate & Execute the Baseline Migration](#step-5-generate-execute-the-baseline-migration)
- [ProcureX End-to-End Architectural Walkthrough](#procurex-end-to-end-architectural-walkthrough)
  - [Layer 1: Authentication, Identity & Authorization](#layer-1-authentication-identity-authorization)
    - [1. Token Issuance & Claims](#1-token-issuance-claims)
    - [2. Request Interception & Security Guards](#2-request-interception-security-guards)
  - [Layer 2: Microservice Boundaries & Communication Topology](#layer-2-microservice-boundaries-communication-topology)
  - [Layer 3: Step-by-Step Lifecycle (The Complete Journey)](#layer-3-step-by-step-lifecycle-the-complete-journey)
    - [Step 1: Requisition & Tender Creation (`DRAFT` State)](#step-1-requisition-tender-creation-draft-state)
    - [Step 2: Tender Publication & Synchronous Escrow Gate (`PUBLISHED` State)](#step-2-tender-publication-synchronous-escrow-gate-published-state)
    - [Step 3: Outbox Relay & Asynchronous Event Processing](#step-3-outbox-relay-asynchronous-event-processing)
    - [Step 4: Direct-to-Cloud S3 Document Vaulting](#step-4-direct-to-cloud-s3-document-vaulting)
    - [Step 5: Two-Envelope Cryptographic Bid Sealing (`SEALED` State)](#step-5-two-envelope-cryptographic-bid-sealing-sealed-state)
    - [Step 6: CQRS Read Stack & Materialized View Performance](#step-6-cqrs-read-stack-materialized-view-performance)
    - [Step 7: Cross-Database Data Federation (`postgres_fdw`)](#step-7-cross-database-data-federation-postgres_fdw)
  - [Summary of Architectural Guarantees](#summary-of-architectural-guarantees)
- [Part 1: Authentication Code Setup in `tenders-gateway`](#part-1-authentication-code-setup-in-tenders-gateway)
  - [Folder Structure](#folder-structure)
  - [Step 1: Enums & Decorators](#step-1-enums-decorators)
  - [Step 2: Passport Strategy & Security Guards](#step-2-passport-strategy-security-guards)
  - [Step 3: Auth Service, Controller, and Module](#step-3-auth-service-controller-and-module)
  - [Step 4: Register Auth in `tenders-gateway.module.ts` and `tenders-gateway.controller.ts`](#step-4-register-auth-in-tenders-gatewaymodulets-and-tenders-gatewaycontrollerts)
- [Part 2: Did We Set Up S3 for Coolify / MinIO?](#part-2-did-we-set-up-s3-for-coolify-minio)
  - [Updated `apps/tenders-gateway/src/common/s3/s3.service.ts` (Coolify & AWS Compatible)](#updated-appstenders-gatewaysrccommons3s3servicets-coolify-aws-compatible)
  - [Environment Variables for Coolify / Local MinIO (`.env`)](#environment-variables-for-coolify-local-minio-env)
  - [1. Database Schema & TypeORM Entities (`supplier_db`)](#1-database-schema-typeorm-entities-supplier_db)
  - [2. The 3 Statutory Checkpoints RPC Controller (`apps/supplier-service/src/supplier.controller.ts`)](#2-the-3-statutory-checkpoints-rpc-controller-appssupplier-servicesrcsuppliercontrollerts)
  - [3. Integrating Supplier Eligibility in `SealBidHandler` (`tenders-gateway`)](#3-integrating-supplier-eligibility-in-sealbidhandler-tenders-gateway)
  - [4. Updated Frontend Registration Form (`components/register-form.tsx`)](#4-updated-frontend-registration-form-componentsregister-formtsx)
  - [Summary of Supplier Domain Architecture](#summary-of-supplier-domain-architecture)
  - [Local Docker, Services, and UI Hosts](#local-docker-services-and-ui-hosts)
    - [Start the backend and Docker infrastructure](#start-the-backend-and-docker-infrastructure)
    - [Start the frontend](#start-the-frontend)
    - [Service endpoints and browser-accessible UIs](#service-endpoints-and-browser-accessible-uis)
- [Code examples](code-examples.md)

## Adding a Microservice in multiple independent apps

ProcureX does not use a pnpm or NestJS monorepo. Each backend service is a
standalone app with its own folder, `package.json`, `pnpm-lock.yaml`, and
dependencies. The shared `infra/compose.yaml` only brings the separate apps
and infrastructure up together.

## Example: Add an independent vendor service

### 1. Create the app in its own folder

Run this from the repository root. Nest creates `vendor-service/` with its own
package manifest and lockfile:

[Code example: Create vendor service](code-examples.md#snippet-01-create-vendor-service)

Install dependencies inside `vendor-service/`, not at the repository root.
For example, if it owns PostgreSQL data with TypeORM:

[Code example: Install vendor service dependencies](code-examples.md#snippet-02-install-vendor-service-dependencies)

Add other packages only if this service needs them. For example, add RabbitMQ
packages if it publishes or consumes events. Do not add a root
`pnpm-workspace.yaml` or share another service's source files.

### 2. Give the service its own configuration and data

Add `vendor-service/.env.example` and configure the app to listen on port
`3005`. If vendor records belong to this service, give it a vendor database;
other services should call its API or exchange events rather than importing
its code or accessing its tables directly.

Add `infra/compose-env/vendor-db.env.example` for the vendor database
credentials. Use local-only example values and replace them for deployed
environments.

### 3. Register it in `infra/compose.yaml`

Add a database and service under the existing `services:` section. This
example assumes a PostgreSQL database and that `vendor-service/.env` contains
the database username, password, and name:

[Code example: Register vendor database and service in Compose](code-examples.md#snippet-03-register-vendor-database-and-service-in-compose)

Also add `vendor_db_data:` under the existing top-level `volumes:`. Since
`tenders-service` currently has the `/api/v1/vendors` Traefik route, remove
that route from its labels when moving the vendor endpoints; otherwise both
services may claim the same route.

### 4. Add it to the all-services launcher

Add `"$ROOT_DIR/vendor-service"` to the `SERVICE_DIRS` list in
`start-all-services.sh`. The launcher will then create its local `.env` from
`.env.example` if needed. Its existing `infra/compose-env/*.env.example` loop
will likewise create `vendor-db.env` from the database example.

### 5. Start and develop it

Run all services from the repository root:

[Code example: Start all services](code-examples.md#snippet-04-start-all-services)

Or, after the needed `.env` files exist, start only this service and its
Compose dependencies from `infra/`:

[Code example: Start only the vendor service](code-examples.md#snippet-05-start-only-the-vendor-service)

For local hot reload, install and run it from its own folder:

[Code example: Run the vendor service with hot reload](code-examples.md#snippet-06-run-the-vendor-service-with-hot-reload)

## OIDC setup for ProcureX

OpenID Connect (OIDC) lets an identity provider authenticate users and issue
tokens, while ProcureX APIs verify those tokens. It does not remove the need
for API authorization: each service still checks its own permissions and
resource ownership.

### Provider-neutral setup

1. Choose an OIDC provider and create a ProcureX API/resource with an audience
   such as `procurex-api`.
2. Register the Next.js app as a public client. Use Authorization Code Flow
   with PKCE, configure exact development and production callback/logout URLs,
   and do not put a client secret in frontend code.
3. Configure the provider's allowed origins, required scopes (`openid`,
   `profile`, `email`), and the claims ProcureX needs. Use the immutable
   `(iss, sub)` pair as the external identity; do not use email as the account
   key.
4. Configure each HTTP API as a resource server using the provider's issuer,
   API audience, and JWKS URL from its OIDC discovery document. For example:

   [Code example: OIDC provider environment settings](code-examples.md#snippet-07-oidc-provider-environment-settings)

   These URLs are examples; use the values from the chosen provider's
   `/.well-known/openid-configuration` document. APIs must validate the
   signature, issuer, audience, expiry, and access-token type. Cache signing
   keys and support key rotation through the token's `kid`.
5. Send the **access token** to APIs (normally as
   `Authorization: Bearer <access-token>`). An OIDC ID token is for the client
   login and must not be used as an API access token.
6. Map the provider subject to a ProcureX user and keep ProcureX-specific
   roles/organization membership in the owning service. Give each service a
   local verification module or a pinned version of a private package such as
   `@procurex/security-nest`; never make every API call the Auth service just
   to validate a token.

The existing Auth service currently issues its own JWTs and stores local
password credentials. Moving to a provider means choosing one of two flows:
let the frontend use PKCE and send provider access tokens to the APIs, or make
Auth a backend-for-frontend that handles the code exchange and maintains a
secure server-side session. Do not mix provider ID tokens with the current
custom access tokens. Plan account linking and migration of existing users
before switching issuers.

### OIDC trade-offs

| Choice | Advantages | Costs and risks |
|---|---|---|
| Managed OIDC provider | Faster MFA, SSO, recovery, and security operations; less identity infrastructure to run | Subscription cost, provider dependency/outages, data residency and account-migration planning |
| Self-hosted OIDC provider | More control over deployment and identity data; can run in your own infrastructure | Your team owns upgrades, backups, high availability, monitoring, incident response, and secure configuration |
| Keep custom Auth | Full control of user flows and data; no external identity dependency | ProcureX remains responsible for password security, MFA, account recovery, abuse controls, token lifecycle, and security maintenance |
| Gateway-only token checks | One place to configure edge authentication | Does not protect direct/internal service calls by itself; every service still needs a trusted boundary |

Possible providers to evaluate include managed services such as Auth0,
WorkOS, or LoginRadius, and self-hosted options such as Keycloak, FusionAuth,
or Ory. Compare required features, hosting/data-residency needs, integration
effort, support, and total cost before choosing; the guard design stays the
same when the issuer changes.

## Microservice Architecture & Execution Plan for monorepo `procurex`
### Phase 1 Execution Plan

[Code example: Phase 1 architecture plan](code-examples.md#snippet-08-phase-1-architecture-plan)

---

### Step 1: Initialize the Monorepo Workspace

Run these modern pnpm and Nest CLI commands in your terminal:

[Code example: Scaffold the NestJS monorepo](code-examples.md#snippet-09-scaffold-the-nestjs-monorepo)

Now install the production dependencies across the workspace:

[Code example: Install monorepo dependencies](code-examples.md#snippet-10-install-monorepo-dependencies)

---

### Step 2: Modern Multi-Database & Message Broker (`compose.yaml`)

We use the standardized `compose.yaml` (Docker Compose v2 specification). Notice the dual isolated databases:
* `tenders_db` on port `5432`
* `billing_db` on port `5433` (isolated port to avoid local localhost collision)
* `rabbitmq` on ports `5672` (AMQP) and `15672` (Management Dashboard)

Create `compose.yaml` in the root of your `procurex/` directory:

[Code example: Monorepo Compose stack](code-examples.md#snippet-11-monorepo-compose-stack)

Boot the entire infrastructure stack:
[Code example: Start the monorepo infrastructure](code-examples.md#snippet-12-start-the-monorepo-infrastructure)

---

### Step 3: Domain Enums & Entities (e-Procurement Blueprint Aligned)

Per the **e-Procurement Blueprint**, we enforce:
1. **Numeric high-precision decimals** (`numeric(18, 4)`) for currency to prevent IEEE-754 floating-point drift.
2. **`timestamptz`** for all temporal thresholds (`closing_at`, `created_at`) to ensure universal UTC consistency.
3. **Finite State Machine (FSM)** statuses: `DRAFT` ➔ `PUBLISHED` ➔ `CLOSED` ➔ `TECH_OPENED` ➔ `FIN_OPENED` ➔ `AWARDED`.
4. **Physical Separation of Envelopes**: Technical submissions vs. encrypted financial proposals.

Create the domain entity in `apps/tenders-gateway/src/tenders/entities/tender.entity.ts`:

[Code example: Tender entity](code-examples.md#snippet-13-tender-entity)

Create the Bid & Two-Envelope entities in `apps/tenders-gateway/src/tenders/entities/bid.entity.ts`:

[Code example: Bid entity](code-examples.md#snippet-14-bid-entity)

Create the isolated Two-Envelope tables in `apps/tenders-gateway/src/tenders/entities/envelopes.entity.ts`:

[Code example: Two-envelope entities](code-examples.md#snippet-15-two-envelope-entities)

Create the Transactional Outbox entity in `apps/tenders-gateway/src/common/outbox/outbox.entity.ts`:

[Code example: Transactional outbox entity](code-examples.md#snippet-16-transactional-outbox-entity)

---

### Step 4: Standalone TypeORM DataSource (`apps/tenders-gateway/src/data-source.ts`)

For deterministic migrations (`synchronize: false`), create the CLI data-source anchor:

[Code example: TypeORM CLI data source](code-examples.md#snippet-17-typeorm-cli-data-source)

Add these modern migration execution scripts to your root `package.json`:

[Code example: Migration scripts](code-examples.md#snippet-18-migration-scripts)

---

### Step 5: Generate & Execute the Baseline Migration

Run the TypeORM diff engine to generate your first immutable migration file:

[Code example: Generate and run the baseline migration](code-examples.md#snippet-19-generate-and-run-the-baseline-migration)

PostgreSQL will create the `tenders`, `bids`, `technical_envelopes`, `financial_envelopes`, and `outbox_events` tables alongside TypeORM's tracking table (`migrations`).

---

Phase 1 is now established with:
1. Complete monorepo multi-service scaffolding.
2. Isolated Docker Compose v2 infrastructure (dual databases + RabbitMQ).
3. Blueprint-compliant e-procurement domain entities (preventing precision loss, duplicate bids, and envelope leaks).
4. Deterministic TypeORM migrations with `synchronize: false`.



# ProcureX End-to-End Architectural Walkthrough

[Code example: End-to-end architecture diagram](code-examples.md#snippet-20-end-to-end-architecture-diagram)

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
[Code example: Authentication folder structure](code-examples.md#snippet-21-authentication-folder-structure)

---

### Step 1: Enums & Decorators

#### 1. Roles Decorator (`apps/tenders-gateway/src/auth/decorators/roles.decorator.ts`)
[Code example: Roles decorator](code-examples.md#snippet-22-roles-decorator)

#### 2. Public Decorator (`apps/tenders-gateway/src/auth/decorators/public.decorator.ts`)
Allows specific routes (like `/login`, `/register`, or public tender listings) to bypass JWT verification:
[Code example: Public decorator](code-examples.md#snippet-23-public-decorator)

#### 3. Current User Decorator (`apps/tenders-gateway/src/auth/decorators/current-user.decorator.ts`)
Injects the validated user payload directly into controller parameters:
[Code example: Current user decorator](code-examples.md#snippet-24-current-user-decorator)

---

### Step 2: Passport Strategy & Security Guards

#### 1. JWT Strategy (`apps/tenders-gateway/src/auth/strategies/jwt.strategy.ts`)
Extracts and verifies the `Authorization: Bearer <token>` header:
[Code example: JWT strategy](code-examples.md#snippet-25-jwt-strategy)

#### 2. JWT Auth Guard (`apps/tenders-gateway/src/auth/guards/jwt-auth.guard.ts`)
[Code example: JWT authentication guard](code-examples.md#snippet-26-jwt-authentication-guard)

#### 3. Roles Guard (`apps/tenders-gateway/src/auth/guards/roles.guard.ts`)
Enforces role boundaries (e.g., preventing Suppliers from publishing tenders):
[Code example: Roles guard](code-examples.md#snippet-27-roles-guard)

---

### Step 3: Auth Service, Controller, and Module

#### 1. Auth Service (`apps/tenders-gateway/src/auth/auth.service.ts`)
[Code example: Auth service](code-examples.md#snippet-28-auth-service)

#### 2. Auth Controller (`apps/tenders-gateway/src/auth/auth.controller.ts`)
[Code example: Auth controller](code-examples.md#snippet-29-auth-controller)

#### 3. Auth Module (`apps/tenders-gateway/src/auth/auth.module.ts`)
[Code example: Auth module](code-examples.md#snippet-30-auth-module)

---

### Step 4: Register Auth in `tenders-gateway.module.ts` and `tenders-gateway.controller.ts`

Import `AuthModule` into `tenders-gateway.module.ts` and apply the guards globally to the controller:

[Code example: Register AuthModule](code-examples.md#snippet-31-register-authmodule)

[Code example: Apply guards to the controller](code-examples.md#snippet-32-apply-guards-to-the-controller)

---

# Part 2: Did We Set Up S3 for Coolify / MinIO?

We wrote the AWS S3 SDK integration (`S3Service`), but to run self-hosted S3 on **Coolify** (via MinIO or Rust-S3/Garage), we need to configure two specific parameters in `S3Service`:

1. **`endpoint`**: Points the AWS SDK to your Coolify MinIO instance URL (e.g., `[suspicious link removed]` or `http://localhost:9000`).
2. **`forcePathStyle: true`**: Mandatory for self-hosted MinIO/S3 so requests use `http://endpoint/bucket/key` instead of `http://bucket.endpoint/key` (which breaks on custom domains without wildcard DNS).

### Updated `apps/tenders-gateway/src/common/s3/s3.service.ts` (Coolify & AWS Compatible)

[Code example: S3 storage service](code-examples.md#snippet-33-s3-storage-service)

### Environment Variables for Coolify / Local MinIO (`.env`)

Add these variables to your `.env` file or Coolify service configuration:

[Code example: S3 environment variables](code-examples.md#snippet-34-s3-environment-variables)


Here is the complete **`supplier-registry-service`** entity schema and architecture setup, detailing how supplier profiles, tax/license validity, debarment blacklists, and preference classifications are modeled, stored, and integrated across the 3 statutory checkpoints.

---

### 1. Database Schema & TypeORM Entities (`supplier_db`)

The `supplier-registry-service` owns its isolated database (**`supplier_db`**). It consists of three primary tables:

[Code example: Supplier database schema](code-examples.md#snippet-35-supplier-database-schema)

---

#### A. Supplier Entity (`apps/supplier-service/src/entities/supplier.entity.ts`)

[Code example: Supplier entity](code-examples.md#snippet-36-supplier-entity)

---

#### B. Debarment / Blacklist Record Entity (`apps/supplier-service/src/entities/debarment-record.entity.ts`)

[Code example: Debarment record entity](code-examples.md#snippet-37-debarment-record-entity)

---

### 2. The 3 Statutory Checkpoints RPC Controller (`apps/supplier-service/src/supplier.controller.ts`)

Public procurement directives mandate that supplier eligibility **must be re-verified at 3 distinct checkpoints**:

1. **Checkpoint 1 (Registration)**: Validates TIN format, trade license expiration, and initial non-debarment status.
2. **Checkpoint 2 (Bid Sealing)**: Verifies active clearance at the exact moment a supplier calls `POST /tenders/:id/bids/seal`.
3. **Checkpoint 3 (Pre-Award Standstill)**: Re-verifies winner eligibility before contract signing to catch mid-tender blacklisting.

[Code example: Statutory checkpoints RPC controller](code-examples.md#snippet-38-statutory-checkpoints-rpc-controller)

---

### 3. Integrating Supplier Eligibility in `SealBidHandler` (`tenders-gateway`)

Before saving the technical/financial envelopes in `tenders-gateway`, the `SealBidHandler` calls `supplier-registry-service` over TCP RPC:

[Code example: Check supplier eligibility before bid sealing](code-examples.md#snippet-39-check-supplier-eligibility-before-bid-sealing)

---

### 4. Updated Frontend Registration Form (`components/register-form.tsx`)

To capture company metadata during supplier onboarding, expand the registration form to accept **TIN Number** and **Trade License Number**:

[Code example: Supplier registration form](code-examples.md#snippet-40-supplier-registration-form)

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

[Code example: Start services with the launcher](code-examples.md#snippet-41-start-services-with-the-launcher)

Make sure Docker is running. From the project folder, run the command above to
start all backend services. If any service is missing its local `.env` file,
the script creates one from `.env.example`. Press `Ctrl+C` to stop the
services. To remove the containers but keep saved database and file data, run:

[Code example: Stop the Compose stack](code-examples.md#snippet-42-stop-the-compose-stack)

Database migrations are not run automatically. Apply the auth service's user
migrations before the tender migration that creates the vendor foreign key.

### Start the frontend

The Next.js UI is not part of the backend Compose stack. In another terminal:

[Code example: Run the frontend locally](code-examples.md#snippet-43-run-the-frontend-locally)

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
`5433` (billing database). Auth and tenders currently share the first database
because the vendor table has a foreign key to auth users; replace that
cross-service foreign key before separating their databases. The Traefik
dashboard is not enabled.

SeaweedFS stores data in the persistent `seaweedfs_data` Docker volume. Its
development access credentials and bucket names are configured under
`infra/compose-env/`; replace the example credentials before exposing the
stack outside a trusted local development environment.
