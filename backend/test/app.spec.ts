import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { KafkaConsumerService } from '../src/kafka/kafka.service';

describe('VisionX NestJS Backend (Integration)', () => {
  let app: INestApplication;
  let kafkaService: KafkaConsumerService;

  beforeAll(async () => {
    process.env.DB_TYPE = 'sqljs';
    process.env.KAFKA_ENABLED = 'false';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    kafkaService = moduleRef.get(KafkaConsumerService);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('GET /health returns ok with database connected and kafka disabled', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database.status).toBe('connected');
    expect(res.body.kafka.status).toBe('disabled');
  });

  it('POST /api/detections validates DTO and persists detection record', async () => {
    const payload = {
      detection_id: 'det-test-001',
      source: 'highway_cam.jpg',
      image_width: 1280,
      image_height: 720,
      total_objects: 2,
      object_counts: { car: 1, person: 1 },
      processing_time_ms: 24.5,
      fps: 40.8,
      model_name: 'yolo11n.pt',
      backend: 'pytorch',
      objects: [
        {
          class_id: 2,
          class_name: 'car',
          confidence: 0.91,
          bbox: { x1: 100, y1: 200, x2: 350, y2: 420 },
        },
        {
          class_id: 0,
          class_name: 'person',
          confidence: 0.87,
          bbox: { x1: 400, y1: 180, x2: 460, y2: 380 },
        },
      ],
    };

    const createRes = await request(app.getHttpServer())
      .post('/api/detections')
      .send(payload)
      .expect(201);

    expect(createRes.body.detectionId).toBe('det-test-001');
    expect(createRes.body.totalObjects).toBe(2);

    const listRes = await request(app.getHttpServer())
      .get('/api/detections?page=1&limit=10')
      .expect(200);

    expect(listRes.body.total).toBe(1);
    expect(listRes.body.items[0].source).toBe('highway_cam.jpg');

    const detailRes = await request(app.getHttpServer())
      .get('/api/detections/det-test-001')
      .expect(200);
    expect(detailRes.body.detectedObjects).toHaveLength(2);
  });

  it('POST /api/detections rejects invalid DTO payloads', async () => {
    await request(app.getHttpServer())
      .post('/api/detections')
      .send({ source: 'missing_id.jpg' })
      .expect(400);
  });

  it('KafkaConsumerService processes valid event into DB', async () => {
    await kafkaService.handleEvent({
      event_id: 'evt-001',
      detection_id: 'det-kafka-002',
      timestamp: new Date().toISOString(),
      source: 'kafka_stream.jpg',
      object_class: 'dog',
      confidence: 0.88,
      bounding_box: { x1: 10, y1: 10, x2: 100, y2: 100 },
      processing_time: 18.2,
      fps: 54.9,
      total_objects: 1,
      object_counts: { dog: 1 },
      objects: [
        {
          class_id: 16,
          class_name: 'dog',
          confidence: 0.88,
          bbox: { x1: 10, y1: 10, x2: 100, y2: 100 },
        },
      ],
    });

    const analyticsRes = await request(app.getHttpServer())
      .get('/api/analytics/overview')
      .expect(200);
    expect(analyticsRes.body.totalDetections).toBe(2);
    expect(analyticsRes.body.totalObjectsIdentified).toBe(3);

    const categoriesRes = await request(app.getHttpServer())
      .get('/api/analytics/categories')
      .expect(200);
    expect(categoriesRes.body.length).toBeGreaterThanOrEqual(3);
  });
});
