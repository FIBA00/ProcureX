import { Query } from '@nestjs/cqrs';

import { UserRole } from '../../../auth/enums/user-roles.enum.js';
import { BidEntity } from '../../entities/bid.entity.js';

export class GetMyBidsQuery extends Query<BidEntity[]> {
	constructor(
		public readonly userId: string,
		public readonly role: UserRole,
	) {
		super();
	}
}
