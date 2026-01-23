import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { LoadTestJob, LoadTestJobDocument, LoadTestStatus } from './load-test.schema';

@Injectable()
export class LoadTestRepository {
  constructor(@InjectModel(LoadTestJob.name) private readonly model: Model<LoadTestJobDocument>) {}

  createJob(data: {
    createdBy: Types.ObjectId;
    params: LoadTestJob['params'];
    secretAdminToken?: string;
  }) {
    return this.model.create({
      createdBy: data.createdBy,
      status: LoadTestStatus.PENDING,
      params: data.params,
      secretAdminToken: data.secretAdminToken,
    });
  }

  findById(id: string) {
    return this.model.findById(id).lean().exec();
  }

  async hasActive(): Promise<{ running: boolean; jobId?: string }> {
    const doc = await this.model
      .findOne({ status: { $in: [LoadTestStatus.PENDING, LoadTestStatus.RUNNING] } })
      .select({ _id: 1, status: 1 })
      .lean()
      .exec();
    return doc ? { running: true, jobId: doc._id.toString() } : { running: false };
  }
}
