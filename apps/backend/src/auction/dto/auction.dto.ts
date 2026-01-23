export type AuctionListDto = {
  _id: string;
  title: string;
  prizeName?: string;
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

export class CreateAuctionDto {
  @IsString()
  title!: string;

  @IsString()
  prizeName!: string;

  @IsNumber()
  @Min(1)
  totalPrizes!: number;

  @IsNumber()
  @Min(1)
  rounds!: number;

  @IsNumber()
  @Min(1)
  minBid!: number;

  @IsIn(['TOTAL_DURATION', 'ROUND_DURATION'])
  timingMode!: 'TOTAL_DURATION' | 'ROUND_DURATION';

  @IsOptional()
  @IsNumber()
  totalDurationMs?: number;

  @IsOptional()
  @IsNumber()
  roundDurationMs?: number;
}
