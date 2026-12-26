import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { CitizenComplaintEntity } from './citizen-complaint.entity';

// "Me too" from another citizen affected by the same problem
@Entity('complaint_upvote')
@Unique(['complaintId', 'citizenId'])
export class ComplaintUpvoteEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  complaintId!: number;

  @Column()
  citizenId!: number;

  @ManyToOne(() => CitizenComplaintEntity, (c) => c.upvotes, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'complaintId' })
  complaint?: CitizenComplaintEntity;

  @CreateDateColumn()
  createdAt!: Date;
}
