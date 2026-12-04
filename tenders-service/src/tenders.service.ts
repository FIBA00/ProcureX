import { Injectable } from '@nestjs/common';

@Injectable()
export class TendersService {
	getHello(): string {
		return 'Hello World!';
	}
}
