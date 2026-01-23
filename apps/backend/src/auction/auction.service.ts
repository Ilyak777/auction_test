import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { FinanceService } from '../finance/finance.service';
import { AuctionRepository } from './repository/auction.repository';
import { AuctionBidRepository } from './repository/auction-bid.repository';
import { AuctionStatus } from './schema/auction.schema';
import { RedisPubSubService } from '../redis/redis-pubsub.service';
import { randomUUID } from 'crypto';
import { AuctionScheduler } from './auction.scheduler';
import { AuctionDetailDto, AuctionListDto } from './dto/auction.dto';
import { Inject } from '@nestjs/common';
import { REDIS_CLIENT } from '../database/redis.constants';
import { RedisClientType } from 'redis';
import { UsersService } from '../users/users.service';
import { AuctionRoundRepository } from './repository/auction-round.repository';
import { TelegramProducer } from '../telegram/telegram.producer';
import { AuctionRoundResultRepository } from './repository/auction-round-result.repository';
import { UserParticipationRepository } from './repository/user-participation.repository';
import { PUBSUB_AUCTION_UPDATE_PREFIX } from './constants';
import { TelegramService } from '../telegram/telegram.service';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, ClientSession } from 'mongoose';
import { UserInventoryRepository } from '../users/user-inventory.repository';

@Injectable()
export class AuctionService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly finance: FinanceService,
    private readonly auctions: AuctionRepository,
    private readonly bids: AuctionBidRepository,
    private readonly pubsub: RedisPubSubService,
    private readonly scheduler: AuctionScheduler,
    @Inject(REDIS_CLIENT) private readonly redis: RedisClientType,
    private readonly rounds: AuctionRoundRepository,
    private readonly users: UsersService,
    private readonly telegram: TelegramProducer,
    private readonly roundResults: AuctionRoundResultRepository,
    private readonly participation: UserParticipationRepository,
    private readonly telegramService: TelegramService,
    private readonly inventory: UserInventoryRepository,
  ) {}

  async placeBid(params: {
    auctionId: string;
    userId: string;
    amount: number;
    idempotencyKey?: string;
  }) {
    const auction = await this.auctions.findById(params.auctionId);
    if (!auction) throw new NotFoundException('Auction not found');
    if (auction.status !== AuctionStatus.ACTIVE)
      throw new BadRequestException('Auction not active');
    if (auction.currentRound > auction.rounds)
      throw new BadRequestException('All rounds finished');

    const amount = Number(params.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('Amount must be > 0');
    }

    const userId = new Types.ObjectId(params.userId);
    const auctionId = new Types.ObjectId(params.auctionId);
    const key = params.idempotencyKey || randomUUID();

    await this.finance.reserve(userId, amount, auctionId.toString(), key);
    try {
      const now = new Date();
      let roundEndsAt = auction.roundEndsAt;
      const antiWindow =
        auction.antiSnipingSeconds && auction.antiSnipingSeconds > 0
          ? auction.antiSnipingSeconds * 1000
          : 0;
      if (antiWindow > 0 && now.getTime() > roundEndsAt.getTime() - antiWindow) {
        roundEndsAt = new Date(roundEndsAt.getTime() + antiWindow);
        await this.auctions.setRoundEndsAt(auctionId, roundEndsAt);
        await this.scheduler.scheduleFinalize(
          auctionId.toString(),
          auction.currentRound,
          Math.max(0, roundEndsAt.getTime() - Date.now()),
        );
      }

      const [bid] = await this.bids.createBid(
        auctionId,
        auction.currentRound,
        userId,
        amount,
      );

      const { topBids, userTotal } = await this.updateTopBids(
        auctionId.toString(),
        auction.currentRound,
        userId,
        amount,
      );
      const dbTotals = await this.bids.totalsByRound(auctionId, auction.currentRound, 10);
      const effectiveTop =
        dbTotals && dbTotals.length
          ? dbTotals.map((t: any) => ({ userId: t._id.toString(), amount: t.total }))
          : topBids;
      const lastBids = await this.recordLastBid(
        auctionId.toString(),
        auction.currentRound,
        userId,
        amount,
        userTotal,
      );
      const effectiveLast =
        lastBids && lastBids.length > 0 ? lastBids : await this.bids.lastBidsByAuction(auctionId, 5);
      await this.participation.touchOnBid(
        userId,
        auctionId,
        auction.currentRound,
        amount,
        now,
      );

      await this.pubsub.publish(`${PUBSUB_AUCTION_UPDATE_PREFIX}${auctionId.toString()}`, {
        auctionId: auctionId.toString(),
        round: auction.currentRound,
        roundEndsAt,
        bid: {
          userId: userId.toString(),
          amount,
        },
        topBids: effectiveTop,
        lastBids: effectiveLast,
      });

        await this.scheduler.scheduleFinalize(
          auctionId.toString(),
          auction.currentRound,
          Math.max(0, roundEndsAt.getTime() - Date.now()),
        );

      return { bidId: bid._id, roundEndsAt };
    } catch (err) {
      await this.finance.unreserve(userId, amount, auctionId.toString(), key + ':rollback');
      throw err;
    }
  }

  async listAuctions(status?: string): Promise<AuctionListDto[]> {
    const normalized =
      status && ['ACTIVE', 'FINISHED', 'ALL', 'DRAFT'].includes(status) ? status : 'ACTIVE';
    const items = await this.auctions.listByStatus(normalized === 'ALL' ? undefined : normalized);
    return Promise.all(
      items.map(async (a) => {
        const lastBid = await this.bids.lastBid(a._id);
        const awarded = await this.roundResults.countWinners(a._id);
        const remainingPrizes = Math.max(0, (a as any).totalPrizes - awarded);
        return {
          _id: a._id.toString(),
          title: a.title,
          prizeName: (a as any).prizeName,
          remainingPrizes,
          rounds: a.rounds,
          currentRound: a.currentRound,
          status: a.status,
          roundStartedAt: (a as any).roundStartedAt,
          roundEndsAt: a.roundEndsAt,
          finishedAt: (a as any).finishedAt,
          lastBid: lastBid
            ? { userId: lastBid.userId.toString(), amount: lastBid.amount }
            : undefined,
        };
      }),
    );
  }

  async getAuction(id: string): Promise<any | null> {
    const auction = await this.auctions.findByIdLean(id);
    if (!auction) return null;
    if (
      auction.status === AuctionStatus.ACTIVE &&
      auction.roundEndsAt &&
      new Date(auction.roundEndsAt).getTime() <= Date.now()
    ) {
      setImmediate(() =>
        this.finalizeRoundJob(new Types.ObjectId(id), auction.currentRound).catch((e) =>
          // eslint-disable-next-line no-console
          console.error('finalize fallback error', e),
        ),
      );
    }
    const lastBid = await this.bids.lastBid(new Types.ObjectId(id));
    const awarded = await this.roundResults.countWinners(new Types.ObjectId(id));
    const remainingPrizes = Math.max(0, (auction as any).totalPrizes - awarded);
    const detail: any = {
      _id: auction._id.toString(),
      title: auction.title,
      prizeName: (auction as any).prizeName,
      remainingPrizes,
      rounds: auction.rounds,
      currentRound: auction.currentRound,
      status: auction.status,
      roundStartedAt: (auction as any).roundStartedAt,
      roundEndsAt: auction.roundEndsAt,
      finishedAt: (auction as any).finishedAt,
      antiSnipingSeconds: auction.antiSnipingSeconds,
      lastBid: lastBid ? { userId: lastBid.userId.toString(), amount: lastBid.amount } : undefined,
    };
    if (auction.status === AuctionStatus.FINISHED) {
      const participants = await this.participation.countParticipants(new Types.ObjectId(id));
      const winners = await this.participation.countWinners(new Types.ObjectId(id));
      detail.resultsSummary = {
        totalParticipants: participants,
        totalWinners: winners,
        rounds: auction.rounds,
      };
    }
    return detail;
  }

  async getSnapshot() {
    const list = await this.auctions.findForSnapshot();
    const results = [];
    for (const a of list) {
      const topBids = await this.getTopBids(a._id.toString(), a.currentRound);
      const lastBids = await this.getLastBids(a._id.toString(), a.currentRound);
      const awarded = await this.roundResults.countWinners(a._id);
      const remainingPrizes = Math.max(0, (a as any).totalPrizes - awarded);
      results.push({
        _id: a._id.toString(),
        title: a.title,
        totalPrizes: (a as any).totalPrizes,
        prizeName: (a as any).prizeName,
        remainingPrizes,
        rounds: a.rounds,
        currentRound: a.currentRound,
        status: a.status,
        roundStartedAt: (a as any).roundStartedAt,
        roundEndsAt: a.roundEndsAt,
        antiSnipingSeconds: a.antiSnipingSeconds,
        minBid: (a as any).minBid,
        winnersPerRound: (a as any).winnersPerRound,
        roundDurationMs: (a as any).roundDurationMs,
        totalDurationMs: (a as any).totalDurationMs,
        topBids,
        lastBids,
      });
    }
    return results;
  }

  async getResults(auctionId: string) {
    return this.roundResults.findByAuction(new Types.ObjectId(auctionId));
  }

  async createAuction(input: {
    title: string;
    prizeName: string;
    totalPrizes: number;
    rounds: number;
    minBid: number;
    timingMode: 'TOTAL_DURATION' | 'ROUND_DURATION';
    totalDurationMs?: number;
    roundDurationMs?: number;
  }) {
    const payload = this.validateCreatePayload(input);
    const doc = await this.auctions.createAuction(payload);
    await this.scheduler.scheduleFinalize(doc._id.toString(), 1, doc.roundDurationMs);
    await this.telegram.broadcastAuctionStart(doc._id.toString());
    return {
      _id: doc._id.toString(),
      title: doc.title,
      rounds: doc.rounds,
      currentRound: doc.currentRound,
      status: doc.status,
      roundEndsAt: doc.roundEndsAt,
    };
  }

  private validateCreatePayload(input: {
    title: string;
    prizeName: string;
    totalPrizes: number;
    rounds: number;
    minBid: number;
    timingMode: 'TOTAL_DURATION' | 'ROUND_DURATION';
    totalDurationMs?: number;
    roundDurationMs?: number;
  }) {
    const title = input.title?.trim();
    if (!title) throw new BadRequestException('title required');
    const prizeName = input.prizeName?.trim();
    if (!prizeName) throw new BadRequestException('prizeName required');
    if (!Number.isFinite(input.rounds) || input.rounds < 1)
      throw new BadRequestException('rounds must be >=1');
    if (!Number.isFinite(input.totalPrizes) || input.totalPrizes <= 0)
      throw new BadRequestException('totalPrizes must be > 0');
    if (input.totalPrizes % input.rounds !== 0)
      throw new BadRequestException('totalPrizes must be divisible by rounds');
    if (!Number.isFinite(input.minBid) || input.minBid <= 0)
      throw new BadRequestException('minBid must be > 0');

    let roundDurationMs = input.roundDurationMs;
    let totalDurationMs = input.totalDurationMs;
    if (input.timingMode === 'TOTAL_DURATION') {
      if (!totalDurationMs || totalDurationMs <= 0)
        throw new BadRequestException('totalDurationMs must be > 0');
      roundDurationMs = totalDurationMs / input.rounds;
      if (roundDurationMs < 60 * 1000)
        throw new BadRequestException('roundDurationMs must be >= 1 minute');
    } else if (input.timingMode === 'ROUND_DURATION') {
      if (!roundDurationMs || roundDurationMs <= 0)
        throw new BadRequestException('roundDurationMs must be > 0');
      if (roundDurationMs < 60 * 1000)
        throw new BadRequestException('roundDurationMs must be >= 1 minute');
      totalDurationMs = roundDurationMs * input.rounds;
    } else {
      throw new BadRequestException('timingMode invalid');
    }

    const winnersPerRound = input.totalPrizes / input.rounds;
    const roundStartedAt = new Date();
    const roundEndsAt = new Date(roundStartedAt.getTime() + (roundDurationMs as number));

    return {
      title,
      prizeName,
      totalPrizes: input.totalPrizes,
      winnersPerRound,
      rounds: input.rounds,
      currentRound: 1,
      status: AuctionStatus.ACTIVE,
      antiSnipingSeconds: 10,
      minBid: input.minBid,
      roundDurationMs: roundDurationMs as number,
      totalDurationMs: totalDurationMs as number,
      roundStartedAt,
      roundEndsAt,
    };
  }

  async finishRound(auctionId: Types.ObjectId) {
    return this.finalizeRoundJob(auctionId, undefined as any);
  }

  async finishEarly(auctionId: Types.ObjectId) {
    const auction = await this.auctions.findById(auctionId);
    if (!auction || auction.status === AuctionStatus.FINISHED) return { status: 'already_finished' };
    await this.auctions.forceFinish(auctionId);
    await this.finalizeAuction(auctionId, true);
    await this.pubsub.publish(`${PUBSUB_AUCTION_UPDATE_PREFIX}${auctionId.toString()}`, {
      type: 'AUCTION_FINISHED',
      auctionId: auctionId.toString(),
    });
    return { status: 'finished' };
  }

  async finalizeRoundJob(auctionId: Types.ObjectId, roundIndex: number) {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const auction = await this.auctions.findById(auctionId);
        if (!auction) return null;
        const round = roundIndex || auction.currentRound;
        const now = new Date();
        if (auction.currentRound !== round) return null;
        if (![AuctionStatus.ACTIVE, AuctionStatus.FINALIZING].includes(auction.status as any)) return null;
        const endsAt = new Date(auction.roundEndsAt);
        if (now.getTime() + 200 < endsAt.getTime()) {
          const delay = Math.max(0, endsAt.getTime() - Date.now());
          await this.scheduler.scheduleFinalize(auctionId.toString(), round, delay);
          return null;
        }

        const awardedBefore = await this.roundResults.countWinners(auctionId, session);
        const prizesLeftBefore = (auction as any).totalPrizes - awardedBefore;
        if (prizesLeftBefore <= 0) {
          await this.auctions.updateAfterFinalize(auctionId, round, {
            status: AuctionStatus.FINISHED,
            finishedAt: new Date(),
          } as any);
          await this.finalizeAuction(auctionId);
          return null;
        }

        const locked =
          auction.status === AuctionStatus.FINALIZING
            ? true
            : await this.auctions.casStatus(auctionId, round, AuctionStatus.ACTIVE, AuctionStatus.FINALIZING);
        if (!locked) return null;

        const totals = await this.bids.totalsByRound(auctionId, round, undefined);
        const sorted = totals.sort((a: any, b: any) => {
          if (b.total !== a.total) return b.total - a.total;
          if (a.lastBidAt && b.lastBidAt)
            return new Date(a.lastBidAt).getTime() - new Date(b.lastBidAt).getTime();
          return (a._id as Types.ObjectId).toString().localeCompare((b._id as Types.ObjectId).toString());
        });
        const winnersQuota = Math.min(auction.winnersPerRound, prizesLeftBefore);
        const winners = sorted
          .slice(0, winnersQuota)
          .map((t: any) => t._id as Types.ObjectId);

        await this.rounds.upsertRound({
          auctionId,
          roundIndex: round,
          participants: totals.map((t: any) => t._id),
          winners,
          dynamicMinBid: auction.minBid,
          endsAt: auction.roundEndsAt,
        });

        const winnersDetailed = [];
        let rank = 1;
        for (const w of winners) {
          const user = await this.users.findById(w.toString());
          const total = totals.find((t: any) => t._id.toString() === w.toString())?.total ?? 0;
          const giftIndex = awardedBefore + rank;
          winnersDetailed.push({
            userId: w,
            tgId: user?.tgId,
            username: user?.username,
            totalBid: total,
            rank,
            giftName: `${(auction as any).prizeName || 'prize'}#${giftIndex}`,
          });
          rank += 1;
        }
        await this.roundResults.upsertResult({
          auctionId,
          roundIndex: round,
          endsAt: auction.roundEndsAt,
          winners: winnersDetailed,
          participantsCount: totals.length,
          totalBids: totals.reduce((acc: number, t: any) => acc + (t.total ?? 0), 0),
          session,
        });

        for (const win of winnersDetailed) {
          const winnerTotal =
            totals.find((t: any) => t._id.toString() === win.userId.toString())?.total ?? 0;
          const key = `auction:${auctionId.toString()}:round:${round}:winner:${win.userId.toString()}`;
          await this.finance.debitReserved(win.userId as Types.ObjectId, winnerTotal, auctionId.toString(), key);
          await this.participation.addWin(win.userId as Types.ObjectId, auctionId, round);
          await this.inventory.addItem({
            userId: win.userId as Types.ObjectId,
            auctionId,
            roundIndex: round,
            giftName: win.giftName,
            rank: win.rank,
          });
          if (win.tgId) {
            await this.telegram.notifyUser(win.tgId, 'WIN', { title: auction.title, round });
          }
        }
        const participantTgIds: string[] = [];
        for (const t of totals) {
          const u = await this.users.findById(t._id.toString());
          if (u?.tgId) participantTgIds.push(u.tgId);
        }
        const winnerTgIds = winnersDetailed.map((w: any) => w.tgId).filter(Boolean) as string[];
        const loserTgIds = participantTgIds.filter((tg) => !winnerTgIds.includes(tg));
        for (const tg of loserTgIds) {
          await this.telegram.notifyUser(tg, 'ROUND_FINISHED', {
            title: auction.title,
            round,
            winnerTgIds,
          });
        }

        const prizesLeftAfter = prizesLeftBefore - winners.length;
        const nextRound = round + 1;
        const finished = prizesLeftAfter <= 0;
        let nextEnds: Date | null = null;

        if (finished) {
          await this.auctions.updateAfterFinalize(auctionId, round, {
            status: AuctionStatus.FINISHED,
            finishedAt: new Date(),
          } as any);
          await this.finalizeAuction(auctionId);
        } else {
          const startedAt = new Date();
          nextEnds = new Date(startedAt.getTime() + auction.roundDurationMs);
          await this.auctions.updateAfterFinalize(auctionId, round, {
            currentRound: nextRound,
            roundEndsAt: nextEnds,
            roundStartedAt: startedAt,
            status: AuctionStatus.ACTIVE,
            rounds: Math.max(auction.rounds, nextRound),
          } as any);
          await this.scheduler.scheduleFinalize(
            auctionId.toString(),
            nextRound,
            Math.max(0, nextEnds.getTime() - Date.now()),
          );
        }

        await this.pubsub.publish(`${PUBSUB_AUCTION_UPDATE_PREFIX}${auctionId.toString()}`, {
          type: 'ROUND_FINISHED',
          auctionId: auctionId.toString(),
          round,
          winners: winners.map((w) => w.toString()),
          winnerTgIds,
          nextRound: finished ? null : nextRound,
          roundEndsAt: finished ? null : nextEnds,
        });

        if (!finished && nextEnds) {
          await this.pubsub.publish(`${PUBSUB_AUCTION_UPDATE_PREFIX}${auctionId.toString()}`, {
            type: 'ROUND_STARTED',
            auctionId: auctionId.toString(),
            round: nextRound,
            roundEndsAt: nextEnds,
          });
        }

        if (finished) {
          await this.pubsub.publish(`${PUBSUB_AUCTION_UPDATE_PREFIX}${auctionId.toString()}`, {
            type: 'AUCTION_FINISHED',
            auctionId: auctionId.toString(),
          });
          const participants = await this.participation.findByAuction(auctionId);
          for (const p of participants) {
            const u = await this.users.findById(p.userId.toString());
            if (u?.tgId) {
              await this.telegram.notifyUser(u.tgId, 'AUCTION_FINISHED', {
                title: auction.title,
              });
            }
          }
        }

        return { round, winners: winners.map((w) => w.toString()) };
      });
    } finally {
      await session.endSession();
    }
  }

  private roundKey(auctionId: string, round: number) {
    return `auction:${auctionId}:round:${round}:bids`;
  }

  private async updateTopBids(
    auctionId: string,
    round: number,
    userId: Types.ObjectId,
    amount: number,
  ) {
    if (!this.redis.isOpen) return { topBids: [], userTotal: amount };
    const key = this.roundKey(auctionId, round);
    const sumKey = `${key}:sum`;
    const userKey = userId.toString();
    const pipe = this.redis.multi();
    pipe.hIncrBy(sumKey, userKey, amount);
    pipe.hGet(sumKey, userKey);
    const [, userTotalRaw] = (await pipe.exec()) as [any, string][];
    const userTotal = Number(userTotalRaw || amount);
    await this.redis.zAdd(key, { score: userTotal, value: userKey });
    const top = await this.redis.zRangeWithScores(key, -10, -1, { REV: true });
    return { topBids: top.map((t) => ({ userId: t.value, amount: t.score })), userTotal };
  }

  private async getTopBids(auctionId: string, round: number) {
    if (!this.redis.isOpen) return [];
    const key = this.roundKey(auctionId, round);
    const top = await this.redis.zRangeWithScores(key, -10, -1, { REV: true });
    return top.map((t) => ({ userId: t.value, amount: t.score }));
  }

  private lastKey(auctionId: string, round: number) {
    return `auction:${auctionId}:round:${round}:last`;
  }

  private async recordLastBid(
    auctionId: string,
    round: number,
    userId: Types.ObjectId,
    amount: number,
    userTotal: number,
  ) {
    if (!this.redis.isOpen) return [];
    const key = this.lastKey(auctionId, round);
 const payload = JSON.stringify({ userId: userId.toString(), amount: userTotal, ts: Date.now() });
    await this.redis.lPush(key, payload);
    await this.redis.lTrim(key, 0, 4);
    return this.getLastBids(auctionId, round);
  }

  private async getLastBids(auctionId: string, round: number) {
    if (!this.redis.isOpen) return [];
    const key = this.lastKey(auctionId, round);
    const items = await this.redis.lRange(key, 0, 4);
    return items
      .map((raw) => {
        try {
          return JSON.parse(raw);
        } catch (_) {
          return null;
        }
      })
      .filter(Boolean);
  }

  private async finalizeAuction(auctionId: Types.ObjectId, includeCurrentRound = false) {
    const winners = await this.rounds.allWinners(auctionId);
    const participants = await this.bids.distinctParticipants(auctionId);
    const winnerSet = new Set(winners.map((w) => w.toString()));
    const losers = participants.filter((p) => !winnerSet.has(p.toString()));
    if (includeCurrentRound) {
      const auction = await this.auctions.findById(auctionId);
      if (auction) {
        const roundTotals = await this.bids.totalsByRound(auctionId, auction.currentRound, undefined);
        for (const row of roundTotals) {
          winnerSet.add(row._id.toString()); // чтобы не разрезервить победителей текущего раунда если они будут
        }
        const losersCurrent = roundTotals
          .map((t: any) => t._id as Types.ObjectId)
          .filter((id: Types.ObjectId) => !winnerSet.has(id.toString()));
        for (const userId of losersCurrent) {
          const amount = roundTotals.find((t: any) => t._id.toString() === userId.toString())?.total || 0;
          if (amount > 0) {
            await this.finance.unreserve(userId, amount, auctionId.toString(), `cancel:${auction.currentRound}`);
          }
        }
      }
    }
    if (losers.length) {
      await this.finance.unreserveByAuction(auctionId.toString(), losers);
    }
    // ensure missing round results are present without overriding existing data
    const auction = await this.auctions.findById(auctionId);
    if (auction) {
      for (let r = 1; r <= auction.rounds; r += 1) {
        await this.roundResults.ensurePlaceholder({
          auctionId,
          roundIndex: r,
          endsAt: auction.roundEndsAt,
        });
      }
    }
  }
}
