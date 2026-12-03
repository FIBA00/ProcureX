import 'dotenv/config'
import { Logger,  VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import morgan from 'morgan';
import cookieParser  from 'cookie-parser';
import { configureApp } from './app.setup.js';
import { TendersGatewayModule } from './tenders-gateway.module.js';


async function bootstrap() {
	const logger = new Logger('bootstrap');
	const app = await NestFactory.create(TendersGatewayModule);
	configureApp(app)
	logger.log('Tenders Gateway is starting...');
	app.use(cookieParser())
	app.use(morgan('dev'));
	const allowedOrigins = [
		'http://localhost:3000',
		'http://127.0.01:3000',
		process.env.FRONTEND_ORIGIN,
	].filter(Boolean) as string[];
	
	// 1. enable cors for next.js frontend
	app.enableCors({
		origin: allowedOrigins,
		credentials: true 
	})

	app.setGlobalPrefix('api');
	app.enableVersioning({ type: VersioningType.URI });
	
	const port = process.env.PORT ?? 8000;
	await app.listen(port);
	logger.log(`Tenders Gateway is running on: ${port}`);
	logger.log(`Health check: http://localhost:${port}/api/health`);

}
await bootstrap();
