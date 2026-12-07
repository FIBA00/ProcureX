import { RmqContext } from '@nestjs/microservices';
import { describe, expect, it, vi } from 'vitest';

import { NotificationWorkerController } from './notification-worker.controller.js';
import { NotificationsService } from './notifications/notifications.service.js';

describe('NotificationWorkerController', () => {
	it('acknowledges bid.sealed after processing the receipt', async () => {
		const channel = {
			ack: vi.fn(),
			nack: vi.fn(),
		};
		const message = {};
		const context = {
			getChannelRef: () => channel,
			getMessage: () => message,
		} as RmqContext;
		const controller = new NotificationWorkerController(
			new NotificationsService(),
		);

		await controller.handleBidSealed(
			{
				bidId: 'bid-123',
				tenderId: 'tender-123',
				supplierId: 'supplier-123',
				submissionHash: 'receipt-hash',
			},
			context,
		);

		expect(channel.ack).toHaveBeenCalledWith(message);
		expect(channel.nack).not.toHaveBeenCalled();
	});
});
