import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { DetectionService } from './detection.service';
import { CreateDetectionDto } from './dto/create-detection.dto';
import { QueryDetectionDto } from './dto/query-detection.dto';

@Controller('api/detections')
export class DetectionController {
  constructor(private readonly detectionService: DetectionService) {}

  @Get()
  findAll(@Query() query: QueryDetectionDto) {
    return this.detectionService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.detectionService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateDetectionDto) {
    return this.detectionService.create(dto);
  }
}
