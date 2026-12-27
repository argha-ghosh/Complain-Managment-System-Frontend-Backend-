import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Role } from '../activity/notification.entity';

export type TokenPurpose = 'reset_password' | 'verify_email';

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

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
