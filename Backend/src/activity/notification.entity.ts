import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export type Role = 'citizen' | 'zone_officer' | 'field_engineer' | 'admin';

// One row per recipient, so each person has their own read/unread state
@Entity('notification')
@Index(['recipientRole', 'recipientId', 'read'])
export class NotificationEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  recipientRole!: Role;

  @Column()
  recipientId!: number;

  @Column()
  title!: string;

  @Column({ type: 'text' })
  message!: string;

  // Frontend path to open when the notification is clicked
  @Column({ nullable: true })
  link?: string;

  @Column({ default: false })
  read!: boolean;

  @CreateDateColumn()
  createdAt!: Date;
}
