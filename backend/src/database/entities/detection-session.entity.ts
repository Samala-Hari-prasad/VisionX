import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { DetectionRecord } from './detection-record.entity';

@Entity({ name: 'detection_sessions' })
export class DetectionSession {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  source: string;

  @Column({ name: 'model_name', type: 'varchar', length: 120, default: 'yolo11n.pt' })
  modelName: string;

  @Column({ type: 'varchar', length: 32, default: 'pytorch' })
  backend: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @OneToMany(() => DetectionRecord, (record) => record.session)
  detections: DetectionRecord[];
}
