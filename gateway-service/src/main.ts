import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NextFunction, Request, Response } from 'express';
import morgan from 'morgan';

import { GatewayModule } from './gateway.module.js';
import { GatewayProxyService } from './gateway-proxy.service.js';

async function bootstrap() {
	const logger = new Logger('Gateway');
	const app = await NestFactory.create(GatewayModule);
	app.use(morgan('dev'));
	const allowedOrigins = [
		'http://localhost:3000',
		'http://127.0.0.1:3000',
		process.env.FRONTEND_ORIGIN,
	].filter(Boolean);
	app.enableCors({ origin: allowedOrigins, credentials: true });

	const proxy = app.get(GatewayProxyService);
	app.use((req: Request, res: Response, next: NextFunction) => {
		if (!proxy.handles(req.path)) {
			next();
			return;
		}

		void proxy.forward(req, res).catch((error: unknown) => {
			const message =
				error instanceof Error ? error.message : String(error);
			logger.error(`Gateway upstream request failed: ${message}`);
			if (!res.headersSent) {
				res.status(502).json({
					statusCode: 502,
					message: 'Upstream service unavailable',
				});
			} else {
				res.destroy();
			}
		});
	});

	app.setGlobalPrefix('api');

	const port = Number(process.env.PORT ?? 8000);
	await app.listen(port);
	logger.log(`Gateway is listening on port ${port}`);
}

await bootstrap();
