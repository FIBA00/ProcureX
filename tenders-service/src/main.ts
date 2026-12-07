import 'dotenv/config';
import { Logger, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { configureApp } from './app.setup.js';
import { TendersServiceModule } from './tenders-service.module.js';

async function bootstrap() {
	const logger = new Logger('bootstrap');
	const app = await NestFactory.create(TendersServiceModule);
	configureApp(app);
	logger.log('Tenders Service is starting...');
	app.use(cookieParser());
	app.use(morgan('dev'));
	const allowedOrigins = [
		'http://localhost:3000',
		'http://127.0.0.1:3000',
		process.env.FRONTEND_ORIGIN,
	].filter(Boolean) as string[];

	// 1. enable cors for next.js frontend
	app.enableCors({
		origin: allowedOrigins,
		credentials: true,
	});

	app.enableVersioning({ type: VersioningType.URI });

	const port = process.env.TENDERS_SERVICE_PORT ?? 3003;
	await app.listen(port);
	logger.log(`Tenders Service is running on: ${port}`);
}
await bootstrap();
