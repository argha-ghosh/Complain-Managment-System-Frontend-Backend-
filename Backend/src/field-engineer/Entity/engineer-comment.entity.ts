import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { EngineerAssignmentEntity } from './engineer-assignment.entity';
import { FieldEngineerEntity } from './field-engineer.entity';

@Entity('engineer_comment')
export class EngineerCommentEntity {
  @PrimaryGeneratedColumn()
  commentId?: number;

  @Column()
  assignmentId?: number;

  @Column({ type: 'text' })
  comment?: string;

  @Column({ nullable: true })
  engineerId?: number;

  @ManyToOne(
    () => EngineerAssignmentEntity,
    (assignment) => assignment.comments,
  )
  @JoinColumn({ name: 'assignmentId' })
  assignment?: EngineerAssignmentEntity;

  // FK relation to FieldEngineerEntity for referential integrity and joins
  @ManyToOne(() => FieldEngineerEntity, {
    onDelete: 'SET NULL',
    nullable: true,
    eager: false,
  })
  @JoinColumn({ name: 'engineerId' })
  engineer?: FieldEngineerEntity;

  @CreateDateColumn()
  createdAt?: Date;
}
