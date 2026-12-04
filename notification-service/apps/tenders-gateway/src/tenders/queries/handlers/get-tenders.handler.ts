import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { UserRole } from '../../../auth/enums/user-roles.enum.js';
import { BidEntity } from '../../entities/bid.entity.js';
import { TenderEntity, TenderStatus } from '../../entities/tender.entity.js';
import {
	GetTendersQuery,
	type GetTendersResult,
	type TenderListItem,
} from '../impl/get-tenders.query.js';

const SUPPLIER_VISIBLE_STATUSES = [
	TenderStatus.Published,
	TenderStatus.Sealed,
	TenderStatus.Closed,
	TenderStatus.TechOpened,
	TenderStatus.FinOpened,
	TenderStatus.Awarded,
];

@QueryHandler(GetTendersQuery)
export class GetTendersHandler implements IQueryHandler<
	GetTendersQuery,
	GetTendersResult
> {
	constructor(
		@InjectRepository(TenderEntity)
		private readonly tenders: Repository<TenderEntity>,
		@InjectRepository(BidEntity)
		private readonly bids: Repository<BidEntity>,
	) {}

	async execute(query: GetTendersQuery): Promise<GetTendersResult> {
		const page = Math.max(query.page, 1);
		const size = Math.min(Math.max(query.size, 1), 100);
		const skip = (page - 1) * size;

		const builder = this.tenders
			.createQueryBuilder('tender')
			.orderBy('tender.createdAt', 'DESC')
			.skip(skip)
			.take(size);

		if (query.role === UserRole.Supplier) {
			// Suppliers must never see private drafts.
			builder.andWhere('tender.status IN (:...statuses)', {
				statuses: SUPPLIER_VISIBLE_STATUSES,
			});
		} else if (query.status) {
			builder.andWhere('tender.status = :status', {
				status: query.status.toUpperCase(),
			});
		}

		const [rows, total] = await builder.getManyAndCount();

		const totalPages = Math.ceil(total / size);

		// Count bids per tender (officers see all; suppliers only see own).
		const counts = new Map<string, number>();
		const supplierHasBid = new Set<string>();
		if (rows.length > 0) {
			const tenderIds = rows.map((tender) => tender.id);

			if (query.role === UserRole.Supplier) {
				// Suppliers only check if they themselves have bid — not competitive info.
				const raw = await this.bids
					.createQueryBuilder('bid')
					.select('bid.tender_id', 'tenderId')
					.where('bid.tender_id IN (:...tenderIds)', {
						tenderIds,
					})
					.andWhere('bid.supplier_id = :supplierId', {
						supplierId: query.userId,
					})
					.getRawMany<{ tenderId: string }>();

				for (const row of raw) {
					supplierHasBid.add(row.tenderId);
				}
			} else {
				const raw = await this.bids
					.createQueryBuilder('bid')
					.select('bid.tender_id', 'tenderId')
					.addSelect('COUNT(*)', 'count')
					.where('bid.tender_id IN (:...tenderIds)', {
						tenderIds,
					})
					.groupBy('bid.tender_id')
					.getRawMany<{ tenderId: string; count: string }>();

				for (const row of raw) {
					counts.set(row.tenderId, Number(row.count));
				}
			}
		}

		const now = new Date();

		const items: TenderListItem[] = rows.map((tender) => {
			const closingAt = new Date(tender.closingAt);
			return {
				id: tender.id,
				title: tender.title,
				referenceNumber: tender.referenceNumber,
				estimatedBudget: tender.estimatedBudget,
				status: tender.status,
				closingAt: tender.closingAt.toISOString(),
				expired: now.getTime() > closingAt.getTime(),
				procurementOfficerId: tender.procurementOfficerId,
				// Suppliers must not see competitive submission counts.
				totalBids: query.role === UserRole.Supplier ? 0 : counts.get(tender.id) ?? 0,
				// Supplier's own submission status — not competitive info.
				userHasBid: supplierHasBid.has(tender.id),
				createdAt: tender.createdAt.toISOString(),
			};
		});

		return {
			items,
			meta: {
				page,
				size,
				total,
				totalPages,
			},
		};
	}
}
