import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { ZOfficerEntity } from './ZOfficer.entity';

@Entity('officer_profile')
export class OfficerProfileEntity {
  @PrimaryGeneratedColumn()
  profileId?: number;

  @Column({ nullable: true })
  zoneOfficerId?: number;

  @Column({ nullable: true })
  department?: string;

  @Column({ nullable: true })
  experienceYears?: number;

  @Column({ type: 'date', nullable: true })
  joinDate?: Date;

  @OneToOne(() => ZOfficerEntity, (officer) => officer.profile)
  @JoinColumn({ name: 'zoneOfficerId' })
  zoneOfficer?: ZOfficerEntity;
}
