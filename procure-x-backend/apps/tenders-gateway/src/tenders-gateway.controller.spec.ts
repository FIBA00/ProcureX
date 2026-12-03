import { Test, TestingModule } from '@nestjs/testing';

import { TendersGatewayController } from './tenders-gateway.controller.js';
import { TendersGatewayService } from './tenders-gateway.service.js';

describe('TendersGatewayController', () => {
	let tendersGatewayController: TendersGatewayController;

	beforeEach(async () => {
		const app: TestingModule = await Test.createTestingModule({
			controllers: [TendersGatewayController],
			providers: [TendersGatewayService],
		}).compile();

		tendersGatewayController = app.get<TendersGatewayController>(
			TendersGatewayController,
		);
	});

	describe('root', () => {
		it('should return "Hello World!"', () => {
			expect(tendersGatewayController.getHello()).toBe('Hello World!');
		});
	});
});
