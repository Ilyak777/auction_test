import { IsEnum, IsOptional } from 'class-validator';
import { AuctionStatus } from '../schema/auction.schema';

export class StatusQueryDto {
  @IsOptional()
  @IsEnum(AuctionStatus, { message: 'status must be ACTIVE|FINISHED|DRAFT' })
  status?: AuctionStatus;
}
