import {
	Inject,
	Injectable,
	Logger,
	OnModuleDestroy,
	OnModuleInit,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { DataSource } from 'typeorm';

import { NotificationsService } from '../../notifications/notifications.service.js';
import { OutboxEntity, OutboxStatus } from './outbox.entity.js';

@Injectable()
export class OutboxRelayService implements OnModuleInit, OnModuleDestroy {
	private readonly logger = new Logger(OutboxRelayService.name);
	private timer: NodeJS.Timeout | null = null;
	private isProcessing = false;

	constructor(
		private readonly dataSOurce: DataSource,
		@Inject('RABBITMQ_PRODUCER_CLIENT')
		private readonly rmqClient: ClientProxy,
		private readonly notificationsService: NotificationsService,
	) {}

	onModuleInit() {
		// poll the outbox table every 2 seconds
		this.timer = setInterval(() => this.processOutbox(), 2000);
	}

	onModuleDestroy() {
		if (this.timer) {
			clearInterval(this.timer);
		}
	}

	async processOutbox() {
		if (this.isProcessing) {
			return;
		}
		this.isProcessing = true;

		try {
			const outboxRepo = this.dataSOurce.getRepository(OutboxEntity);
			// Fetch batch of pending events ordered by creation timestamp
			const events = await outboxRepo.find({
				where: { status: OutboxStatus.Pending },
				order: { createdAt: 'ASC' },
				take: 20,
			});

			for (const event of events) {
				try {
					// emit event to RabbitMQ
					this.rmqClient.emit(event.eventType, event.payload);
					this.notificationsService.publish(
						event.eventType,
						event.payload,
					);
					event.status = OutboxStatus.Published;
					await outboxRepo.save(event);
					this.logger.log(
						`[Outbox Relay] Emitted ${event.eventType} fro aggregate #${event.aggregateId}`,
					);
				} catch (error: any) {
					event.retryCount += 1;
					if (event.retryCount >= 5) {
						event.status = OutboxStatus.Failed;
					}
					await outboxRepo.save(event);
					this.logger.error(
						`[Outbox Relay] Failed to relay outbox event ${event.id}: ${error.message}`,
					);
				}
			}
		} catch (error: any) {
			this.logger.error(`Failed to process outbox: ${error.message}`);
		} finally {
			this.isProcessing = false;
		}
	}
}
