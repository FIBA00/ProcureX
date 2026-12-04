import {
	Column,
	CreateDateColumn,
	Entity,
	Index,
	PrimaryGeneratedColumn,
} from 'typeorm';

export enum OutboxStatus {
	Pending = 'PENDING',
	Published = 'PUBLISHED',
	Failed = 'FAILED',
}

@Entity({ name: 'outbox_events' })
export class OutboxEntity {
	@PrimaryGeneratedColumn('uuid')
	id: string;

	@Column({ type: 'varchar', length: 128, name: 'aggregate_type' })
	aggregateType: string;

	@Column({ type: 'uuid', name: 'aggregate_id' })
	aggregateId: string;

	@Column({ type: 'varchar', length: 128, name: 'event_type' })
	eventType: string;

	@Column({ type: 'jsonb' })
	payload: Record<string, any>;

	@Index()
	@Column({ type: 'enum', enum: OutboxStatus, default: OutboxStatus.Pending })
	status: OutboxStatus;

	@Column({ type: 'int', default: 0, name: 'retry_count' })
	retryCount: number;

	@CreateDateColumn({
		type: 'timestamptz',
		name: 'created_at',
	})
	createdAt: Date;
}
