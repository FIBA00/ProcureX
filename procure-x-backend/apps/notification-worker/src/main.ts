import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';

import { NotificationWorkerModule } from './notification-worker.module.js';

async function bootstrap() {
	const logger = new Logger('NotificationWorker');

	const app = await NestFactory.createMicroservice<MicroserviceOptions>(
		NotificationWorkerModule,
		{
			transport: Transport.RMQ,
			options: {
				url: [
					process.env.RABBITMQ_URL ??
						'amqp://guest:guest@localhost:5672',
				],
				queue: process.env.RABBITMQ_QUEUE ?? 'notification_queue',
				noAck: false, // Mandatory: Manual ack/nack encforcement
				prefetchCount: 10,
				queueOptions: {
					durable: true,
					arguments: {
						'x-dead-letter-exchange': 'tenders_dlx',
						'x-dead-letter-routing-key': 'tenders_dlq',
					},
				},
			},
		},
	);
	await app.listen();

	logger.log('Notification Worker started');
}
await bootstrap();
