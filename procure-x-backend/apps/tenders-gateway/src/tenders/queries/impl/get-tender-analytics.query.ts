import { Query } from '@nestjs/cqrs';

import { TenderAnalyticsViewEntity } from '../../entities/tender-analytics.view-entity.js';

export class GetTenderAnalyticsQuery extends Query<
	TenderAnalyticsViewEntity[]
> {
	constructor(public readonly status?: string) {
		super();
	}
}
