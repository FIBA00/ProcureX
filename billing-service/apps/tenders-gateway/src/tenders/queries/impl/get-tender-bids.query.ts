import { Query } from '@nestjs/cqrs';

import { UserRole } from '../../../auth/enums/user-roles.enum.js';

export interface TenderBidListItem {
	id: string;
	tenderId: string;
	supplierId: string;
	supplierName: string | null;
	supplierEmail: string | null;
	status: string;
	sealedAt: string;
	submissionHash: string;
	technicalScore: string | null;
	decryptedAmount: string | null;
	hasTechnicalDocument: boolean;
}

export class GetTenderBidsQuery extends Query<TenderBidListItem[]> {
	constructor(
		public readonly tenderId: string,
		public readonly userId: string,
		public readonly role: UserRole,
	) {
		super();
	}
}
