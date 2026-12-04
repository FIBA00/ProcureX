import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AuthServiceModule } from './auth-service.module.js';

async function bootstrap() {
	const app = await NestFactory.create(AuthServiceModule);
	const port = Number(process.env.AUTH_SERVICE_PORT ?? 3001);
	await app.listen(port);
	new Logger('AuthService').log(`Auth service is listening on port ${port}`);
}

await bootstrap();
