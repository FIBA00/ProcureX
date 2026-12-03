// apps/billing/src/storage/storage.service.ts
import { Inject, Injectable } from '@nestjs/common';
import { S3Client } from '@aws-sdk/client-s3';

@Injectable()
export class StorageService {
  constructor(@Inject('S3_CLIENT') private readonly s3: S3Client) {}

  // TODO: implement
  // - uploadFile(key: string, body: Buffer, contentType: string): Promise<void>
  // - getSignedDownloadUrl(key: string, expiresInSeconds: number): Promise<string>
  // - deleteFile(key: string): Promise<void>
}