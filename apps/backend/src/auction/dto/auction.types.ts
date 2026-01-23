import { Type } from 'class-transformer';
import { IsEnum, IsOptional } from 'class-validator';
import { AuctionStatus } from '../schema/auction.schema';

export type AuctionListDto = {
  _id: string;
  title: string;
  prizeName?: string;
  totalPrizes?: number;
  rounds: number;
  currentRound: number;
  status: string;
  roundStartedAt?: Date;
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

export class StatusQueryDto {
  @IsOptional()
  @IsEnum(AuctionStatus)
  @Type(() => String)
  status?: AuctionStatus;
}
