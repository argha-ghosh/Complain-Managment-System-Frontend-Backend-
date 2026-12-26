import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
} from 'typeorm';
import { EngineerAssignmentEntity } from './engineer-assignment.entity';

@Entity('field_engineer')
export class FieldEngineerEntity {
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
  specialization?: string;

  @CreateDateColumn()
  createdAt?: Date;

  @OneToMany(
    () => EngineerAssignmentEntity,
    (assignment) => assignment.engineer,
    {
      cascade: true,
    },
  )
  assignments?: EngineerAssignmentEntity[];
}
