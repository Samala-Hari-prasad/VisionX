import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Consumer, Kafka } from 'kafkajs';
import { DetectionService } from '../modules/detection/detection.service';

export interface KafkaDetectionEvent {
  event_id: string;
  detection_id: string;
  timestamp: string;
  source: string;
  object_class: string;
  confidence: number;
  bounding_box: { x1: number; y1: number; x2: number; y2: number } | null;
  processing_time: number;
  fps?: number;
  model_name?: string;
  backend?: string;
  image_width?: number;
  image_height?: number;
  total_objects?: number;
  object_counts?: Record<string, number>;
  objects?: Array<{
    class_id: number;
    class_name: string;
    confidence: number;
    bbox: { x1: number; y1: number; x2: number; y2: number };
    track_id?: number | null;
  }>;
}

@Injectable()
export class KafkaConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaConsumerService.name);
  private consumer: Consumer | null = null;
  public status: 'connected' | 'disconnected' | 'disabled' | 'unavailable' = 'disconnected';
  public lastError: string | null = null;
  public messagesConsumed = 0;
  public messagesFailed = 0;

  constructor(
    private readonly configService: ConfigService,
    private readonly detectionService: DetectionService,
  ) {}

  async onModuleInit() {
    const enabled = this.configService.get<string>('KAFKA_ENABLED', 'true') !== 'false';
    if (!enabled) {
      this.status = 'disabled';
      return;
    }
    await this.connectAndConsume();
  }

  async connectAndConsume() {
    const brokersRaw = this.configService.get<string>('KAFKA_BROKERS', 'localhost:9092');
    const brokers = brokersRaw.split(',').map((b) => b.trim()).filter(Boolean);
    const clientId = this.configService.get<string>('KAFKA_CLIENT_ID', 'visionx-backend');
    const groupId = this.configService.get<string>(
      'KAFKA_CONSUMER_GROUP',
      'visionx-detection-consumers',
    );
    const topic = this.configService.get<string>(
      'KAFKA_TOPIC_DETECTIONS',
      'visionx-detection-events',
    );

    try {
      const kafka = new Kafka({
        clientId,
        brokers,
        retry: { retries: 2, initialRetryTime: 300 },
        connectionTimeout: 3000,
      });

      this.consumer = kafka.consumer({ groupId });
      await this.consumer.connect();
      await this.consumer.subscribe({ topic, fromBeginning: false });

      await this.consumer.run({
        eachMessage: async ({ message }) => {
          if (!message.value) return;
          try {
            const event = JSON.parse(message.value.toString('utf-8')) as KafkaDetectionEvent;
            await this.handleEvent(event);
            this.messagesConsumed += 1;
          } catch (err) {
            this.messagesFailed += 1;
            this.logger.error(`Failed to process Kafka message: ${(err as Error).message}`);
          }
        },
      });

      this.status = 'connected';
      this.lastError = null;
      this.logger.log(`Kafka consumer connected to ${brokers.join(',')} on topic ${topic}`);
    } catch (err) {
      this.status = 'unavailable';
      this.lastError = (err as Error).message;
      this.logger.warn(`Kafka unavailable (${brokers.join(',')}): ${this.lastError}`);
    }
  }

  async handleEvent(event: KafkaDetectionEvent) {
    if (!event.detection_id || !event.source) {
      throw new Error('Invalid KafkaDetectionEvent: missing detection_id or source');
    }

    await this.detectionService.create({
      detection_id: event.detection_id,
      source: event.source,
      image_width: event.image_width ?? 0,
      image_height: event.image_height ?? 0,
      total_objects: event.total_objects ?? (event.objects?.length || 0),
      object_counts: event.object_counts ?? {},
      processing_time_ms: event.processing_time ?? 0,
      fps: event.fps ?? 0,
      model_name: event.model_name ?? 'yolo11n.pt',
      backend: event.backend ?? 'pytorch',
      objects: event.objects ?? [],
    });
  }

  async onModuleDestroy() {
    if (this.consumer) {
      try {
        await this.consumer.disconnect();
      } catch {
        // ignore disconnect errors during shutdown
      }
    }
  }
}
