import { Controller, Logger } from '@nestjs/common';
import { Ctx, EventPattern, Payload, RmqContext } from '@nestjs/microservices';

import { NotificationsService } from './notifications/notifications.service.js';

@Controller()
export class NotificationWorkerController {
	private readonly logger = new Logger(NotificationWorkerController.name);

	constructor(private readonly notifications: NotificationsService) {}

	@EventPattern('tender.published')
	async handleTenderPublished(@Payload() data: any, @Ctx() context: unknown) {
		const rmqContext = context as RmqContext;
		const channel = rmqContext.getChannelRef();
		const originalMessage = rmqContext.getMessage();

		this.logger.log(
			`[WORKER] Received 'tender.published' for Tender ${data.referenceNumber}}`,
		);

		try {
			this.notifications.publish('tender.published', data);
			// simulate batch vendor notifcation & audit log createion
			this.logger.log(
				`[WORKER] Dispatched iniviatation emails for Tender ${data.referenceNumber}`,
			);
			// TODO: send notification to the frontend for displaying on global board for display.
			// explicit ACK: sage to remove from queue
			channel.ack(originalMessage);
		} catch (error: any) {
			this.logger.error(
				`[WORKER] Error processing 'tender.published' for Tender ${data.referenceNumber}: ${error.message}`,
			);
			// NACK with requeue: false to send the message to the dead-letter queue
			channel.nack(originalMessage, false, false);
		}
	}

	@EventPattern('bid.sealed')
	async handleBidSealed(@Payload() data: any, @Ctx() context: unknown) {
		const rmqContext = context as RmqContext;
		const channel = rmqContext.getChannelRef();
		const originalMessage = rmqContext.getMessage();

		try {
			this.notifications.publish('bid.sealed', data);
			this.logger.log(
				`[WORKER] Processed sealed bid receipt ${data.submissionHash} for Supplier #${data.supplierId} on Tender #${data.tenderId}`,
			);
			channel.ack(originalMessage);
		} catch (error) {
			this.logger.error(
				`[WORKER] Failed to process 'bid.sealed': ${error instanceof Error ? error.message : String(error)}`,
			);
			channel.nack(originalMessage, false, false);
		}
	}
}
