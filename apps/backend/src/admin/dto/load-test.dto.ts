import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class LoadTestPayload {
  @ApiProperty({ required: false, example: 'https://api.example.com' })
  @IsOptional()
  @IsString()
  baseUrl?: string;

  @ApiProperty({ required: false, example: 500 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  usersCount?: number;

  @ApiProperty({ required: false, example: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  maxConcurrentUsers?: number;

  @ApiProperty({ required: false, example: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  bidsPerUser?: number;

  @ApiProperty({ required: false, example: 0.7 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  participationRatio?: number;

  @ApiProperty({ required: false, example: '5m' })
  @IsOptional()
  @IsString()
  duration?: string;

  @ApiProperty({ required: false, example: false })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  dryRun?: boolean;
}

export class TestAuthPayload {
  @ApiProperty({ example: '1024361351' })
  @IsString()
  tgId!: string;

  @ApiProperty({ required: false, example: 'test_user' })
  @IsOptional()
  @IsString()
  username?: string;
}
