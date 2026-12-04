import {
	Body,
	Controller,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';

import { CurrentUser } from './auth/decorators/current-user.decorator.js';
import type { JwtPayload } from './auth/auth.types.js';
import { Roles, UserRole } from './auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard.js';
import { RolesGuard } from './auth/guards/roles.guard.js';
import { S3Service } from './common/s3/s3.service.js';
import {
	PublisherTenderCommand,
	SealBidCommand,
	CloseTenderCommand,
	CreateTenderCommand,
} from './tenders/commands/impl/tender.commands.js';
import { CreateTenderDto } from './tenders/dto/create-tender.dto.js';
import { GetPresignedUrlDto } from './tenders/dto/get-presigned-url.dto.js';
import { SealBidDto } from './tenders/dto/seal-bid.dto.js';
import { GetTenderAnalyticsQuery } from './tenders/queries/impl/get-tender-analytics.query.js';
import { GetTenderBillingQuery } from './tenders/queries/impl/get-tender-billing.query.js';
import { GetTenderBidsQuery } from './tenders/queries/impl/get-tender-bids.query.js';
import { GetMyBidsQuery } from './tenders/queries/impl/get-my-bids.query.js';
import { GetTenderByIdQuery } from './tenders/queries/impl/get-tender-by-id.query.js';
import { GetTendersQuery } from './tenders/queries/impl/get-tenders.query.js';
import { TendersGatewayService } from './tenders-gateway.service.js';
import { Public } from './auth/decorators/public.decorator.js';

@Controller({ path: 'tenders', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard) // Global protection across Gateway routes
export class TendersGatewayController {
	constructor(
		private readonly commandBus: CommandBus,
		private readonly queryBus: QueryBus,
		private readonly tendersGatewayService: TendersGatewayService,
		private readonly s3Service: S3Service,
	) {}

	@Post()
	@Roles(UserRole.ProcurementOfficer, UserRole.Admin)
	@HttpCode(HttpStatus.CREATED)
	async createTender(
		@Body() dto: CreateTenderDto,
		@CurrentUser() user: JwtPayload,
	) {
		return this.commandBus.execute(
			new CreateTenderCommand(
				dto.title,
				dto.referenceNumber,
				dto.estimatedBudget,
				new Date(dto.closingAt),
				user.sub,
			),
		);
	}

	// 1. S3 Pre-signed url Generation (supplier uplaod directly to s3)

	@Post(':id/documents/presigned-url')
	async getPresignedUploadUrl(
		@Param('id', ParseUUIDPipe) tenderId: string,
		@Body() dto: GetPresignedUrlDto,
	) {
		return this.s3Service.generatePresigendUploadUrl(
			tenderId,
			dto.filename,
			dto.contentType,
		);
	}

	// Only Procurement officers can publish tenders and trigger escrow checks
	// 2. CQRS Write: Publish Tender (Transitions DRAFT -> PUBLISHED + RPC Escrow)
	@Post(':id/publish')
	@Roles(UserRole.ProcurementOfficer, UserRole.Admin)
	@HttpCode(HttpStatus.OK)
	async publishTender(
		@Param('id', ParseUUIDPipe) id: string,
		@CurrentUser() user: JwtPayload,
	) {
		return this.commandBus.execute(
			new PublisherTenderCommand(id, user.sub),
		);
	}

	// Suppliers seal bids (Officer or Supplier accounts permitted)
	// 3. CQRS Write: Seal Bid (Transitions BID -> SEALED + RPC Escrow)
	@Post(':id/bids/seal')
	@Roles(UserRole.Supplier, UserRole.ProcurementOfficer)
	@HttpCode(HttpStatus.CREATED)
	async sealBid(
		@Param('id', ParseUUIDPipe) tenderId: string,
		@Body() body: SealBidDto,
		@CurrentUser() user: JwtPayload,
	) {
		return this.commandBus.execute(
			new SealBidCommand(
				tenderId,
				user.sub,
				body.s3Key,
				body.checksum,
				body.encryptedFinancial,
			),
		);
	}

	// List bid submissions for a tender. Suppliers only see their own bids.
	@Get(':id/bids/submission')
	@Roles(UserRole.Supplier, UserRole.ProcurementOfficer, UserRole.Admin)
	async listTenderBids(
		@Param('id', ParseUUIDPipe) tenderId: string,
		@CurrentUser() user: JwtPayload,
	) {
		return this.queryBus.execute(
			new GetTenderBidsQuery(tenderId, user.sub, user.role),
		);
	}

	// List all bid submissions for the current user (across all tenders).
	// Suppliers only see their own bids; officers see all.
	@Get('bids/submission')
	@Roles(UserRole.Supplier, UserRole.ProcurementOfficer, UserRole.Admin)
	async listMyBids(@CurrentUser() user: JwtPayload) {
		return this.queryBus.execute(new GetMyBidsQuery(user.sub, user.role));
	}

	// Officer seals/closes the tender (PUBLISHED -> SEALED).
	// No more bids accepted after this point.
	@Post(':id/close')
	@Roles(UserRole.ProcurementOfficer, UserRole.Admin)
	@HttpCode(HttpStatus.OK)
	async closeTender(
		@Param('id', ParseUUIDPipe) tenderId: string,
		@CurrentUser() user: JwtPayload,
	) {
		return this.commandBus.execute(
			new CloseTenderCommand(tenderId, user.sub),
		);
	}

	// Only Procurement officers can view tender analytics and billing
	@Roles(UserRole.ProcurementOfficer, UserRole.Admin)
	// 4. CQRS Read: query pre-computed materialized view
	@Get('analytics')
	async getAnalytics(@Query('status') status?: string) {
		return this.queryBus.execute(new GetTenderAnalyticsQuery(status));
	}

	// 5. FDW Query: Cross-database join with billing_db
	@Get(':id/billing')
	async getTenderBilling(@Param('id', ParseUUIDPipe) tenderId: string) {
		return this.queryBus.execute(new GetTenderBillingQuery(tenderId));
	}

	// 6. CQRS Read: live tender register (source of truth, unlike the
	// eventually-consistent analytics materialized view).
	@Get()
	async listTenders(
		@CurrentUser() user: JwtPayload,
		@Query('status') status?: string,
		@Query('page') page?: string,
		@Query('size') size?: string,
	) {
		return this.queryBus.execute(
			new GetTendersQuery(
				user.sub,
				user.role,
				status,
				page ? parseInt(page, 10) : 1,
				size ? parseInt(size, 10) : 10,
			),
		);
	}

	// Fetch a single tender by ID (source-of-truth read).
	@Get(':id')
	async getTenderById(
		@Param('id', ParseUUIDPipe) id: string,
		@CurrentUser() user: JwtPayload,
	) {
		return this.queryBus.execute(
			new GetTenderByIdQuery(id, user.sub, user.role),
		);
	}

	@Get('health')
	@Public()
	getHello(): string {
		return this.tendersGatewayService.getHello();
	}
}
