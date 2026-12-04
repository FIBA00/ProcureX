import { Test, TestingModule } from '@nestjs/testing';

import { BillingServiceController } from './billing-service.controller.js';
import { BillingServiceService } from './billing-service.service.js';

describe('BillingServiceController', () => {
	let controller: BillingServiceController;

	beforeEach(async () => {
		const app: TestingModule = await Test.createTestingModule({
			controllers: [BillingServiceController],
			providers: [BillingServiceService],
		}).compile();

		controller = app.get<BillingServiceController>(
			BillingServiceController,
		);
	});

	describe('verify_budget_escrow', () => {
		it('should approve a valid budget and return escrow reference', () => {
			const result = controller.handleVerifyBudget({
				tenderId: 'tender-1',
				referenceNumber: 'REF-001',
				estimateBudget: '500000.0000',
			});

			expect(result.isApproved).toBe(true);
			expect(result.escrowReference).toBeDefined();
			expect(result.allocatedAmount).toBe('500000.0000');
			expect(result.currency).toBe('ETB');
		});

		it('should reject a non-positive budget', () => {
			const result = controller.handleVerifyBudget({
				tenderId: 'tender-1',
				referenceNumber: 'REF-001',
				estimateBudget: '0',
			});

			expect(result.isApproved).toBe(false);
			expect(result.escrowReference).toBe('');
			expect(result.allocatedAmount).toBe('0');
		});
	});
});
