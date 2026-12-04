import { Query } from '@nestjs/cqrs';

import { UserRole } from '../../../auth/enums/user-roles.enum.js';
import { type TenderBidListItem } from './get-tender-bids.query.js';

export class GetMyBidsQuery extends Query<TenderBidListItem[]> {
	constructor(
		public readonly userId: string,
		public readonly role: UserRole,
	) {
		super();
	}
}
