import { IsUUID } from 'class-validator';

export class AwardTenderDto {
	@IsUUID()
	bidId: string;
}
