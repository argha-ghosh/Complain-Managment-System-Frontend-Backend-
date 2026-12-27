import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { CitizenComplaintEntity } from '../citizen/Entity/citizen-complaint.entity';
import type { Role } from './notification.entity';

/** A chat message on a complaint between the citizen, staff and the engineers on the job. */
@Entity('complaint_message')
@Index(['complaintId', 'createdAt'])
export class ComplaintMessageEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  complaintId!: number;

  @ManyToOne(() => CitizenComplaintEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'complaintId' })
  complaint?: CitizenComplaintEntity;

  @Column({ type: 'varchar', length: 20 })
  senderRole!: Role;

  @Column({ type: 'int' })
  senderId!: number;

  @Column({ type: 'varchar' })
  senderName!: string;

  @Column({ type: 'text' })
  body!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
