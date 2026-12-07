import 'dotenv/config';
import { Logger, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';

import { configureApp } from './app.setup.js';
import { AuthServiceModule } from './auth-service.module.js';

async function bootstrap() {
	const app = await NestFactory.create(AuthServiceModule);
	configureApp(app);
	app.use(cookieParser());
	app.use(morgan('dev'));
	app.enableCors({
		origin: [
			'http://localhost:3000',
			'http://127.0.0.1:3000',
			process.env.FRONTEND_ORIGIN,
		].filter(Boolean),
		credentials: true,
	});
	app.enableVersioning({ type: VersioningType.URI });

	const port = Number(process.env.AUTH_SERVICE_PORT ?? 3001);
	await app.listen(port);
	new Logger('AuthService').log(`Auth service is listening on port ${port}`);
}

await bootstrap();
