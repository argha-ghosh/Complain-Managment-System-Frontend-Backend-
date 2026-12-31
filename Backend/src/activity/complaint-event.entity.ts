import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Role } from './notification.entity';

export type EventType =
  | 'created'
  | 'status'
  | 'assigned'
  | 'priority'
  | 'note'
  | 'photo'
  | 'feedback'
  | 'escalated'
  | 'ai'
  | 'duplicate'
  | 'reopened';

// Timeline entry for a citizen complaint
@Entity('complaint_event')
@Index(['complaintId'])
export class ComplaintEventEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  complaintId!: number;

  @Column()
  type!: EventType;

  @Column({ type: 'text' })
  message!: string;

  @Column({ type: 'varchar', nullable: true })
  actorRole?: Role;

  @Column({ nullable: true })
  actorName?: string;

  @CreateDateColumn()
  createdAt!: Date;
}
