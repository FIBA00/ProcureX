import { Query } from '@nestjs/cqrs';

import { UserRole } from '../../../auth/enums/user-roles.enum.js';

export interface TenderDetail {
	id: string;
	title: string;
	referenceNumber: string;
	estimatedBudget: string;
	status: string;
	closingAt: string;
	expired: boolean;
	procurementOfficerId: string;
	totalBids: number;
	userHasBid: boolean;
	createdAt: string;
	updatedAt: string;
}

export class GetTenderByIdQuery extends Query<TenderDetail | null> {
	constructor(
		public readonly tenderId: string,
		public readonly userId: string,
		public readonly role: UserRole,
	) {
		super();
	}
}
