import { Module } from '@nestjs/common';

import { BillingServiceController } from './billing-service.controller.js';
import { BillingServiceService } from './billing-service.service.js';

@Module({
	imports: [],
	controllers: [BillingServiceController],
	providers: [BillingServiceService],
})
export class BillingServiceModule {}
