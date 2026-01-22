export type AuctionListDto = {
  _id: string;
  title: string;
  totalPrizes?: number;
  rounds: number;
  currentRound: number;
  status: string;
  roundEndsAt: Date;
  lastBid?: { userId: string; amount: number };
};

export type AuctionDetailDto = AuctionListDto & {
  antiSnipingSeconds?: number;
  minBid?: number;
  winnersPerRound?: number;
  roundDurationMs?: number;
  totalDurationMs?: number;
};

import { IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateAuctionDto {
  @ApiProperty({ example: 'Weekly Gifts' })
  @IsString()
  title!: string;

  @ApiProperty({ example: 1000, description: 'Total prizes count' })
  @IsNumber()
  @Min(1)
  totalPrizes!: number;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(1)
  rounds!: number;

  @ApiProperty({ example: 100 })
  @IsNumber()
  @Min(1)
  minBid!: number;

  @ApiProperty({
    enum: ['TOTAL_DURATION', 'ROUND_DURATION'],
    example: 'TOTAL_DURATION',
  })
  @IsIn(['TOTAL_DURATION', 'ROUND_DURATION'])
  timingMode!: 'TOTAL_DURATION' | 'ROUND_DURATION';

  @ApiProperty({ required: false, example: 3600000 })
  @IsOptional()
  @IsNumber()
  totalDurationMs?: number;

  @ApiProperty({ required: false, example: 300000 })
  @IsOptional()
  @IsNumber()
  roundDurationMs?: number;
}
