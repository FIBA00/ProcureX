import {
	Column,
	CreateDateColumn,
	Entity,
	PrimaryGeneratedColumn,
} from 'typeorm';

@Entity({ name: 'invoices' })
export class InvoiceEntity {
	@PrimaryGeneratedColumn('uuid')
	id: string;

	@Column({ type: 'uuid', name: 'tender_id' })
	tenderId: string;

	@Column({ type: 'numeric', precision: 18, scale: 4 })
	amount: string;

	@Column({ type: 'varchar', length: 50 })
	status: string; //PENDING, ESCROW_LOCKED, PAID, REFUNDED,

	@Column({ type: 'timestamptz', name: 'paid_at', nullable: true })
	paidAt?: Date;

	@CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
	createdAt: Date;
}
