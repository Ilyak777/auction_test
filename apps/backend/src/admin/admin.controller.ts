import {
  Body,
  Controller,
  HttpException,
  HttpStatus,
  Post,
  Get,
  Req,
  UseGuards,
  Param,
} from '@nestjs/common';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/guards/roles.decorator';
import { BannedGuard } from '../auth/guards/banned.guard';
import { AdminAuthGuard } from '../auth/guards/admin-auth.guard';
import { UsersService } from '../users/users.service';
import { FinanceService } from '../finance/finance.service';
import { Types } from 'mongoose';
import { AuthService } from '../auth/auth.service';
import { AuctionService } from '../auction/auction.service';
import { Request } from 'express';
import { LoadTestService } from '../load-test/load-test.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { ConfigService } from '@nestjs/config';
import { AUCTION_QUEUE } from '../auction/constants';
import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

class LoadTestPayload {
  @IsOptional()
  @IsString()
  baseUrl?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  usersCount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  maxConcurrentUsers?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  bidsPerUser?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  participationRatio?: number;

  @IsOptional()
  @IsString()
  duration?: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  dryRun?: boolean;
}

class TestAuthPayload {
  @IsString()
  tgId!: string;

  @IsOptional()
  @IsString()
  username?: string;
}

@Controller('admin')
@UseGuards(AdminAuthGuard, BannedGuard, RolesGuard)
@Roles('ADMIN', 'SUPERADMIN')
export class AdminController {
  constructor(
    private readonly users: UsersService,
    private readonly finance: FinanceService,
    private readonly auth: AuthService,
    private readonly auctions: AuctionService,
    private readonly loadTests: LoadTestService,
    @InjectQueue(AUCTION_QUEUE) private readonly auctionQueue: Queue,
    private readonly config: ConfigService,
  ) {}

  @Post('test/auth')
  @Roles()
  async testAuth(@Body() body: TestAuthPayload) {
    if (!body?.tgId) {
      throw new HttpException('tgId required', HttpStatus.BAD_REQUEST);
    }
    const user = await this.users.upsertByTelegram({
      tgId: body.tgId,
      username: body.username ?? body.tgId,
    });
    await this.finance.initWalletIfNeeded(user as any, `loadtest:${user._id.toString()}`);
    const token = await this.auth.signRawToken(user);
    return {
      accessToken: token,
      user: {
        id: user._id.toString(),
        tgId: user.tgId,
        username: user.username,
        role: user.role,
        status: user.status,
      },
    };
  }

  @Get('test/auctions')
  @Roles()
  async testAuctions() {
    const snapshot = await this.auctions.getSnapshot();
    const filtered = snapshot.filter((a: any) =>
      ['ACTIVE', 'UPCOMING'].includes((a.status || '').toUpperCase()),
    );
    return filtered.map((a) => ({
      _id: a._id,
      title: a.title,
      prizeName: (a as any).prizeName,
      rounds: a.rounds,
      currentRound: a.currentRound,
      status: a.status,
      roundEndsAt: a.roundEndsAt,
      roundStartedAt: (a as any).roundStartedAt,
      minBid: (a as any).minBid,
      antiSnipingSeconds: (a as any).antiSnipingSeconds,
    }));
  }

  @Post('auction/:id/finish')
  @Roles('ADMIN', 'SUPERADMIN')
  async finishAuction(@Param('id') id: string) {
    return this.auctions.finishEarly(new Types.ObjectId(id));
  }

  @Post('load-test/start')
  async startLoad(@Body() body: LoadTestPayload, @Req() req: Request) {
    const baseUrl =
      (body.baseUrl || process.env.BASE_URL || process.env.APP_URL || '').trim() ||
      'http://localhost:3000';
    const usersCount = Number(body.usersCount ?? process.env.USERS_COUNT ?? 500);
    const maxConcurrentUsers = Number(body.maxConcurrentUsers ?? process.env.MAX_CONCURRENT ?? 200);
    const bidsPerUser = Number(body.bidsPerUser ?? process.env.BIDS_PER_USER ?? 5);
    const participationRatio = Number(
      body.participationRatio ?? process.env.PARTICIPATION_RATIO ?? 0.7,
    );
    const duration = (body.duration || process.env.DURATION || '5m').toString();
    const dryRun = Boolean(body.dryRun);
    if (dryRun) {
      return {
        dryRun: true,
        params: { baseUrl, usersCount, maxConcurrentUsers, bidsPerUser, participationRatio, duration },
      };
    }

    const bearer = (req.headers.authorization || '').replace(/Bearer\s+/i, '');
    const job = await this.loadTests.createJob({
      createdBy: new Types.ObjectId((req as any).user?.sub ?? (req as any).user?.id),
      baseUrl,
      usersCount,
      maxConcurrentUsers,
      bidsPerUser,
      participationRatio,
      duration,
      adminToken: bearer,
    });
    return { jobId: job._id.toString(), status: job.status };
  }

  @Post('load-test/status')
  async loadStatus(@Body('id') id: string) {
    const job = await this.loadTests.getJob(id);
    if (!job) {
      throw new HttpException('Job not found', HttpStatus.NOT_FOUND);
    }
    return job;
  }

  @Get('debug/queue/auction-jobs')
  async debugAuctionJobs() {
    if (this.config.get<string>('ENABLE_DEBUG') !== 'true') {
      throw new HttpException('Debug disabled', HttpStatus.FORBIDDEN);
    }
    const delayed = await this.auctionQueue.getJobs(['delayed']);
    const waiting = await this.auctionQueue.getJobs(['waiting']);
    return {
      delayed: delayed.map((j) => ({
        id: j.id,
        name: j.name,
        data: j.data,
        timestamp: j.timestamp,
      })),
      waiting: waiting.map((j) => ({
        id: j.id,
        name: j.name,
        data: j.data,
        timestamp: j.timestamp,
      })),
    };
  }
}
