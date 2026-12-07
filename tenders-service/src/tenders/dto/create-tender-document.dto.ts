import {
	IsIn,
	IsNotEmpty,
	IsNumber,
	IsString,
	Max,
	Min,
} from 'class-validator';

const ALLOWED_DOCUMENT_MIME_TYPES = [
	'application/pdf',
	'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
	'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
	'image/jpeg',
	'image/png',
];

export class CreateTenderDocumentDto {
	@IsString()
	@IsNotEmpty()
	filename: string;

	@IsString()
	@IsIn(ALLOWED_DOCUMENT_MIME_TYPES, {
		message:
			'Invalid file format. Only PDF, DOCX, XLSX, JPEG, and PNG are allowed.',
	})
	contentType: string;

	@IsNumber()
	@Min(1)
	@Max(50 * 1024 * 1024, {
		message: 'Individual document size should not exceed 50MB',
	})
	filesize: number;
}
