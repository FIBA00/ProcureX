import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { UserRole } from '../../../auth/enums/user-roles.enum.js';
import { BidEntity } from '../../entities/bid.entity.js';
import { GetMyBidsQuery } from '../impl/get-my-bids.query.js';

@QueryHandler(GetMyBidsQuery)
export class GetMyBidsHandler implements IQueryHandler<
	GetMyBidsQuery,
	BidEntity[]
> {
	constructor(
		@InjectRepository(BidEntity)
		private readonly bids: Repository<BidEntity>,
	) {}

	async execute(query: GetMyBidsQuery): Promise<BidEntity[]> {
		const builder = this.bids.createQueryBuilder('bid');

		// Suppliers only ever see their own bids — never another vendor's.
		if (query.role === UserRole.Supplier) {
			builder.andWhere('bid.supplier_id = :supplierId', {
				supplierId: query.userId,
			});
		}

		return builder.getMany();
	}
}
