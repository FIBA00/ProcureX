import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { UserRole } from '../../../auth/enums/user-roles.enum.js';
import { BidEntity } from '../../entities/bid.entity.js';
import { GetMyBidsQuery } from '../impl/get-my-bids.query.js';
import { type TenderBidListItem } from '../impl/get-tender-bids.query.js';

@QueryHandler(GetMyBidsQuery)
export class GetMyBidsHandler implements IQueryHandler<
	GetMyBidsQuery,
	TenderBidListItem[]
> {
	constructor(
		@InjectRepository(BidEntity)
		private readonly bids: Repository<BidEntity>,
	) {}

	async execute(query: GetMyBidsQuery): Promise<TenderBidListItem[]> {
		const builder = this.bids
			.createQueryBuilder('bid')
			.leftJoinAndSelect('bid.tenderId', 'tender');

		// Suppliers only ever .,see their own bids — never another vendor's.
		if (query.role === UserRole.Supplier) {
			builder.andWhere('bid.supplier_id = :supplierId', {
				supplierId: query.userId,
			});
		}

		const entities = await builder.getMany();

		return entities.map((bid) => ({
			id: bid.id,
			tenderId: bid.tenderId.id,
			supplierId: bid.supplierId,
			supplierName: null,
			supplierEmail: null,
			status: bid.status,
			sealedAt: bid.sealedAt.toISOString(),
			submissionHash: bid.submissionHash,
			technicalScore: bid.technicalScore ?? null,
			decryptedAmount: null,
			hasTechnicalDocument: false,
		}));
	}
}
