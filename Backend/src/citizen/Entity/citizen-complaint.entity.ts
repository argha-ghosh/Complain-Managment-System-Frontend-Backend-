import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToOne,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CitizenEntity } from './citizen.entity';
import { FeedbackEntity } from './feedback.entity';
import { ComplaintUpvoteEntity } from './complaint-upvote.entity';

@Entity('citizen_complaint')
export class CitizenComplaintEntity {
  @PrimaryGeneratedColumn()
  complaintId?: number;

  // ── Location Hierarchy
  @Column({ nullable: false })
  corporation!: string; // e.g. "Dhaka North City Corporation"

  @Column({ nullable: false })
  zone!: string; // e.g. "Zone-1"

  @Column({ nullable: false })
  ward!: string; // e.g. "Ward-10"

  // ── Complaint Details
  @Column({ nullable: false })
  title!: string;

  @Column({ type: 'text', nullable: false })
  description!: string;

  @Column({ nullable: true })
  imageUrl?: string; // uploaded image filename/path

  @Column({ default: 'Pending' })
  status?: string; // Pending | In Progress | Resolved | Rejected

  // ── Map pin (optional)
  @Column({ type: 'double precision', nullable: true })
  latitude?: number | null;

  @Column({ type: 'double precision', nullable: true })
  longitude?: number | null;

  // ── Triage, set by officers/admins
  @Column({ default: 'Medium' })
  priority?: string; // Low | Medium | High | Urgent

  @Column({ type: 'date', nullable: true })
  dueDate?: string | null;

  // Set when the status becomes Resolved; used for "time to fix"
  @Column({ type: 'timestamptz', nullable: true })
  resolvedAt?: Date | null;

  @OneToMany(() => ComplaintUpvoteEntity, (u) => u.complaint)
  upvotes?: ComplaintUpvoteEntity[];

  // Filled by queries that count upvotes
  upvoteCount?: number;

  // ── Citizen FK
  @Column({ nullable: true })
  citizenId?: number;

  @ManyToOne(() => CitizenEntity, (citizen) => citizen.complaints, {
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'citizenId' })
  citizen?: CitizenEntity;

  // ── Feedback (One-to-One)
  @OneToOne(() => FeedbackEntity, (feedback) => feedback.complaint, {
    cascade: true,
    nullable: true,
  })
  feedback?: FeedbackEntity;

  @CreateDateColumn()
  createdAt?: Date;

  @UpdateDateColumn()
  updatedAt?: Date;
}
