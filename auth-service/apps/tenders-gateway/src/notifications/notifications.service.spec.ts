import { describe, expect, it } from 'vitest';

import { NotificationsService } from './notifications.service.js';

describe('NotificationsService', () => {
	it('sends bid-sealed events only to the matching supplier', () => {
		const service = new NotificationsService();
		const supplierEvents: unknown[] = [];
		const otherUserEvents: unknown[] = [];
		const supplierSubscription = service
			.streamForUser('supplier-1')
			.subscribe((event) => supplierEvents.push(event));
		const otherSubscription = service
			.streamForUser('supplier-2')
			.subscribe((event) => otherUserEvents.push(event));

		service.publish('bid.sealed', {
			bidId: 'bid-1',
			tenderId: 'tender-1',
			supplierId: 'supplier-1',
			submissionHash: 'receipt-hash',
		});

		expect(supplierEvents).toHaveLength(1);
		expect(otherUserEvents).toHaveLength(0);

		supplierSubscription.unsubscribe();
		otherSubscription.unsubscribe();
		service.onModuleDestroy();
	});

	it('broadcasts published tenders to connected authenticated users', () => {
		const service = new NotificationsService();
		const events: unknown[] = [];
		const subscription = service
			.streamForUser('user-1')
			.subscribe((event) => events.push(event));

		service.publish('tender.published', {
			tenderId: 'tender-1',
			referenceNumber: 'REF-1',
		});

		expect(events).toHaveLength(1);
		subscription.unsubscribe();
		service.onModuleDestroy();
	});
});
