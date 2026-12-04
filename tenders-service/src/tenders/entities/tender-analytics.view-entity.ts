import { PrimaryColumn, ViewColumn, ViewEntity } from 'typeorm';

@ViewEntity({
	name: 'tender_analytics_mv',
	materialized: true,
	synchronize: false,
})
export class TenderAnalyticsViewEntity {
	@PrimaryColumn('uuid', { name: 'tender_id' })
	tenderId: string;

	@ViewColumn({ name: 'tender_title' })
	tenderTitle: string;

	@ViewColumn({ name: 'reference_number' })
	referenceNumber: string;

	@ViewColumn({ name: 'estimated_budget' })
	estimatedBudget: string;

	@ViewColumn({ name: 'tender_status' })
	tenderStatus: string;

	@ViewColumn({ name: 'closing_at' })
	closingAt: Date;

	@ViewColumn({ name: 'total_bids' })
	totalBids: number;

	@ViewColumn({ name: 'created_at' })
	createdAt: Date;
}
