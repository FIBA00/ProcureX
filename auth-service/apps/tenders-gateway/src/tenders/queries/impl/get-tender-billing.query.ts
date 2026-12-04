import { Query } from '@nestjs/cqrs';

export class GetTenderBillingQuery extends Query<any> {
	constructor(public readonly tenderId: string) {
		super();
	}
}
