import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AuthorizationModule } from './auth/authorization.module.js';
import { NotificationsController } from './notifications/notifications.controller.js';
import { NotificationsService } from './notifications/notifications.service.js';
import { NotificationWorkerController } from './notification-worker.controller.js';
import { NotificationWorkerService } from './notification-worker.service.js';

@Module({
	imports: [ConfigModule.forRoot({ isGlobal: true }), AuthorizationModule],
	controllers: [NotificationWorkerController, NotificationsController],
	providers: [NotificationWorkerService, NotificationsService],
})
export class NotificationWorkerModule {}
