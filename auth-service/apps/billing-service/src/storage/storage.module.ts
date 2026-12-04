import { ConfigModule, ConfigService } from '@nestjs/config';
import { StorageService } from './storage.service.js';
import { S3Client } from '@aws-sdk/client-s3';
import s3Config from './s3.config.js';
import { Module } from '@nestjs/common';

@Module({
	imports: [ConfigModule.forFeature(s3Config)],
	providers: [
		{
			provide: 'S3_CLIENT',
			inject: [ConfigService],
			useFactory: (config: ConfigService) =>
				new S3Client({
					endpoint: config.getOrThrow<string>('s3.endpoint'),
					region: config.getOrThrow<string>('s3.region'),
					credentials: {
						accessKeyId:
							config.getOrThrow<string>('s3.accessKeyId'),
						secretAccessKey:
							config.getOrThrow<string>('s3.secretAccessKey'),
					},
					forcePathStyle:
						config.getOrThrow<boolean>('s3.forcePathStyle'),
				}),
		},
		StorageService,
	],
	exports: [StorageService],
})
export class StorageModule {}
