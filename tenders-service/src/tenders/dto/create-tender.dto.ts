import {
	IsDateString,
	IsNotEmpty,
	IsString,
	Matches,
	MaxLength,
} from 'class-validator';

export class CreateTenderDto {
	@IsString()
	@IsNotEmpty()
	@MaxLength(255)
	title!: string;

	@IsString()
	@IsNotEmpty()
	@MaxLength(255)
	referenceNumber!: string;

	@IsString()
	@Matches(/^\d{1,14}(?:\.\d{1,4})?$/, {
		message:
			'estimatedBudget must be a non-negative amount with up to 14 integer digits and 4 decimal places',
	})
	estimatedBudget!: string;

	@IsDateString()
	closingAt!: string;
}
