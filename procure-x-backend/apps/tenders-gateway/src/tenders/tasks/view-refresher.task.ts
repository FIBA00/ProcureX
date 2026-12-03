import { Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';

export class ViewRefresherService {
	private readonly logger = new Logger(ViewRefresherService.name);

	constructor(private readonly dataSource: DataSource) {}

	/**
	 * Refreshes the on-disk materialized view
	 * 'CONCURRENTLY' guarantees that SELECT queries from active users are NEVER blocked.
	 *
	 */
	async refreshTenderAnalytics(): Promise<void> {
		const start = Date.now();
		try {
			await this.dataSource.query(
				'REFRESH MATERIALIZED VIEW CONCURRENTLY tender_analytics_mv;',
			);
			this.logger.log(
				`[CQRS Read MOdel] Materialzed view refreshed in ${Date.now()}`,
			);
		} catch (error: any) {
			this.logger.error('Error refreshing tender analytics', error);
		}
	}
}
