import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export class SealBidDto {
	@IsString()
	@IsNotEmpty()
	@MaxLength(512)
	s3Key!: string;

	@IsString()
	@Matches(/^[a-fA-F0-9]{64}$/)
	checksum!: string;

	@IsString()
	@IsNotEmpty()
	@MaxLength(512)
	encryptedFinancial!: string;
}
