import { BadRequestException, ConflictException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { PublishTenderHandler } from '../commands/handlers/publish-tender.handler.js';
import { PublisherTenderCommand } from '../commands/impl/tender.commands.js';
import { TenderStatus } from '../entities/tender.entity.js';

describe('PublishTenderHandler (CQRS Write Stack & FSM)', () => {
	let handler: PublishTenderHandler;
	let mockDataSource: any;
	let mockBillingClient: any;
	let mockEntityManager: any;

	beforeEach(() => {
		mockBillingClient = {
			send: vi
				.fn()
				.mockReturnValue(
					of({ isApproved: true, escrowReference: 'ESCROW-999' }),
				),
		};
		mockEntityManager = {
			findOne: vi.fn(),
			save: vi
				.fn()
				.mockImplementation((_, entity) => Promise.resolve(entity)),
			create: vi.fn().mockImplementation((_, data) => ({
				id: 'outbox-uuid',
				...data,
			})),
		};
		mockDataSource = {
			transaction: vi
				.fn()
				.mockImplementation((cb) => cb(mockEntityManager)),
		};
		handler = new PublishTenderHandler(
			mockDataSource,
			{ refreshTenderAnalytics: vi.fn() },
			mockBillingClient,
		);
	});

	it('should reject publishing if tender is not in DRAFT status', async () => {
		mockEntityManager.findOne.mockResolvedValue({
			id: 'tender-1',
			status: TenderStatus.Published,
			closingAt: new Date(Date.now() + 86400000),
		});
		const command = new PublisherTenderCommand('tender-1', 'officer-1');

		await expect(handler.execute(command)).rejects.toThrow(
			ConflictException,
		);
		expect(mockBillingClient.send).not.toHaveBeenCalled();
	});

	it('should reject publishing if the closing deadline is in the past', async () => {
		mockEntityManager.findOne.mockResolvedValue({
			id: 'tender-1',
			status: TenderStatus.Draft,
			closingAt: new Date(Date.now() - 3600000),
		});
		const command = new PublisherTenderCommand('tender-1', 'officer-1');

		await expect(handler.execute(command)).rejects.toThrow(
			BadRequestException,
		);
	});

	it('should verify escrow via TCP RPC and commit status with outbox event', async () => {
		const mockTender = {
			id: 'tender-1',
			referenceNumber: 'REF-2026-001',
			estimatedBudget: '500000.0000',
			status: TenderStatus.Draft,
			closingAt: new Date(Date.now() + 86400000),
		};
		mockEntityManager.findOne.mockResolvedValue(mockTender);
		const command = new PublisherTenderCommand('tender-1', 'officer-1');

		const result = await handler.execute(command);

		expect(result.status).toBe(TenderStatus.Published);
		expect(result.escrowRef).toBe('ESCROW-999');
		expect(mockBillingClient.send).toHaveBeenCalledWith(
			{ cmd: 'verify_budget_escrow' },
			{
				tenderId: 'tender-1',
				referenceNumber: 'REF-2026-001',
				estimateBudget: '500000.0000',
			},
		);
		expect(mockEntityManager.save).toHaveBeenCalledTimes(3);
	});
});
