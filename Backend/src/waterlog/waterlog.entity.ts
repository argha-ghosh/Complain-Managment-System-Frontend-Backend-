import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import type { Role } from '../activity/notification.entity';

/** How deep the water is, as people can judge it standing there */
export const DEPTHS = ['ankle', 'knee', 'waist'] as const;
export type Depth = (typeof DEPTHS)[number];

/** One flooded spot. It disappears from the live map when it expires or is cleared. */
@Entity('waterlog_report')
@Index(['expiresAt'])
export class WaterlogReportEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'double precision' })
  latitude!: number;

  @Column({ type: 'double precision' })
  longitude!: number;

  @Column({ type: 'varchar', length: 10 })
  depth!: Depth;

  /** Optional place name ("Mirpur 10 roundabout") */
  @Column({ type: 'varchar', length: 120, nullable: true })
  area?: string | null;

  @Column({ type: 'varchar', length: 20 })
  reporterRole!: Role;

  @Column({ type: 'int' })
  reporterId!: number;

  /** Pushed forward each time someone says it is still flooded */
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  /** Set when the water is reported gone */
  @Column({ type: 'timestamptz', nullable: true })
  clearedAt?: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}

/** One person's latest word on a spot: still flooded, or gone. */
@Entity('waterlog_vote')
@Unique(['reportId', 'role', 'userId'])
export class WaterlogVoteEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Index()
  @Column({ type: 'int' })
  reportId!: number;

  @Column({ type: 'varchar', length: 20 })
  role!: Role;

  @Column({ type: 'int' })
  userId!: number;

  @Column({ type: 'varchar', length: 5 })
  vote!: 'still' | 'gone';

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
