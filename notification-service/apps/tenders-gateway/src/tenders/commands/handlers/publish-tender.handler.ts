import { randomUUID } from 'node:crypto';

import {
	BadRequestException,
	ConflictException,
	Logger,
	NotFoundException,
} from '@nestjs/common';
import { Inject } from '@nestjs/common/decorators/core/inject.decorator.js';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ClientProxy } from '@nestjs/microservices/client/index.js';
import { firstValueFrom, timeout } from 'rxjs';
import { DataSource } from 'typeorm';

import {
	OutboxEntity,
	OutboxStatus,
} from '../../../common/outbox/outbox.entity.js';
import { ViewRefresherService } from '../../../tenders/tasks/view-refresher.task.js';
import { ForeignInvoicesEntity } from '../../entities/foreign-invoice.entity.js';
import { TenderEntity, TenderStatus } from '../../entities/tender.entity.js';
import { PublisherTenderCommand } from '../impl/tender.commands.js';

@CommandHandler(PublisherTenderCommand)
export class PublishTenderHandler implements ICommandHandler<PublisherTenderCommand> {
	private readonly logger = new Logger(PublishTenderHandler.name);
	constructor(
		private readonly dataSource: DataSource,
		private readonly viewRefresher: ViewRefresherService,
		@Inject('BILLING_RPC_CLIENT')
		private readonly billingClient: ClientProxy,
	) {}
	async execute(command: PublisherTenderCommand) {
		const { tenderId } = command;
		return this.dataSource.transaction(async (manager) => {
			// 1. Fetch tender with pessimistic lock
			const tender = await manager.findOne(TenderEntity, {
				where: { id: tenderId },
				lock: { mode: 'pessimistic_write' },
			});

			if (!tender) {
				throw new NotFoundException(
					`Tender with ID ${tenderId} not found`,
				);
			}

			// 2. FSM Rule: Only DRAFT tenders can be published
			if (tender.status !== 'DRAFT') {
				throw new ConflictException(
					`Tender with ID ${tenderId} is not in DRAFT state and cannot be published in ${tender.status} state`,
				);
			}
			// 3. FSM Rule: Deadline must be strictly in the future
			if (new Date(tender.closingAt).getTime() <= Date.now()) {
				throw new BadRequestException(
					`Tender with ID ${tenderId} has a closing date in the past and cannot be published`,
				);
			}

			// 4. Cross-Service Budget Verification via TCP RPC
			let escrowRes: any;
			try {
				escrowRes = await firstValueFrom(
					this.billingClient
						.send(
							{ cmd: 'verify_budget_escrow' },
							{
								tenderId: tender.id,
								referenceNumber: tender.referenceNumber,
								estimateBudget: tender.estimatedBudget,
							},
						)
						.pipe(timeout(5000)),
				);
			} catch (error: any) {
				throw new BadRequestException(
					`Failed to verify budget escrow for tender with ID ${tenderId}: ${error.message}`,
				);
			}
			if (!escrowRes?.isApproved) {
				throw new BadRequestException(
					`Budget escrow allocation was rejeted by Treasury for tender with ID ${tenderId}: ${escrowRes?.message || 'Unknown error'}`,
				);
			}

			// 5. Mutate tender status to PUBLISHED and save escrow reference
			tender.status = TenderStatus.Published;
			await manager.save(TenderEntity, tender);

			// 6. Create escrow invoice record in billing DB (via FDW foreign table)
			const escrowInvoice = manager.create(ForeignInvoicesEntity, {
				id: crypto.randomUUID(),
				tenderId: tender.id,
				amount: tender.estimatedBudget,
				status: 'ESCROW_LOCKED',
				createdAt: new Date(),
			});
			await manager.save(ForeignInvoicesEntity, escrowInvoice);

			// 7. Transactional Outbox: Write event in SAME transaction (Zero dual-write loss)
			const outboxEvent = manager.create(OutboxEntity, {
				aggregateType: 'Tender',
				aggregateId: tender.id,
				eventType: 'tender.published',
				payload: {
					tenderId: tender.id,
					referenceNumber: tender.referenceNumber,
					closingAt: tender.closingAt,
					escrowReference: escrowRes?.escrowReference,
				},
				status: OutboxStatus.Pending,
				retryCount: 0,
			});
			await manager.save(OutboxEntity, outboxEvent);
			await this.viewRefresher.refreshTenderAnalytics();
			this.logger.log(
				`Tender with ID ${tenderId} has been published successfully. Outbox event created with ID ${outboxEvent.id}.`,
			);
			return {
				id: tender.id,
				status: tender.status,
				escrowRef: escrowRes?.escrowReference,
			};
		});
	}
}
