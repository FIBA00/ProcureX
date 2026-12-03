import {
	Body,
	Controller,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	Post,
	Query,
	Req,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';

import { S3Service } from './common/s3/s3.service.js';
import { TendersGatewayService } from './tenders-gateway.service.js';
import {
	PublisherTenderCommand,
	SealBidCommand,
} from './tenders/commands/impl/tender.commands.js';
import { GetPresignedUrlDto } from './tenders/dto/get-presigned-url.dto.js';
import { GetTenderAnalyticsQuery } from './tenders/queries/impl/get-tender-analytics.query.js';
import { GetTenderBillingQuery } from './tenders/queries/impl/get-tender-billing.query.js';

@Controller({ path: 'tenders', version: '1' })
export class TendersGatewayController {
	constructor(
		private readonly commandBus: CommandBus,
		private readonly queryBus: QueryBus,
		private readonly tendersGatewayService: TendersGatewayService,
		private readonly s3Service: S3Service,
	) {}

	// 1. S3 Pre-signed url Generation (supplier uplaod directly to s3)

	@Post(':id/documents/presigned-url')
	async getPresignedUploadUrl(
		@Param('id') tenderId: string,
		@Body() dto: GetPresignedUrlDto,
	) {
		return this.s3Service.generatePresigendUploadUrl(
			tenderId,
			dto.filename,
			dto.contentType,
		);
	}

	// 2. CQRS Write: Publish Tender (Transitions DRAFT -> PUBLISHED + RPC Escrow)
	@Post(':id/publish')
	@HttpCode(HttpStatus.OK)
	async publishTender(@Param('id') id: string, @Req() req: any) {
		const officerId = req.user?.sub ?? 'usr_officer_1';
		return this.commandBus.execute(
			new PublisherTenderCommand(id, officerId),
		);
	}

	// 3. CQRS Write: Seal Bid (Transitions BID -> SEALED + RPC Escrow)
	@Post(':id/bids/seal')
	@HttpCode(HttpStatus.CREATED)
	async sealBid(
		@Param('id') tenderId: string,
		@Body()
		body: {
			s3Key: string;
			checksum: string;
			encryptedFinancial: string;
		},
		@Req() req: any,
	) {
		const supplierId = req.user?.sub ?? 'usr_supplier_1';
		return this.commandBus.execute(
			new SealBidCommand(
				tenderId,
				supplierId,
				body.s3Key,
				body.checksum,
				body.encryptedFinancial,
			),
		);
	}

	// 4. CQRS Read: query pre-computed materialized view
	@Get('analytics')
	async getAnalytics(@Query('status') status?: string) {
		return this.queryBus.execute(new GetTenderAnalyticsQuery(status));
	}

	// 5. FDW Query: Cross-database join with billing_db
	@Get(':id/billing')
	async getTenderBilling(@Param('id') tenderId: string) {
		return this.queryBus.execute(new GetTenderBillingQuery(tenderId));
	}

	@Get()
	getHello(): string {
		return this.tendersGatewayService.getHello();
	}
}
