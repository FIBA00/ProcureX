import { Injectable } from '@nestjs/common';

@Injectable()
export class TendersGatewayService {
	getHello(): string {
		return 'Hello World!';
	}
}
