import { Query } from '@nestjs/cqrs';

import { UserRole } from '../../../auth/enums/user-roles.enum.js';

export interface TenderListItem {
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
}

export interface GetTendersResult {
	items: TenderListItem[];
	meta: {
		page: number;
		size: number;
		total: number;
		totalPages: number;
	};
}

export class GetTendersQuery extends Query<GetTendersResult> {
	constructor(
		public readonly userId: string,
		public readonly role: UserRole,
		public readonly status?: string,
		public readonly page = 1,
		public readonly size = 10,
	) {
		super();
	}
}
