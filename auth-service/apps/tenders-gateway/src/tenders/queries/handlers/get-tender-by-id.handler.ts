import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';

import { UserRole } from '../../../auth/enums/user-roles.enum.js';
import { BidEntity } from '../../entities/bid.entity.js';
import { TenderEntity, TenderStatus } from '../../entities/tender.entity.js';
import { GetTenderByIdQuery, type TenderDetail } from '../impl/get-tender-by-id.query.js';

const SUPPLIER_VISIBLE_STATUSES = [
	TenderStatus.Published,
	TenderStatus.Sealed,
	TenderStatus.Closed,
	TenderStatus.TechOpened,
	TenderStatus.FinOpened,
	TenderStatus.Awarded,
];

@QueryHandler(GetTenderByIdQuery)
export class GetTenderByIdHandler implements IQueryHandler<
	GetTenderByIdQuery,
	TenderDetail | null
> {
	constructor(
		@InjectRepository(TenderEntity)
		private readonly tenders: Repository<TenderEntity>,
		@InjectRepository(BidEntity)
		private readonly bids: Repository<BidEntity>,
	) {}

	async execute(query: GetTenderByIdQuery): Promise<TenderDetail | null> {
		const builder = this.tenders.createQueryBuilder('tender').where(
			'tender.id = :id',
			{ id: query.tenderId },
		);

		// Suppliers must never see private drafts.
		if (query.role === UserRole.Supplier) {
			builder.andWhere('tender.status IN (:...statuses)', {
				statuses: SUPPLIER_VISIBLE_STATUSES,
			});
		}

		const tender = await builder.getOne();
		if (!tender) {
			return null;
		}

		// Count bids per tender (officers see all; suppliers check own only).
		let totalBids = 0;
		let userHasBid = false;
		if (query.role === UserRole.Supplier) {
			const existing = await this.bids.findOne({
				where: { tenderId: { id: tender.id }, supplierId: query.userId },
			});
			userHasBid = !!existing;
		} else {
			const [{ count }] = (await this.bids
				.createQueryBuilder('bid')
				.select('COUNT(*)', 'count')
				.where('bid.tender_id = :tenderId', {
					tenderId: tender.id,
				})
				.getRawMany()) ?? [{ count: '0' }];
			totalBids = Number(count);
		}

		const now = new Date();

		return {
			id: tender.id,
			title: tender.title,
			referenceNumber: tender.referenceNumber,
			estimatedBudget: tender.estimatedBudget,
			status: tender.status,
			closingAt: tender.closingAt.toISOString(),
			expired: now.getTime() > new Date(tender.closingAt).getTime(),
			procurementOfficerId: tender.procurementOfficerId,
			totalBids,
			userHasBid,
			createdAt: tender.createdAt.toISOString(),
			updatedAt: tender.updatedAt.toISOString(),
		};
	}
}
