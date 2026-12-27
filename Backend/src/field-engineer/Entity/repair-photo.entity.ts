import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { EngineerAssignmentEntity } from './engineer-assignment.entity';

@Entity('repair_photo')
export class RepairPhotoEntity {
  @PrimaryGeneratedColumn()
  photoId?: number;

  @Column()
  assignmentId?: number;

  @Column()
  imageUrl?: string;

  @Column({ type: 'text', nullable: true })
  caption?: string;

  // before | progress | after — an "after" photo is the proof of repair
  @Column({ type: 'varchar', length: 10, default: 'progress' })
  kind?: string;

  @Column({ type: 'varchar', length: 16, nullable: true })
  imageHash?: string | null;

  // Where the photo was taken: from the photo itself or the engineer's phone
  @Column({ type: 'double precision', nullable: true })
  latitude?: number | null;

  @Column({ type: 'double precision', nullable: true })
  longitude?: number | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  locationSource?: string | null; // photo | device

  // Metres from the complaint's pin (null when either has no location)
  @Column({ type: 'integer', nullable: true })
  distanceMeters?: number | null;

  @ManyToOne(() => EngineerAssignmentEntity, (assignment) => assignment.photos)
  @JoinColumn({ name: 'assignmentId' })
  assignment?: EngineerAssignmentEntity;

  @CreateDateColumn()
  uploadedAt?: Date;
}
