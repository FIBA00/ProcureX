import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CreateTenderHandler } from '../commands/handlers/create-tender.handler.js';
import { CreateTenderCommand } from '../commands/impl/tender.commands.js';
import { TenderEntity, TenderStatus } from '../entities/tender.entity.js';

describe('CreateTenderHandler', () => {
	let handler: CreateTenderHandler;
	let dataSource: any;
	let manager: any;

	beforeEach(() => {
		manager = {
			create: vi.fn((_entity, values) => values),
			save: vi.fn(async (tender) => ({
				...tender,
				id: 'tender-123',
			})),
		};
		dataSource = { manager };
		handler = new CreateTenderHandler(dataSource);
	});

	it('creates a draft tender owned by the requesting officer and returns its ID', async () => {
		const closingAt = new Date('2099-12-31T23:59:59.000Z');
		const command = new CreateTenderCommand(
			'Office equipment procurement',
			'REF-123',
			'120000.0000',
			closingAt,
			'officer-123',
		);

		await expect(handler.execute(command)).resolves.toEqual({
			id: 'tender-123',
			referenceNumber: 'REF-123',
		});
		expect(manager.create).toHaveBeenCalledWith(TenderEntity, {
			title: 'Office equipment procurement',
			referenceNumber: 'REF-123',
			estimatedBudget: '120000.0000',
			closingAt,
			procurementOfficerId: 'officer-123',
			status: TenderStatus.Draft,
		});
	});
});
