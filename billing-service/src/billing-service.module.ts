import { Module } from '@nestjs/common';

import { BillingServiceController } from './billing-service.controller.js';

@Module({
	imports: [],
	controllers: [BillingServiceController],
})
export class BillingServiceModule {}
