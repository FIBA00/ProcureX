import { Controller, Get } from '@nestjs/common';

@Controller()
export class GatewayController {
	@Get('health')
	getHealth() {
		return { service: 'gateway', status: 'ok' };
	}
}
