import {
	Column,
	CreateDateColumn,
	Entity,
	Index,
	PrimaryGeneratedColumn,
} from 'typeorm';

@Entity({ name: 'tender_documents' })
export class TenderDocumentEntity {
	@PrimaryGeneratedColumn('uuid')
	id: string;

	@Index('idx_tender_documents_tender')
	@Column({ type: 'uuid', name: 'tender_id' })
	tenderId: string;

	@Column({ type: 'varchar', length: 255 })
	filename: string;

	@Column({ type: 'varchar', length: 255, name: 'content_type' })
	contentType: string;

	@Column({ type: 'varchar', length: 512, name: 's3_key' })
	s3Key: string;

	@Column({ type: 'bigint', name: 'filesize' })
	filesize: string;

	@Column({ type: 'uuid', name: 'uploaded_by' })
	uploadedBy: string;

	@CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
	createdAt: Date;
}
