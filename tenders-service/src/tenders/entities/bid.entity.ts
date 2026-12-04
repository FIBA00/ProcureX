import {
	Column,
	CreateDateColumn,
	Entity,
	Index,
	JoinColumn,
	ManyToOne,
	PrimaryGeneratedColumn,
	Unique,
} from 'typeorm';
import type { Relation } from 'typeorm';

import { TenderEntity } from './tender.entity.js';

export enum BidStatus {
	Sealed = 'SEALED',
	TechQualified = 'TECH_QUALIFIED',
	TechDisqualified = 'TECH_DISQUALIFIED',
	FinancialQualified = 'FINANCIAL_QUALIFIED',
	FinancialDisqualified = 'FINANCIAL_DISQUALIFIED',
	Awarded = 'AWARDED',
}

@Entity({ name: 'bids' })
@Unique('uq_tender_supploer', ['tenderId', 'supplierId'])
export class BidEntity {
	@PrimaryGeneratedColumn('uuid')
	id: string;

	@ManyToOne(() => TenderEntity, (tender) => tender.bids, {
		nullable: false,
	})
	@JoinColumn({ name: 'tender_id' })
	tenderId: Relation<TenderEntity>;

	@Index('idx_bids_supplier')
	@Column({ type: 'uuid', name: 'supplier_id' })
	supplierId: string;

	@Column({ type: 'enum', enum: BidStatus, default: BidStatus.Sealed })
	status: BidStatus;

	// Technical score recorded by commite (e.g 82.50)
	@Column({
		type: 'numeric',
		precision: 5,
		scale: 2,
		nullable: true,
		name: 'technical_score',
	})
	technicalScore?: string;

	// Cryptograhpci receipt generated at submission
	@Column({ type: 'varchar', length: 64, name: 'submission_hash' })
	submissionHash: string;

	@CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
	sealedAt: Date;
}
