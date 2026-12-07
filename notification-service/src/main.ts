import 'dotenv/config';
import { Logger, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Transport } from '@nestjs/microservices';
import type { RmqOptions } from '@nestjs/microservices';
import cookieParser from 'cookie-parser';

import { NotificationServiceModule } from './notification-service.module.js';

async function bootstrap() {
	const logger = new Logger('NotificationService');

	const app = await NestFactory.create(NotificationServiceModule);
	app.use(cookieParser());
	app.setGlobalPrefix('api');
	app.enableVersioning({ type: VersioningType.URI });
	app.connectMicroservice<RmqOptions>({
		transport: Transport.RMQ,
		options: {
			url: [
				process.env.RABBITMQ_URL ??
					'amqp://guest:guest@localhost:5672',
			],
			queue: process.env.RABBITMQ_QUEUE ?? 'notification_queue',
			noAck: false,
			prefetchCount: 10,
			queueOptions: {
				durable: true,
				arguments: {
					'x-dead-letter-exchange': 'tenders_dlx',
					'x-dead-letter-routing-key': 'tenders_dlq',
				},
			},
		},
	});
	await app.startAllMicroservices();
	const port = Number(process.env.NOTIFICATION_SERVICE_PORT ?? 3004);
	await app.listen(port);
	logger.log(`Notification service is listening on port ${port}`);
}
await bootstrap();
