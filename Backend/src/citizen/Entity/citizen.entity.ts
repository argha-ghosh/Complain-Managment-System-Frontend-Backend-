import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
} from 'typeorm';
import { CitizenComplaintEntity } from './citizen-complaint.entity';
import { FeedbackEntity } from './feedback.entity';

@Entity('citizen')
export class CitizenEntity {
  @PrimaryGeneratedColumn()
  id?: number;

  @Column()
  name?: string;

  @Column({ unique: true })
  email?: string;

  // Never returned in queries/relations unless explicitly selected (login)
  @Column({ nullable: true, select: false })
  password?: string;

  @Column({ nullable: true })
  phone?: string;

  @Column({ nullable: true })
  nid?: string;

  @CreateDateColumn()
  createdAt?: Date;

  @OneToMany(() => CitizenComplaintEntity, (complaint) => complaint.citizen, {
    cascade: true,
  })
  complaints?: CitizenComplaintEntity[];

  @OneToMany(() => FeedbackEntity, (feedback) => feedback.citizen, {
    cascade: true,
  })
  feedbacks?: FeedbackEntity[];
}
