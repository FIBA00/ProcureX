import {
	Column,
	CreateDateColumn,
	Entity,
	Index,
	PrimaryGeneratedColumn,
} from 'typeorm';

// Physical Table 1: Technical Proposal (Auditable during Tech_opened)
@Entity({ name: 'technical_envelopes' })
export class TechnicalEnvelopeEntity {
	@PrimaryGeneratedColumn('uuid')
	id: string;

	@Index({ unique: true })
	@Column({ type: 'uuid', name: 'bid_id' })
	bidId: string;

	@Column({ type: 'varchar', length: 512, name: 's3_document_key' })
	s3DocumentKey: string;

	@Column({ type: 'varchar', length: 64, name: 'sha256_checksum' })
	sha256Checksum: string;

	@CreateDateColumn({
		type: 'timestamptz',
		name: 'created_at',
	})
	createdAt: Date;
}

// Physical Table 2: Financial Proposal (Auditable during Fin_opened)

@Entity({ name: 'financial_envelopes' })
export class FinancialEnvelopeEntity {
	@PrimaryGeneratedColumn('uuid')
	id: string;

	@Index({ unique: true })
	@Column({ type: 'uuid', name: 'bid_id' })
	bidId: string;

	// Encrypted ciphertext: Prevents rogueu DBAS from reading amounts before the official opening ceremony
	@Column({ type: 'varchar', length: 512, name: 'encrypted_payload' })
	encryptedPayload: string;

	@Column({ type: 'boolean', default: false, name: 'is_decrypted' })
	isDecrypted: boolean;

	// Populated only after formal statutory opening ceremony
	@Column({
		type: 'numeric',
		precision: 18,
		scale: 2,
		name: 'decrypted_amount',
		nullable: true,
	})
	decryptedAmount?: string;

	@CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
	createdAt: Date;
}
