import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { DetectionSession } from './detection-session.entity';
import { DetectedObjectEntity } from './detected-object.entity';

@Entity({ name: 'detection_records' })
export class DetectionRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column({ name: 'detection_id', type: 'varchar', length: 128 })
  detectionId: string;

  @Column({ name: 'session_id', type: 'uuid', nullable: true })
  sessionId: string | null;

  @ManyToOne(() => DetectionSession, (session) => session.detections, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'session_id' })
  session: DetectionSession | null;

  @Index()
  @Column({ type: 'varchar', length: 255 })
  source: string;

  @Column({ name: 'image_width', type: 'int', default: 0 })
  imageWidth: number;

  @Column({ name: 'image_height', type: 'int', default: 0 })
  imageHeight: number;

  @Column({ name: 'total_objects', type: 'int', default: 0 })
  totalObjects: number;

  @Column({ name: 'object_counts', type: 'simple-json', nullable: true })
  objectCounts: Record<string, number>;

  @Column({ name: 'processing_time_ms', type: 'float', default: 0 })
  processingTimeMs: number;

  @Column({ type: 'float', default: 0 })
  fps: number;

  @Column({ name: 'model_name', type: 'varchar', length: 120, default: 'yolo11n.pt' })
  modelName: string;

  @Column({ type: 'varchar', length: 32, default: 'pytorch' })
  backend: string;

  @Column({ name: 'annotated_image_base64', type: 'text', nullable: true })
  annotatedImageBase64: string | null;

  @Index()
  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @OneToMany(() => DetectedObjectEntity, (obj) => obj.detectionRecord, {
    cascade: true,
  })
  detectedObjects: DetectedObjectEntity[];
}
