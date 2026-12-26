import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  OneToOne,
} from 'typeorm';
import { ComplaintEntity } from './complaint.entity';
import { OfficerProfileEntity } from './officer-profile.entity';

@Entity('zone_officer')
export class ZOfficerEntity {
  @PrimaryGeneratedColumn()
  id?: number;

  @Column()
  name?: string;

  @Column({ unique: true })
  email?: string;

  // Never returned in queries/relations unless explicitly selected (login)
  @Column({ nullable: true, select: false })
  password?: string;

  @Column()
  nid?: string;

  // File name of the uploaded NID scan, kept in ./private/nid (never served publicly)
  @Column({ nullable: true, select: false })
  nidImage?: string;

  @OneToMany(() => ComplaintEntity, (complaint) => complaint.zoneOfficer, {
    cascade: true,
  })
  complaints?: ComplaintEntity[];

  @OneToOne(() => OfficerProfileEntity, (profile) => profile.zoneOfficer)
  profile?: OfficerProfileEntity;
}
