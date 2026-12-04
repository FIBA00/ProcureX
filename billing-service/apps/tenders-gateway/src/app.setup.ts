import {
	INestApplication,
	UnprocessableEntityException,
	ValidationPipe,
} from '@nestjs/common';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import toFieldErrors from './common/utils/error-flatten.js';

// Shared by main.ts and the e2e tests, so both run the same app setup
export function configureApp(app: INestApplication): void {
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
}
