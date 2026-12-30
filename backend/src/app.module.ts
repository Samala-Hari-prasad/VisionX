import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DetectionSession } from './database/entities/detection-session.entity';
import { DetectionRecord } from './database/entities/detection-record.entity';
import { DetectedObjectEntity } from './database/entities/detected-object.entity';
import { ModelMetadata } from './database/entities/model-metadata.entity';
import { DetectionController } from './modules/detection/detection.controller';
import { DetectionService } from './modules/detection/detection.service';
import { AnalyticsController } from './modules/analytics/analytics.controller';
import { AnalyticsService } from './modules/analytics/analytics.service';
import { HealthController } from './modules/health/health.controller';
import { KafkaConsumerService } from './kafka/kafka.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const dbType = config.get<string>('DB_TYPE', 'postgres');
        const entities = [
          DetectionSession,
          DetectionRecord,
          DetectedObjectEntity,
          ModelMetadata,
        ];

        if (dbType === 'sqljs') {
          return {
            type: 'sqljs' as const,
            autoSave: false,
            entities,
            synchronize: true,
          };
        }

        return {
          type: 'postgres' as const,
          host: config.get<string>('DB_HOST', 'localhost'),
          port: Number(config.get<string>('DB_PORT', '5432')),
          username: config.get<string>('DB_USERNAME', 'visionx'),
          password: config.get<string>('DB_PASSWORD', 'visionx_dev_password'),
          database: config.get<string>('DB_NAME', 'visionx'),
          entities,
          synchronize: config.get<string>('DB_SYNCHRONIZE', 'true') === 'true',
        };
      },
    }),
    TypeOrmModule.forFeature([
      DetectionSession,
      DetectionRecord,
      DetectedObjectEntity,
      ModelMetadata,
    ]),
  ],
  controllers: [DetectionController, AnalyticsController, HealthController],
  providers: [DetectionService, AnalyticsService, KafkaConsumerService],
})
export class AppModule {}
