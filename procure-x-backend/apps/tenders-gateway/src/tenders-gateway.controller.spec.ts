import { Test, TestingModule } from '@nestjs/testing';

import { TendersGatewayService } from './tenders-gateway.service.js';

describe('TendersGatewayController', () => {
	let service: TendersGatewayService;

	beforeEach(async () => {
		const app: TestingModule = await Test.createTestingModule({
			providers: [TendersGatewayService],
		}).compile();

		service = app.get<TendersGatewayService>(TendersGatewayService);
	});

	describe('root', () => {
		it('should return "Hello World!"', () => {
			expect(service.getHello()).toBe('Hello World!');
		});
	});
});
