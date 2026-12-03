import { Module } from '@nestjs/common';

import { NotificationWorkerController } from './notification-worker.controller.js';
import { NotificationWorkerService } from './notification-worker.service.js';

@Module({
	imports: [],
	controllers: [NotificationWorkerController],
	providers: [NotificationWorkerService],
})
export class NotificationWorkerModule {}
