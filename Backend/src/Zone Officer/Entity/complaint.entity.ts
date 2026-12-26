import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ZOfficerEntity } from './ZOfficer.entity';

@Entity('complaint')
export class ComplaintEntity {
  @PrimaryGeneratedColumn()
  complaintId?: number;

  @Column({ nullable: true })
  zoneOfficerId?: number;

  @Column({ nullable: true })
  zoneName?: string;

  @Column({ nullable: true })
  areaName?: string;

  @Column({ nullable: true })
  description?: string;

  @Column({ default: 'Pending' })
  status?: string;

  @ManyToOne(() => ZOfficerEntity, (zoneOfficer) => zoneOfficer.complaints)
  @JoinColumn({ name: 'zoneOfficerId' })
  zoneOfficer?: ZOfficerEntity;
}
