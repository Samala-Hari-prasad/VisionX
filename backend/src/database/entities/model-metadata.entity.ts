import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'model_metadata' })
export class ModelMetadata {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'model_name', type: 'varchar', length: 120, unique: true })
  modelName: string;

  @Column({ type: 'varchar', length: 32, default: 'pytorch' })
  backend: string;

  @Column({ type: 'varchar', length: 64, default: '1.0.0' })
  version: string;

  @Column({ type: 'float', nullable: true })
  precision: number | null;

  @Column({ type: 'float', nullable: true })
  recall: number | null;

  @Column({ type: 'float', nullable: true })
  map50: number | null;

  @Column({ name: 'avg_latency_ms', type: 'float', nullable: true })
  avgLatencyMs: number | null;

  @Column({ type: 'float', nullable: true })
  fps: number | null;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
