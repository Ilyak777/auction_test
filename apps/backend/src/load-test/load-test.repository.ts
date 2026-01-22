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

  async pickPending(): Promise<LoadTestJobDocument | null> {
    const res = await this.model
      .findOneAndUpdate(
        { status: LoadTestStatus.PENDING },
        { $set: { status: LoadTestStatus.RUNNING, 'result.startedAt': new Date() } },
        { sort: { createdAt: 1 }, returnDocument: 'after' },
      )
      .select('+secretAdminToken')
      .exec();
    return res;
  }

  async markFinished(
    id: Types.ObjectId,
    summary: LoadTestJob['result'] extends { summary?: infer S } ? S : any,
    finishedAt: Date,
  ) {
    await this.model
      .updateOne(
        { _id: id },
        {
          $set: {
            status: LoadTestStatus.FINISHED,
            'result.finishedAt': finishedAt,
            'result.summary': summary,
          },
        },
      )
      .exec();
  }

  async markFailed(id: Types.ObjectId, error: string) {
    await this.model
      .updateOne(
        { _id: id },
        {
          $set: {
            status: LoadTestStatus.FAILED,
            'result.error': error,
            'result.finishedAt': new Date(),
          },
        },
      )
      .exec();
  }
}
