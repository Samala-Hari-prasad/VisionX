import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DetectionRecord } from '../../database/entities/detection-record.entity';
import { DetectedObjectEntity } from '../../database/entities/detected-object.entity';
import { CreateDetectionDto } from './dto/create-detection.dto';
import { QueryDetectionDto } from './dto/query-detection.dto';

export interface PaginatedDetections {
  items: DetectionRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable()
export class DetectionService {
  constructor(
    @InjectRepository(DetectionRecord)
    private readonly detectionRepo: Repository<DetectionRecord>,
    @InjectRepository(DetectedObjectEntity)
    private readonly objectRepo: Repository<DetectedObjectEntity>,
  ) {}

  async create(dto: CreateDetectionDto): Promise<DetectionRecord> {
    const existing = await this.detectionRepo.findOne({
      where: { detectionId: dto.detection_id },
      relations: ['detectedObjects'],
    });
    if (existing) {
      return existing;
    }

    const objects = (dto.objects || []).map((obj) =>
      this.objectRepo.create({
        classId: obj.class_id,
        className: obj.class_name,
        confidence: obj.confidence,
        bboxX1: obj.bbox.x1,
        bboxY1: obj.bbox.y1,
        bboxX2: obj.bbox.x2,
        bboxY2: obj.bbox.y2,
        trackId: obj.track_id ?? null,
      }),
    );

    const record = this.detectionRepo.create({
      detectionId: dto.detection_id,
      source: dto.source,
      imageWidth: dto.image_width ?? 0,
      imageHeight: dto.image_height ?? 0,
      totalObjects: dto.total_objects ?? objects.length,
      objectCounts: dto.object_counts ?? {},
      processingTimeMs: dto.processing_time_ms,
      fps: dto.fps ?? 0,
      modelName: dto.model_name ?? 'yolo11n.pt',
      backend: dto.backend ?? 'pytorch',
      annotatedImageBase64: dto.annotated_image_base64 ?? null,
      detectedObjects: objects,
    });

    return this.detectionRepo.save(record);
  }

  async findAll(query: QueryDetectionDto): Promise<PaginatedDetections> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.detectionRepo
      .createQueryBuilder('record')
      .leftJoinAndSelect('record.detectedObjects', 'obj')
      .orderBy('record.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.objectClass) {
      qb.andWhere('obj.className = :objectClass', {
        objectClass: query.objectClass,
      });
    }

    if (query.source) {
      qb.andWhere('record.source LIKE :source', {
        source: `%${query.source}%`,
      });
    }

    if (query.startDate) {
      qb.andWhere('record.createdAt >= :startDate', {
        startDate: new Date(query.startDate),
      });
    }

    if (query.endDate) {
      qb.andWhere('record.createdAt <= :endDate', {
        endDate: new Date(query.endDate),
      });
    }

    const [items, total] = await qb.getManyAndCount();
    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async findOne(id: string): Promise<DetectionRecord> {
    const record = await this.detectionRepo.findOne({
      where: [{ id }, { detectionId: id }],
      relations: ['detectedObjects'],
    });
    if (!record) {
      throw new NotFoundException(`Detection record '${id}' not found`);
    }
    return record;
  }
}
