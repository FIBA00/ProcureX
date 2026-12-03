import { Logger, ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { TendersGatewayModule } from './tenders-gateway.module.js';

async function bootstrap() {
	const logger = new Logger('bootstrap');
	const app = await NestFactory.create(TendersGatewayModule);

	// 1. enebale global validation for dtos
	app.useGlobalPipes(
		new ValidationPipe({
		  whitelist: true,
		  transform: true,
		}),
	)
	// 2. enable cors for next.js frontend
	app.enableCors({
		origin: [process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000'],
		method: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
		credentials: true 
	})

	// 3. Global route prefix 
	app.setGlobalPrefix('api');
	app.enableVersioning({ type: VersioningType.URI });
	
	const port = process.env.PORT ?? 8000;
	await app.listen(port);
	logger.log(`Tenders Gateway is running on: ${port}`);
}
await bootstrap();
