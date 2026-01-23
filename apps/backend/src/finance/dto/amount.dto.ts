import { IsNumber, IsString } from "class-validator";

export class AmountDto {
  @IsNumber()
  amount!: number;

  @IsString()
  idempotencyKey?: string;
  
  @IsString()
  auctionId?: string;
}
