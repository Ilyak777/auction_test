import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { Auction } from './auction.schema';
import { User } from '../../users/user.schema';

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class AuctionRoundResult {
  _id: any;

  @Prop({ type: Types.ObjectId, ref: Auction.name, required: true, index: true })
  auctionId!: Types.ObjectId;

  @Prop({ required: true })
  roundIndex!: number;

  @Prop({ required: true })
  endsAt!: Date;

  @Prop({
    type: [
      {
        userId: { type: Types.ObjectId, ref: User.name },
        tgId: { type: String },
        username: { type: String },
        totalBid: { type: Number },
        rank: { type: Number },
      },
    ],
    default: [],
  })
  winners!: {
    userId: Types.ObjectId;
    tgId?: string;
    username?: string;
    totalBid: number;
    rank: number;
  }[];

  @Prop({ required: true, default: 0 })
  participantsCount!: number;

  @Prop({ required: true, default: 0 })
  totalBids!: number;
}

export type AuctionRoundResultDocument = AuctionRoundResult & Document;

export const AuctionRoundResultSchema = SchemaFactory.createForClass(AuctionRoundResult);
AuctionRoundResultSchema.index({ auctionId: 1, roundIndex: 1 }, { unique: true });
AuctionRoundResultSchema.index({ auctionId: 1 });
