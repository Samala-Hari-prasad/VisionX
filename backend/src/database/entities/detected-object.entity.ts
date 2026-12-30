import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { DetectionRecord } from './detection-record.entity';

@Entity({ name: 'detected_objects' })
export class DetectedObjectEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'detection_record_id', type: 'uuid' })
  detectionRecordId: string;

  @ManyToOne(() => DetectionRecord, (record) => record.detectedObjects, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'detection_record_id' })
  detectionRecord: DetectionRecord;

  @Column({ name: 'class_id', type: 'int' })
  classId: number;

  @Index()
  @Column({ name: 'class_name', type: 'varchar', length: 100 })
  className: string;

  @Column({ type: 'float' })
  confidence: number;

  @Column({ name: 'bbox_x1', type: 'float' })
  bboxX1: number;

  @Column({ name: 'bbox_y1', type: 'float' })
  bboxY1: number;

  @Column({ name: 'bbox_x2', type: 'float' })
  bboxX2: number;

  @Column({ name: 'bbox_y2', type: 'float' })
  bboxY2: number;

  @Column({ name: 'track_id', type: 'int', nullable: true })
  trackId: number | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
