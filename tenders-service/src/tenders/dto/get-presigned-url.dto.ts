import { IsIn, IsNotEmpty, IsNumber, IsString, Max } from 'class-validator';

const ALLOWED_TENDER_MIME_TYPES = [
	'application/pdf',
	'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
	'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
	'image/jpeg',
	'image/png',
];

export class GetPresignedUrlDto {
	@IsString()
	@IsNotEmpty()
	filename: string;

	@IsString()
	@IsIn(ALLOWED_TENDER_MIME_TYPES, {
		message:
			'Invalid file format. only PDF, .docx, .xlsx, .jpeg, .png> are allowed',
	})
	contentType: string;

	@IsNumber()
	@Max(50 * 1024 * 1024, {
		message: 'Individual document size should not exceed 50MB',
	})
	filesize: number;
}
