import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

/** A flood warning that was sent for an area, so it isn't sent again every hour. */
@Entity('flood_alert')
export class FloodAlertEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'double precision' })
  latitude!: number;

  @Column({ type: 'double precision' })
  longitude!: number;

  @Column({ type: 'varchar', length: 120, nullable: true })
  area?: string | null;

  /** Forecast rain in the wettest 3 hours, and when they start */
  @Column({ type: 'double precision' })
  rainMm!: number;

  @Column({ type: 'timestamptz' })
  rainAt!: Date;

  @Index()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
