import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DetectionRecord } from '../../database/entities/detection-record.entity';
import { DetectedObjectEntity } from '../../database/entities/detected-object.entity';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(DetectionRecord)
    private readonly detectionRepo: Repository<DetectionRecord>,
    @InjectRepository(DetectedObjectEntity)
    private readonly objectRepo: Repository<DetectedObjectEntity>,
  ) {}

  async getOverview() {
    const totalDetections = await this.detectionRepo.count();
    const totalObjects = await this.objectRepo.count();

    const agg = await this.detectionRepo
      .createQueryBuilder('r')
      .select('AVG(r.processingTimeMs)', 'avgLatency')
      .addSelect('AVG(r.fps)', 'avgFps')
      .getRawOne();

    const recentDetections = await this.detectionRepo.find({
      order: { createdAt: 'DESC' },
      take: 10,
      relations: ['detectedObjects'],
    });

    return {
      totalDetections,
      totalObjectsIdentified: totalObjects,
      averageLatencyMs: agg?.avgLatency ? Number(Number(agg.avgLatency).toFixed(2)) : 0,
      averageFps: agg?.avgFps ? Number(Number(agg.avgFps).toFixed(2)) : 0,
      recentDetections,
    };
  }

  async getCategories() {
    const rows = await this.objectRepo
      .createQueryBuilder('o')
      .select('o.className', 'category')
      .addSelect('COUNT(*)', 'count')
      .addSelect('AVG(o.confidence)', 'avgConfidence')
      .groupBy('o.className')
      .orderBy('count', 'DESC')
      .getRawMany();

    return rows.map((row) => ({
      category: row.category,
      count: Number(row.count),
      avgConfidence: row.avgConfidence ? Number(Number(row.avgConfidence).toFixed(4)) : 0,
    }));
  }

  async getTimeline() {
    const records = await this.detectionRepo.find({
      order: { createdAt: 'ASC' },
      take: 100,
    });

    const buckets = new Map<string, { timestamp: string; detections: number; objects: number; avgLatencyMs: number; _latSum: number }>();

    for (const rec of records) {
      const dt = new Date(rec.createdAt);
      const label = `${dt.getUTCHours().toString().padStart(2, '0')}:${dt.getUTCMinutes().toString().padStart(2, '0')}`;
      const existing = buckets.get(label) ?? {
        timestamp: label,
        detections: 0,
        objects: 0,
        avgLatencyMs: 0,
        _latSum: 0,
      };
      existing.detections += 1;
      existing.objects += rec.totalObjects;
      existing._latSum += rec.processingTimeMs;
      existing.avgLatencyMs = Number((existing._latSum / existing.detections).toFixed(2));
      buckets.set(label, existing);
    }

    return Array.from(buckets.values()).map(({ _latSum, ...rest }) => rest);
  }
}
