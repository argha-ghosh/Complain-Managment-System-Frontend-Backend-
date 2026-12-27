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
  zone!: string; // e.g. "Zone 3"

  @Column({ nullable: false })
  ward!: string; // e.g. "Ward 19"

  // Neighbourhood or landmark inside the ward, e.g. "Banani"
  @Column({ type: 'varchar', length: 120, nullable: true })
  area?: string | null;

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

  // ── Automation
  // Last time the overdue job raised the priority or alerted staff
  @Column({ type: 'timestamptz', nullable: true })
  escalatedAt?: Date | null;

  // When the "due tomorrow" reminder went out
  @Column({ type: 'timestamptz', nullable: true })
  dueReminderAt?: Date | null;

  // ── AI triage (suggestions only; staff decide)
  @Column({ type: 'varchar', length: 40, nullable: true })
  category?: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  aiPriority?: string | null;

  @Column({ type: 'text', nullable: true })
  aiSummary?: string | null;

  // ── Duplicate reports
  // Fingerprint of the problem photo (see common/photo-hash.ts)
  @Column({ type: 'varchar', length: 16, nullable: true })
  imageHash?: string | null;

  // Set when the report looks like an existing one; an officer confirms or clears it
  @Column({ type: 'integer', nullable: true })
  duplicateOfId?: number | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  duplicateReason?: string | null; // photo | nearby

  // Set when an officer merged this report into another one
  @Column({ type: 'integer', nullable: true })
  mergedIntoId?: number | null;

  // ── Repair proof and reopening
  // How the Resolved status was earned: verified | no_pin | officer_closed
  @Column({ type: 'varchar', length: 20, nullable: true })
  repairProof?: string | null;

  @Column({ type: 'integer', default: 0 })
  reopenCount?: number;

  @Column({ type: 'timestamptz', nullable: true })
  reopenedAt?: Date | null;

  @Column({ type: 'text', nullable: true })
  reopenReason?: string | null;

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
