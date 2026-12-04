import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { GatewayController } from './gateway.controller.js';
import { GatewayProxyService } from './gateway-proxy.service.js';

@Module({
	imports: [ConfigModule.forRoot({ isGlobal: true })],
	controllers: [GatewayController],
	providers: [GatewayProxyService],
})
export class GatewayModule {}
