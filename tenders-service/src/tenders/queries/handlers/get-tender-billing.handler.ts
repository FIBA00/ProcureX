import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { DataSource } from 'typeorm';

import { GetTenderBillingQuery } from '../impl/get-tender-billing.query.js';

@QueryHandler(GetTenderBillingQuery)
export class GetTenderBillingHandler implements IQueryHandler<GetTenderBillingQuery> {
	constructor(private readonly dataSource: DataSource) {}
	async execute(query: GetTenderBillingQuery) {
		// Cross-database join executed directly by the PostgreSQL engine
		return this.dataSource.query(
			`SELECT
				t.id AS "tenderId",
				t.reference_number AS "referenceNumber",
				t.title AS "tenderTitle",
				t.estimated_budget AS "estimatedBudget",
				fi.id AS "invoiceId",
				fi.amount AS "invoiceAmount",
				fi.status AS "invoiceStatus",
				fi.paid_at AS "paidAt"
			FROM tenders t
			LEFT JOIN foreign_invoices fi ON t.id = fi.tender_id
			WHERE t.id = $1;`,
			[query.tenderId],
		);
	}
}
