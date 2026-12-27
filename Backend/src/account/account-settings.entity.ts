import {
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import type { Role } from '../activity/notification.entity';

/** Per-user security and preference state, for every role. */
@Entity('account_settings')
@Unique(['role', 'userId'])
export class AccountSettingsEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 20 })
  role!: Role;

  @Column({ type: 'int' })
  userId!: number;

  /** Google account id ("sub") once the user has signed in with Google */
  @Index()
  @Column({ type: 'varchar', length: 64, nullable: true })
  googleSub?: string | null;

  @Column({ default: true })
  emailNotifications!: boolean;

  /** Confirmed mobile number, as 8801XXXXXXXXX (citizens only) */
  @Index()
  @Column({ type: 'varchar', length: 13, nullable: true })
  phone?: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  phoneVerifiedAt?: Date | null;

  /** Status updates by text message (needs a confirmed phone) */
  @Column({ default: false })
  smsNotifications!: boolean;

  /** Tokens issued before this moment are rejected ("sign out everywhere") */
  @Column({ type: 'timestamptz', nullable: true })
  sessionsRevokedAt?: Date | null;

  @Column({ type: 'int', default: 0 })
  failedLogins!: number;

  @Column({ type: 'timestamptz', nullable: true })
  lockedUntil?: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastLoginAt?: Date | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  lastLoginIp?: string | null;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
