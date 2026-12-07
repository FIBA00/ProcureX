import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { TenderAnalyticsViewEntity } from '../../entities/tender-analytics.view-entity.js';
import { GetTenderAnalyticsQuery } from '../impl/get-tender-analytics.query.js';

@QueryHandler(GetTenderAnalyticsQuery)
export class GetTenderAnalyticsHandler implements IQueryHandler<
	GetTenderAnalyticsQuery,
	TenderAnalyticsViewEntity
> {
	constructor(
		@InjectRepository(TenderAnalyticsViewEntity)
		private readonly analyticsRepo: Repository<TenderAnalyticsViewEntity>,
	) {}
	async execute(
		query: GetTenderAnalyticsQuery,
	): Promise<TenderAnalyticsViewEntity[]> {
		if (query.status) {
			return this.analyticsRepo.find({
				where: { tenderStatus: query.status },
				order: { createdAt: 'DESC' },
			});
		}
		return this.analyticsRepo.find({
			order: { createdAt: 'DESC' },
		});
	}
}
