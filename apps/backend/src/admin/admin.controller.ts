import {
  Body,
  Controller,
  HttpException,
  HttpStatus,
  Post,
  Get,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/guards/roles.decorator';
import { BannedGuard } from '../auth/guards/banned.guard';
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
import { ApiBearerAuth, ApiBody, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';

class LoadTestPayload {
  @ApiProperty({ required: false, example: 'https://api.example.com' })
  @IsOptional()
  @IsString()
  baseUrl?: string;

  @ApiProperty({ required: false, example: 500 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  usersCount?: number;

  @ApiProperty({ required: false, example: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  maxConcurrentUsers?: number;

  @ApiProperty({ required: false, example: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  bidsPerUser?: number;

  @ApiProperty({ required: false, example: 0.7 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  participationRatio?: number;

  @ApiProperty({ required: false, example: '5m' })
  @IsOptional()
  @IsString()
  duration?: string;

  @ApiProperty({ required: false, example: false })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  dryRun?: boolean;
}

class TestAuthPayload {
  @ApiProperty({ example: '1024361351' })
  @IsString()
  tgId!: string;

  @ApiProperty({ required: false, example: 'test_user' })
  @IsOptional()
  @IsString()
  username?: string;
}

@ApiTags('admin')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(JwtAuthGuard, BannedGuard, RolesGuard)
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
  @ApiBody({ type: TestAuthPayload })
  @ApiResponse({ status: 200 })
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
  @ApiResponse({ status: 200 })
  async testAuctions() {
    const snapshot = await this.auctions.getSnapshot();
    const filtered = snapshot.filter((a: any) =>
      ['ACTIVE', 'UPCOMING'].includes((a.status || '').toUpperCase()),
    );
    return filtered.map((a) => ({
      _id: a._id,
      title: a.title,
      rounds: a.rounds,
      currentRound: a.currentRound,
      status: a.status,
      roundEndsAt: a.roundEndsAt,
      minBid: (a as any).minBid,
    }));
  }

  @Post('load-test/start')
  @ApiBody({ type: LoadTestPayload })
  @ApiResponse({ status: 200 })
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
  @ApiBody({ schema: { properties: { id: { type: 'string' } } } })
  @ApiResponse({ status: 200 })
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
