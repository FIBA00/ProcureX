import { Controller, Get } from '@nestjs/common';

@Controller()
export class AuthServiceController {
	@Get('health')
	getHealth() {
		return { service: 'auth-service', status: 'ok' };
	}
}
