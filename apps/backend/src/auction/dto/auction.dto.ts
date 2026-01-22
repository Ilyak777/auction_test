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

export class CreateAuctionDto {
  title!: string;
  totalPrizes!: number;
  rounds!: number;
  minBid!: number;
  timingMode!: 'TOTAL_DURATION' | 'ROUND_DURATION';
  totalDurationMs?: number;
  roundDurationMs?: number;
}
