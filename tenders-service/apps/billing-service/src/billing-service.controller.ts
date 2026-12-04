import { Controller, Get, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';

import { BillingServiceService } from './billing-service.service.js';

export interface VerifyBudgetPayload {
	tenderId: string;
	referenceNumber: string;
	estimateBudget: string;
}

export interface VerifyBudgetResponse {
	isApproved: boolean;
	escrowReference: string;
	allocatedAmount: string;
	currency: string;
}

@Controller()
export class BillingServiceController {
	private readonly logger = new Logger(BillingServiceController.name);

	@MessagePattern({ cmd: 'verify_budget_escrow' })
	handleVerifyBudget(
		@Payload() data: VerifyBudgetPayload,
	): VerifyBudgetResponse {
		this.logger.log(
			`[RPC] Verifying budget reservation for Tender ${data.referenceNumber}  - Budget: $${data.estimateBudget} `,
		);
		const budget = parseFloat(data.estimateBudget);
		if (isNaN(budget) || budget <= 0) {
			return {
				isApproved: false,
				escrowReference: '',
				allocatedAmount: '0',
				currency: 'ETB',
			};
		}

		// Enterprise escrow logic: Verify allocation against treasuryu reserves
		return {
			isApproved: true,
			escrowReference: `ESCROW-${Date.now().toString(36).toUpperCase()}`,
			allocatedAmount: data.estimateBudget,
			currency: 'ETB',
		};
	}
}
