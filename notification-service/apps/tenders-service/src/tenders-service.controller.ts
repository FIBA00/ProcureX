import { Controller, Get } from '@nestjs/common';

@Controller()
export class TendersServiceController {
	@Get('health')
	getHealth() {
		return { service: 'tenders-service', status: 'ok' };
	}
}
