import {
	GetObjectCommand,
	PutObjectCommand,
	S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { BadRequestException, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';

export interface PresignedUrlResult {
	uploadUrl: string;
	fileKey: string;
	expiresInSeconds: number;
}

export class S3Service {
	private readonly logger = new Logger('S3Service');
	private readonly s3Client: S3Client;
	private readonly bucketName: string;

	constructor() {
		this.bucketName =
			process.env.S3_BUCKET_NAME ??
			process.env.S3_BUCKET ??
			process.env.AWS_S3_BUCKET_NAME ??
			'tenders-service-bucket';
		const endpoint = process.env.S3_ENDPOINT ?? undefined;
		const accessKeyId =
			process.env.S3_ACCESS_KEY_ID ??
			process.env.S3_ACCESS_KEY ??
			process.env.AWS_ACCESS_KEY_ID;
		const secretAccessKey =
			process.env.S3_SECRET_ACCESS_KEY ??
			process.env.S3_SECRET_KEY ??
			process.env.AWS_SECRET_ACCESS_KEY;
		this.s3Client = new S3Client({
			region:
				process.env.S3_REGION ?? process.env.AWS_REGION ?? 'us-east-1',
			endpoint: endpoint ? endpoint : undefined,
			forcePathStyle: Boolean(endpoint), // Required for localstack or custom endpoints
			credentials:
				accessKeyId && secretAccessKey
					? { accessKeyId, secretAccessKey }
					: undefined,
		});
	}

	/**
	 * Generates a temporary cryptographic signature PUT URL allowing the supplier
	 * to upload their raw document binary directly to s3
	 *
	 */
	async generatePresigendUploadUrl(
		tenderId: string,
		filename: string,
		contentType: string,
	): Promise<PresignedUrlResult> {
		const sanitizedFilename = filename.replace(/[^a-zA-Z0-9_.-]/g, '_');
		const fileKey = `tenders/${tenderId}/${randomUUID()}_${sanitizedFilename}`;
		const expiresInSeconds = 900; // 15 minutes
		const command = new PutObjectCommand({
			Bucket: this.bucketName,
			Key: fileKey,
			ContentType: contentType,
		});
		try {
			const uploadUrl = await getSignedUrl(this.s3Client, command, {
				expiresIn: expiresInSeconds,
			});
			this.logger.log(`Issued presigned PUT URL for key: ${fileKey}`);
			return {
				uploadUrl,
				fileKey,
				expiresInSeconds,
			};
		} catch (error) {
			this.logger.error('Error generating presigned URL', error);
			throw new BadRequestException('Failed to generate presigned URL');
		}
	}
	/**
	 * Generates a temporary cryptographic signature Get URL allowing the supplier
	 *
	 */
	async generatePresignedGetUrl(fileKey: string): Promise<string> {
		const command = new GetObjectCommand({
			Bucket: this.bucketName,
			Key: fileKey,
		});
		return getSignedUrl(this.s3Client, command, { expiresIn: 900 });
	}
}
