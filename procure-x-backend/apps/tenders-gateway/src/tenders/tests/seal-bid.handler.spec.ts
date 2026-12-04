import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
	OutboxEntity,
	OutboxStatus,
} from '../../common/outbox/outbox.entity.js';
import { SealBidHandler } from '../commands/handlers/seal-bid.handler.js';
import { SealBidCommand } from '../commands/impl/tender.commands.js';
import { BidEntity } from '../entities/bid.entity.js';
import {
	FinancialEnvelopeEntity,
	TechnicalEnvelopeEntity,
} from '../entities/envelopes.entity.js';
import { TenderEntity, TenderStatus } from '../entities/tender.entity.js';

describe('SealBidHandler', () => {
	let handler: SealBidHandler;
	let manager: any;
	const tender = {
		id: 'tender-123',
		status: TenderStatus.Published,
		closingAt: new Date('2099-12-31T23:59:59.000Z'),
	};

	beforeEach(() => {
		manager = {
			findOne: vi.fn((entity) =>
				entity === TenderEntity ? tender : null,
			),
			create: vi.fn((_entity, values) => values),
			save: vi.fn(async (entity, value) =>
				entity === BidEntity
					? { ...value, id: 'bid-123', sealedAt: new Date() }
					: value,
			),
		};
		handler = new SealBidHandler(
			{
				transaction: (callback: (entityManager: any) => Promise<unknown>) =>
					callback(manager),
			} as any,
			{ refreshTenderAnalytics: vi.fn() },
		);
	});

	it('maps the encrypted financial request value to the entity column', async () => {
		const command = new SealBidCommand(
			'tender-123',
			'supplier-123',
			'tenders/tender-123/proposal.pdf',
			'a'.repeat(64),
			'encrypted-financial-payload',
		);

		await handler.execute(command);

		expect(manager.create).toHaveBeenCalledWith(FinancialEnvelopeEntity, {
			bidId: 'bid-123',
			encryptedPayload: 'encrypted-financial-payload',
			isDecrypted: false,
		});
		expect(manager.create).toHaveBeenCalledWith(TechnicalEnvelopeEntity, {
			bidId: 'bid-123',
			s3DocumentKey: 'tenders/tender-123/proposal.pdf',
			sha256Checksum: 'a'.repeat(64),
		});
		expect(manager.create).toHaveBeenCalledWith(
			OutboxEntity,
			expect.objectContaining({
				aggregateType: 'Bid',
				aggregateId: 'bid-123',
				eventType: 'bid.sealed',
				status: OutboxStatus.Pending,
			}),
		);
	});
});
