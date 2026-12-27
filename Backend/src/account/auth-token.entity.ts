import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Role } from '../activity/notification.entity';

export type TokenPurpose =
  | 'reset_password'
  | 'verify_email'
  // 6-digit codes sent by SMS
  | 'verify_phone'
  | 'sms_login';

/** One-time links sent by email. Only a SHA-256 hash of the token is stored. */
@Entity('auth_token')
export class AuthTokenEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 20 })
  purpose!: TokenPurpose;

  @Column({ type: 'varchar', length: 20 })
  role!: Role;

  @Column({ type: 'int' })
  userId!: number;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64 })
  tokenHash!: string;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  usedAt?: Date | null;

  // ── SMS codes only
  /** sha256("<id>:<code>"); tokenHash holds a random value for these rows */
  @Column({ type: 'varchar', length: 64, nullable: true })
  codeHash?: string | null;

  /** The phone number the code was sent to */
  @Column({ type: 'varchar', length: 13, nullable: true })
  target?: string | null;

  /** Wrong guesses so far; the code dies after a few */
  @Column({ type: 'int', default: 0 })
  attempts!: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
