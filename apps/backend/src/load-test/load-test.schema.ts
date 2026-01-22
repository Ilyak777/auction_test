import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { User } from '../users/user.schema';

export enum LoadTestStatus {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  FINISHED = 'FINISHED',
  FAILED = 'FAILED',
}

@Schema({ timestamps: true })
export class LoadTestJob {
  _id: any;

  @Prop({ type: Types.ObjectId, ref: User.name, required: true })
  createdBy!: Types.ObjectId;

  @Prop({ type: String, enum: LoadTestStatus, required: true })
  status!: LoadTestStatus;

  @Prop({
    type: Object,
    required: true,
  })
  params!: {
    baseUrl: string;
    usersCount: number;
    maxConcurrentUsers: number;
    bidsPerUser: number;
    participationRatio: number;
    duration: string;
  };

  @Prop({
    type: Object,
    default: {},
  })
  result?:
    | {
        startedAt?: Date;
        finishedAt?: Date;
        summary?: {
          p95?: number;
          p99?: number;
          errorRate?: number;
          iterations?: number;
        };
        error?: string;
      }
    | null;

  @Prop({ type: String, select: false })
  secretAdminToken?: string;
}

export type LoadTestJobDocument = LoadTestJob & Document;

export const LoadTestJobSchema = SchemaFactory.createForClass(LoadTestJob);
LoadTestJobSchema.index({ status: 1, createdAt: 1 });
