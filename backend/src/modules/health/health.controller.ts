import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import axios from 'axios';
import { DataSource } from 'typeorm';
import { KafkaConsumerService } from '../../kafka/kafka.service';

@Controller('health')
export class HealthController {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly kafkaService: KafkaConsumerService,
    private readonly configService: ConfigService,
  ) {}

  @Get()
  async check() {
    let dbStatus = 'disconnected';
    try {
      await this.dataSource.query('SELECT 1');
      dbStatus = 'connected';
    } catch {
      dbStatus = 'error';
    }

    const inferenceUrl = this.configService.get<string>(
      'INFERENCE_API_URL',
      'http://localhost:8000',
    );
    let inferenceStatus = 'unreachable';
    let inferenceDetails: Record<string, unknown> | null = null;
    try {
      const resp = await axios.get(`${inferenceUrl}/health`, { timeout: 2000 });
      inferenceStatus = resp.data?.status === 'ok' ? 'connected' : 'degraded';
      inferenceDetails = resp.data;
    } catch {
      inferenceStatus = 'unreachable';
    }

    return {
      status: dbStatus === 'connected' ? 'ok' : 'degraded',
      service: 'visionx-backend',
      timestamp: new Date().toISOString(),
      database: {
        status: dbStatus,
        type: this.dataSource.options.type,
      },
      kafka: {
        status: this.kafkaService.status,
        error: this.kafkaService.lastError,
        messagesConsumed: this.kafkaService.messagesConsumed,
        messagesFailed: this.kafkaService.messagesFailed,
      },
      inferenceApi: {
        status: inferenceStatus,
        url: inferenceUrl,
        details: inferenceDetails,
      },
    };
  }
}
