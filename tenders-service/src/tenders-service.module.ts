import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { TypeOrmModule } from '@nestjs/typeorm';

// Handlers and Services
import { OutboxRelayService } from './common/outbox/outbox-relay.service.js';
import { OutboxEntity } from './common/outbox/outbox.entity.js';
// Sub-modules
import { S3Module } from './common/s3/s3.module.js';
import { tendersDatabaseOptions } from './database.config.js';
// ! Gateway core
import { TendersController } from './tenders.controller.js';
import { TendersService } from './tenders.service.js';
import { CreateTenderHandler } from './tenders/commands/handlers/create-tender.handler.js';
import { CloseTenderHandler } from './tenders/commands/handlers/close-tender.handler.js';
import { PublishTenderHandler } from './tenders/commands/handlers/publish-tender.handler.js';
import { SealBidHandler } from './tenders/commands/handlers/seal-bid.handler.js';
// ! Entity
import { BidEntity } from './tenders/entities/bid.entity.js';
import {
	FinancialEnvelopeEntity,
	TechnicalEnvelopeEntity,
} from './tenders/entities/envelopes.entity.js';
import { ForeignInvoicesEntity } from './tenders/entities/foreign-invoice.entity.js';
import { TenderAnalyticsViewEntity } from './tenders/entities/tender-analytics.view-entity.js';
import { TenderEntity } from './tenders/entities/tender.entity.js';
import { VendorEntity } from './vendor/entities/vendor.entity.js';
import { VendorService } from './vendor/services/vendor.service.js';
import { VendorsController } from './vendor/controllers/vendor.controller.js';
import { GetTenderAnalyticsHandler } from './tenders/queries/handlers/get-tender-analytics.handler.js';
import { GetTenderBidsHandler } from './tenders/queries/handlers/get-tender-bids.handler.js';
import { GetMyBidsHandler } from './tenders/queries/handlers/get-my-bids.handler.js';
import { GetTenderBillingHandler } from './tenders/queries/handlers/get-tender-billing.handler.js';
import { GetTenderByIdHandler } from './tenders/queries/handlers/get-tender-by-id.handler.js';
import { GetTendersHandler } from './tenders/queries/handlers/get-tenders.handler.js';
import { ViewRefresherService } from './tenders/tasks/view-refresher.task.js';
import { AuthorizationModule } from './auth/authorization.module.js';

@Module({
	imports: [
		ConfigModule.forRoot({ isGlobal: true }),
		AuthorizationModule,
		CqrsModule.forRoot(),
		S3Module,
		TypeOrmModule.forRoot({
			...tendersDatabaseOptions,
			autoLoadEntities: true,
		}),
		TypeOrmModule.forFeature([
			BidEntity,
			TenderEntity,
			OutboxEntity,
			ForeignInvoicesEntity,
			TechnicalEnvelopeEntity,
			FinancialEnvelopeEntity,
			TenderAnalyticsViewEntity,
			VendorEntity,
		]),
		// Client proxies for billing rpc and rabbitmq producer
		ClientsModule.register([
			{
				name: 'BILLING_RPC_CLIENT',
				transport: Transport.TCP,
				options: {
					host: process.env.BILLING_SERVICE_HOST ?? 'localhost',
					port: parseInt(process.env.BILLING_SERVICE_PORT ?? '3002'),
				},
			},
			{
				name: 'RABBITMQ_PRODUCER_CLIENT',
				transport: Transport.RMQ,
				options: {
					url: [process.env.RABBITMQ_URL ?? 'amqp://localhost:5672'],
					queue: process.env.RABBITMQ_QUEUE ?? 'notification_queue',
					queueOptions: {
						durable: true,
						arguments: {
							'x-dead-letter-exchange': 'tenders_dlx',
							'x-dead-letter-routing-key': 'tenders_dlq',
						},
					},
				},
			},
		]),
	],
	controllers: [TendersController, VendorsController],
	providers: [
		CreateTenderHandler,
		CloseTenderHandler,
		SealBidHandler,
		PublishTenderHandler,
		GetTenderBillingHandler,
		GetTenderBidsHandler,
		GetMyBidsHandler,
		GetTenderAnalyticsHandler,
		GetTenderByIdHandler,
		GetTendersHandler,
		OutboxRelayService,
		ViewRefresherService,
		TendersService,
		VendorService,
	],
	exports: [TendersService],
})
export class TendersServiceModule {}
