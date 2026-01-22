import { Injectable, ForbiddenException, BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';
import { LoadTestRepository } from './load-test.repository';
import { LoadTestJob, LoadTestStatus } from './load-test.schema';

@Injectable()
export class LoadTestService {
  constructor(private readonly repo: LoadTestRepository) {}

  async createJob(params: {
    createdBy: Types.ObjectId;
    baseUrl: string;
    usersCount: number;
    maxConcurrentUsers: number;
    bidsPerUser: number;
    participationRatio: number;
    duration: string;
    adminToken?: string;
  }) {
    const enabled = process.env.ENABLE_LOAD_TESTS === 'true';
    if (!enabled) {
      throw new ForbiddenException('Load tests disabled');
    }

    this.validateParams(params);

    const job = await this.repo.createJob({
      createdBy: params.createdBy,
      params: {
        baseUrl: params.baseUrl,
        usersCount: params.usersCount,
        maxConcurrentUsers: params.maxConcurrentUsers,
        bidsPerUser: params.bidsPerUser,
        participationRatio: params.participationRatio,
        duration: params.duration,
      },
      secretAdminToken: params.adminToken,
    });
    return job;
  }

  async getJob(id: string) {
    return this.repo.findById(id);
  }

  private validateParams(params: {
    baseUrl: string;
    usersCount: number;
    maxConcurrentUsers: number;
    bidsPerUser: number;
    participationRatio: number;
    duration: string;
  }) {
    if (!params.baseUrl) throw new BadRequestException('baseUrl required');
    const num = (v: number, name: string, min: number) => {
      if (!Number.isFinite(v) || v < min) throw new BadRequestException(`${name} invalid`);
    };
    num(params.usersCount, 'usersCount', 1);
    num(params.maxConcurrentUsers, 'maxConcurrentUsers', 1);
    num(params.bidsPerUser, 'bidsPerUser', 1);
    if (!Number.isFinite(params.participationRatio) || params.participationRatio <= 0) {
      throw new BadRequestException('participationRatio invalid');
    }
    if (!params.duration) throw new BadRequestException('duration required');
  }
}

export { LoadTestJob, LoadTestStatus };
