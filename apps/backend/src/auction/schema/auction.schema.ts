import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export enum AuctionStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  FINALIZING = 'FINALIZING',
  FINISHED = 'FINISHED',
}

@Schema({ timestamps: true })
export class Auction {
  _id: any;

  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  prizeName!: string;

  @Prop({ required: true })
  totalPrizes!: number;

  @Prop({ required: true })
  rounds!: number;

  @Prop({ required: true })
  winnersPerRound!: number;

  @Prop({ required: true })
  minBid!: number;

  @Prop({ required: true })
  roundDurationMs!: number;

  @Prop({ required: true })
  totalDurationMs!: number;

  @Prop({ required: true, default: Date.now })
  roundStartedAt!: Date;

  @Prop({ required: true, default: 1 })
  currentRound!: number;

  @Prop({ required: true, enum: AuctionStatus, default: AuctionStatus.DRAFT })
  status!: AuctionStatus;

  @Prop({ required: true, default: 10 })
  antiSnipingSeconds!: number;

  @Prop({ required: true })
  roundEndsAt!: Date;

  @Prop()
  finishedAt?: Date;
}

export type AuctionDocument = Auction & Document;

export const AuctionSchema = SchemaFactory.createForClass(Auction);
AuctionSchema.index({ status: 1 });
