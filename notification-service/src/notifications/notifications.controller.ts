import { Controller, Get, Sse, UseGuards } from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { NotificationsService } from './notifications.service.js';

@Controller({ path: 'notifications', version: '1' })
@UseGuards(JwtAuthGuard)
export class NotificationsController {
	constructor(private readonly notificationsService: NotificationsService) {}

	@Get()
	list(@CurrentUser() user: JwtPayload) {
		return this.notificationsService.listForUser(user.sub);
	}

	@Sse('stream')
	stream(@CurrentUser() user: JwtPayload) {
		return this.notificationsService.streamForUser(user.sub);
	}
}
