import { Module } from '@nestjs/common';

import { TendersServiceController } from './tenders-service.controller.js';

@Module({
	controllers: [TendersServiceController],
})
export class TendersServiceModule {}
