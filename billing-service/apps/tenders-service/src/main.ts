import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { TendersServiceModule } from './tenders-service.module.js';

async function bootstrap() {
	const app = await NestFactory.create(TendersServiceModule);
	const port = Number(process.env.TENDERS_SERVICE_PORT ?? 3003);
	await app.listen(port);
	new Logger('TendersService').log(
		`Tenders service is listening on port ${port}`,
	);
}

await bootstrap();
