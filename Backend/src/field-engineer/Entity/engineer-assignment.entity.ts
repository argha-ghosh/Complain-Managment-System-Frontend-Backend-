import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { FieldEngineerEntity } from './field-engineer.entity';
import { RepairPhotoEntity } from './repair-photo.entity';
import { EngineerCommentEntity } from './engineer-comment.entity';
import { CitizenComplaintEntity } from '../../citizen/Entity/citizen-complaint.entity';

@Entity('engineer_assignment')
export class EngineerAssignmentEntity {
  @PrimaryGeneratedColumn()
  assignmentId?: number;

  @Column()
  engineerId?: number;

  @Column({ nullable: true })
  complaintId?: number;

  @Column({ default: 'Assigned' })
  status?: string; // Assigned | In Progress | Resolved

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @ManyToOne(() => FieldEngineerEntity, (engineer) => engineer.assignments)
  @JoinColumn({ name: 'engineerId' })
  engineer?: FieldEngineerEntity;

  // FK relation to CitizenComplaintEntity for referential integrity and joins
  @ManyToOne(() => CitizenComplaintEntity, {
    onDelete: 'SET NULL',
    nullable: true,
    eager: false,
  })
  @JoinColumn({ name: 'complaintId' })
  complaint?: CitizenComplaintEntity;

  @OneToMany(() => RepairPhotoEntity, (photo) => photo.assignment, {
    cascade: true,
  })
  photos?: RepairPhotoEntity[];

  @OneToMany(() => EngineerCommentEntity, (comment) => comment.assignment, {
    cascade: true,
  })
  comments?: EngineerCommentEntity[];

  @CreateDateColumn()
  createdAt?: Date;

  @UpdateDateColumn()
  updatedAt?: Date;
}
