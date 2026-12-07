import 'dotenv/config';
import {
	Logger,
	UnprocessableEntityException,
	ValidationPipe,
	VersioningType,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import toFieldErrors from './common/utils/error-flatten.js';

import { AppModule } from './app.module.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
async function bootstrap() {
	const app = await NestFactory.create(AppModule);
	app.use(cookieParser());
	app.use(morgan('dev'));
	app.setGlobalPrefix('api');
	app.useGlobalPipes(
		new ValidationPipe({
			whitelist: true,
			forbidNonWhitelisted: true,
			transform: true,
			exceptionFactory: (errors) =>
				new UnprocessableEntityException({
					code: 'VALIDATION_FAILED',
					message: 'Please correct the highlighted field(s)',
					fieldErrors: toFieldErrors(errors),
				}),
		}),
	);
	app.useGlobalFilters(new HttpExceptionFilter());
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
