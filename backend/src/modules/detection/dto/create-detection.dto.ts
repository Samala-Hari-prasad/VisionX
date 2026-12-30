import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class BoundingBoxDto {
  @IsNumber()
  x1: number;

  @IsNumber()
  y1: number;

  @IsNumber()
  x2: number;

  @IsNumber()
  y2: number;
}

export class DetectedObjectDto {
  @IsInt()
  class_id: number;

  @IsString()
  class_name: string;

  @IsNumber()
  @Min(0)
  @Max(1)
  confidence: number;

  @ValidateNested()
  @Type(() => BoundingBoxDto)
  bbox: BoundingBoxDto;

  @IsOptional()
  @IsInt()
  track_id?: number | null;
}

export class CreateDetectionDto {
  @IsString()
  detection_id: string;

  @IsString()
  source: string;

  @IsOptional()
  @IsInt()
  image_width?: number;

  @IsOptional()
  @IsInt()
  image_height?: number;

  @IsOptional()
  @IsInt()
  total_objects?: number;

  @IsOptional()
  @IsObject()
  object_counts?: Record<string, number>;

  @IsNumber()
  @Min(0)
  processing_time_ms: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  fps?: number;

  @IsOptional()
  @IsString()
  model_name?: string;

  @IsOptional()
  @IsString()
  backend?: string;

  @IsOptional()
  @IsString()
  annotated_image_base64?: string | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DetectedObjectDto)
  objects?: DetectedObjectDto[];
}
