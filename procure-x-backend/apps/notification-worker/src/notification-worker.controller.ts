import { Controller, Get, Logger } from '@nestjs/common';
import { Ctx, EventPattern, Payload, RmqContext } from '@nestjs/microservices';

import { NotificationWorkerService } from './notification-worker.service.js';


@Controller()
export class NotificationWorkerController {
	private readonly logger = new Logger(NotificationWorkerController.name);

	@EventPattern('tender.published')
	async handleTenderPublished(@Payload() data: any, @Ctx() context: unknown) {
		const rmqContext = context as RmqContext;
		const channel = rmqContext.getChannelRef();
		const originalMessage = rmqContext.getMessage();

		this.logger.log(
			`[WORKER] Received 'tender.published' for Tender ${data.referenceNumber}}`,
		);

		try {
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

	async handleBidSealed(@Payload() data: any, @Ctx() context: RmqContext) {
		const channel = context.getChannelRef();
		const originalMessage = context.getMessage();

		try {
			this.logger.log(
				`[WORKER] Sent submission reciept ${data.submissionHash} to Supplier #${data.supplierId}`,
			);
			channel.ack(originalMessage);
		} catch (error: any) {
			channel.nack(originalMessage, false, false);
		}
	}
}
