import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BannedGuard } from '../auth/guards/banned.guard';
import { UsersService } from './users.service';
import { FinanceService } from '../finance/finance.service';
import { Request } from 'express';
import { Types } from 'mongoose';
import { AuctionRepository } from '../auction/repository/auction.repository';
import { UserParticipationRepository } from '../auction/repository/user-participation.repository';
import { AuctionBidRepository } from '../auction/repository/auction-bid.repository';
import { Req } from '@nestjs/common';
import { PaginationDto } from '../common/dto/pagination.dto';

@Controller()
@UseGuards(JwtAuthGuard, BannedGuard)
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly finance: FinanceService,
    private readonly auctions: AuctionRepository,
    private readonly participation: UserParticipationRepository,
    private readonly bids: AuctionBidRepository,
  ) {}

  @Get('me/profile')
  async profile(@Req() req: Request) {
    const user = req.user as any;
    const userId = new Types.ObjectId(user.sub || user.id);
    const u = await this.users.findById(userId.toString());
    const wallet = await this.finance.getWalletCached(userId);
    const recent = await this.participation.findRecentByUser(userId, 20);
    const wins = await this.participation.findWinsByUser(userId, 20);
    const inventoryRaw = await this.users.getInventory(userId, 50);
    const inventory = inventoryRaw.map((i: any) => ({
      auctionId: i.auctionId?.toString(),
      roundIndex: i.roundIndex,
      giftName: i.giftName,
      rank: i.rank,
    }));
    return {
      user: {
        id: u?._id.toString(),
        username: u?.username,
        tgId: u?.tgId,
        role: u?.role,
      },
      wallet: wallet ? { balance: wallet.balance, reserved: wallet.reserved } : null,
      stats: {
        participatedAuctionsCount: recent.length,
        wonRoundsCount: wins.reduce((acc, w) => acc + (w.wonRounds?.length || 0), 0),
      },
      recentParticipation: await this.enrichParticipation(recent, false, true),
      recentWins: await this.enrichParticipation(wins, true, true),
      inventory,
    };
  }

  @Get('me/participation')
  async participationList(
    @Req() req: Request,
    @Query() query: PaginationDto,
  ) {
    const p = Math.max(1, Number(query.page) || 1);
    const l = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const user = req.user as any;
    const userId = new Types.ObjectId(user.sub || user.id);
    const rows = await this.participation.paginateParticipation(userId, (p - 1) * l, l);
    return this.enrichParticipation(rows);
  }

  @Get('me/wins')
  async winsList(
    @Req() req: Request,
    @Query() query: PaginationDto,
  ) {
    const p = Math.max(1, Number(query.page) || 1);
    const l = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const user = req.user as any;
    const userId = new Types.ObjectId(user.sub || user.id);
    const rows = await this.participation.paginateWins(userId, (p - 1) * l, l);
    return this.enrichParticipation(rows, true);
  }

  private async enrichParticipation(rows: any[], includeRoundDetail = false, includeBids = false) {
    const auctionIds = Array.from(new Set(rows.map((r) => r.auctionId?.toString()).filter(Boolean)));
    const auctions = await this.auctions.findManyByIds(auctionIds);
    const map = new Map(auctions.map((a) => [a._id.toString(), a]));
    const lastBidsMap = new Map<string, any[]>();
    if (includeBids) {
      for (const id of auctionIds) {
        const lb = await this.bids.lastBidsByAuction(new Types.ObjectId(id), 10);
        lastBidsMap.set(
          id,
          lb.map((b) => ({
            userId: b.userId.toString(),
            amount: b.amount,
            at: (b as any).createdAt,
          })),
        );
      }
    }
    return rows.map((r) => {
      const a = map.get(r.auctionId?.toString() || '');
      return {
        auctionId: r.auctionId?.toString(),
        title: a?.title,
        status: a?.status,
        lastBidAt: r.lastBidAt,
        totalBid: r.totalBid,
        wonCount: r.wonCount,
        roundsParticipated: r.roundsParticipated,
        wonRounds: includeRoundDetail ? r.wonRounds : undefined,
        lastBids: includeBids ? lastBidsMap.get(r.auctionId?.toString() || '') || [] : undefined,
      };
    });
  }
}
