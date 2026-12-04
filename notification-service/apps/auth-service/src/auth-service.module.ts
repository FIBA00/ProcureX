import { Module } from '@nestjs/common';

import { AuthServiceController } from './auth-service.controller.js';

@Module({
	controllers: [AuthServiceController],
})
export class AuthServiceModule {}
