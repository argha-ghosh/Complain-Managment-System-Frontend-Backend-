import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

/** Who did what, and when — shown to admins. */
@Entity('audit_log')
export class AuditLogEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Index()
  @Column({ type: 'varchar', length: 60 })
  action!: string;

  /** citizen | zone_officer | field_engineer | admin | system */
  @Column({ type: 'varchar', length: 20, nullable: true })
  actorRole?: string | null;

  @Column({ type: 'int', nullable: true })
  actorId?: number | null;

  @Column({ type: 'varchar', nullable: true })
  actorName?: string | null;

  /** e.g. "complaint #12", "officer jane@gmail.com" */
  @Column({ type: 'varchar', nullable: true })
  target?: string | null;

  @Column({ type: 'text', nullable: true })
  details?: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  ip?: string | null;

  @Index()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
