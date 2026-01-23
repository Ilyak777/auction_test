import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString } from 'class-validator';

export class BidDto {
  @ApiProperty({ type: Number, example: 100 })
  @Type(() => Number)
  @IsNumber()
  amount!: number;

  @ApiProperty({ type: String, required: false, example: 'bid-uuid-1' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}
