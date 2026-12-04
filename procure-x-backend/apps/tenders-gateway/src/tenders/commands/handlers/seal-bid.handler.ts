import { createHash } from 'crypto';

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CommandHandler } from '@nestjs/cqrs';
import type { ICommandHandler } from '@nestjs/cqrs';
import { DataSource } from 'typeorm';

import {
	OutboxEntity,
	OutboxStatus,
} from '../../../common/outbox/outbox.entity.js';
import { ViewRefresherService } from '../../../tenders/tasks/view-refresher.task.js';
import { BidEntity, BidStatus } from '../../entities/bid.entity.js';
import {
	FinancialEnvelopeEntity,
	TechnicalEnvelopeEntity,
} from '../../entities/envelopes.entity.js';
import { TenderEntity } from '../../entities/tender.entity.js';
import { SealBidCommand } from '../impl/tender.commands.js';

@CommandHandler(SealBidCommand)
export class SealBidHandler implements ICommandHandler<SealBidCommand> {
	constructor(
		private readonly dataSource: DataSource,
		private readonly viewRefresher: ViewRefresherService,
	) {}
	async execute(command: SealBidCommand) {
		const {
			tenderId,
			supplierId,
			s3DocumentKey,
			sha256Checksum,
			encryptedFinancialPayload,
		} = command;

		return this.dataSource.transaction(async (manager) => {
			// 1. Fetch Tender to verify deadline
			const tender = await manager.findOne(TenderEntity, {
				where: { id: tenderId },
			});
			if (!tender) {
				throw new NotFoundException(
					`Tender with ID ${tenderId} not found`,
				);
			}

			// 2. FSM Rule: Submissions only accepted while PUBLISEHED and before closingAt
			if (tender.status !== 'PUBLISHED') {
				throw new BadRequestException(
					`Bids can only be submitted for PUBLISHED tenders`,
				);
			}
			// 3. Strict Statutory Dealine Enforcement (Authoritative Server UTC)
			const now = new Date();
			if (now.getTime() > new Date(tender.closingAt).getTime()) {
				throw new BadRequestException(
					`Statutory bidding deadline has lapsed. Submission rejected for Tender ID ${tenderId}`,
				);
			}

			// 4. Duplciate check: Ensure Supplier has not already submitted a bid for this tender
			const existingBid = await manager.findOne(BidEntity, {
				where: { tenderId: { id: tenderId }, supplierId },
			});

			if (existingBid) {
				throw new BadRequestException(
					`Supplier ID ${supplierId} has already submitted a bid for Tender ID ${tenderId}`,
				);
			}
			// 5. Generate submission checksum receiot
			const receiptHash = createHash('sha256')
				.update(
					`${tenderId}:${supplierId}:${sha256Checksum}:${now.toISOString()}`,
				)
				.digest('hex');

			// 6. save base bid record (supplier's bid is SEALED, tender stays PUBLISHED)
			const bid = manager.create(BidEntity, {
				tenderId: { id: tenderId },
				supplierId,
				status: BidStatus.Sealed,
				submissionHash: receiptHash,
			});
			const savedBid = await manager.save(BidEntity, bid);

			// Tender stays PUBLISHED so other suppliers can still submit bids.
			// Only the officer seals/closes the tender via a separate endpoint.

			// 7. Envelope 1: Technical Proposal
			const techEnvelope = manager.create(TechnicalEnvelopeEntity, {
				bidId: savedBid.id,
				s3DocumentKey,
				sha256Checksum,
			});
			await manager.save(TechnicalEnvelopeEntity, techEnvelope);

			// 8. Envelope 2: Encrypted Financial Proposal
			const finEnvelope = manager.create(FinancialEnvelopeEntity, {
				bidId: savedBid.id,
				encryptedPayload: encryptedFinancialPayload,
				isDecrypted: false,
			});
			await manager.save(FinancialEnvelopeEntity, finEnvelope);

			// 9. Transactional outbox event
			const outboxEvent = manager.create(OutboxEntity, {
				aggregateType: 'Bid',
				aggregateId: savedBid.id,
				eventType: 'bid.sealed',
				payload: {
					bidId: savedBid.id,
					tenderId,
					supplierId,
					submissionHash: receiptHash,
					sealedAt: savedBid.sealedAt,
				},
				status: OutboxStatus.Pending,
			});

			await manager.save(OutboxEntity, outboxEvent);
			await this.viewRefresher.refreshTenderAnalytics();
			return {
				bidId: savedBid.id,
				submisssionHash: receiptHash,
				sealedAt: savedBid.sealedAt,
			};
		});
	}
}
