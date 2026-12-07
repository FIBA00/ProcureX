import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';

// import {AppModule} from "./app.module.js"
import { BillingServiceModule } from './billing-service.module.js';

async function bootstrap() {
	const logger = new Logger('BillingService');
	const port = Number(process.env.BILLING_SERVICE_PORT ?? 3002);
	const app = await NestFactory.createMicroservice<MicroserviceOptions>(
		BillingServiceModule,
		{
			transport: Transport.TCP,
			options: {
				host: process.env.BILLING_SERVICE_BIND_HOST ?? '0.0.0.0',
				port,
			},
		},
	);
	await app.listen();
	logger.log(`Billing Service is listening on port ${port}`);
}
await bootstrap();
