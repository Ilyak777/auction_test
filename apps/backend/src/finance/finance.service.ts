import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, Types } from 'mongoose';
import { LedgerRepository } from '../ledger/ledger.repository';
import { WalletRepository } from '../wallet/wallet.repository';
import { UserDocument } from '../users/user.schema';
import { RedisClientType } from 'redis';
import { Inject } from '@nestjs/common';
import { REDIS_CLIENT } from '../database/redis.constants';
import { RedisPubSubService } from '../redis/redis-pubsub.service';

const INITIAL_BALANCE = 10_000;

@Injectable()
export class FinanceService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly walletRepo: WalletRepository,
    private readonly ledgerRepo: LedgerRepository,
    @Inject(REDIS_CLIENT) private readonly redis: RedisClientType,
    private readonly pubsub: RedisPubSubService,
  ) {}

  async initWalletIfNeeded(user: UserDocument, idempotencyKey: string) {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const wallet = await this.walletRepo.findByUserId(user._id);
        if (wallet) {
          return wallet;
        }
        await this.walletRepo.createInitial(user._id, INITIAL_BALANCE, session);
        await this.ledgerRepo.append(
          user._id,
          'INIT',
          INITIAL_BALANCE,
          idempotencyKey,
          undefined,
          session,
        );
        const created = await this.walletRepo.findByUserId(user._id);
        await this.updateWalletCache(user._id, created);
        return created;
      });
    } finally {
      await session.endSession();
    }
  }

  async deposit(userId: Types.ObjectId, amount: number, idempotencyKey: string) {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const wallet = await this.walletRepo.findByUserId(userId);
        if (!wallet) throw new BadRequestException('Wallet not found');

        await this.walletRepo.incBalanceAndReserve(userId, amount, 0, session);
        await this.ledgerRepo.append(userId, 'DEPOSIT', amount, idempotencyKey, undefined, session);

        const updated = await this.walletRepo.findByUserId(userId);
        await this.updateWalletCache(userId, updated);
        return updated;
      });
    } finally {
      await session.endSession();
    }
  }

  async reserve(userId: Types.ObjectId, amount: number, auctionId: string, idempotencyKey: string) {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const wallet = await this.walletRepo.findByUserId(userId);
        if (!wallet || wallet.balance < amount) {
          throw new BadRequestException('Insufficient balance');
        }

        const res = await this.walletRepo.incBalanceAndReserve(
          userId,
          -amount,
          amount,
          session,
        );
        if (res.matchedCount === 0) {
          throw new BadRequestException('Insufficient balance');
        }

        await this.ledgerRepo.append(userId, 'RESERVE', amount, idempotencyKey, auctionId, session);

        const updated = await this.walletRepo.findByUserId(userId);
        await this.updateWalletCache(userId, updated);
        await this.publishWalletUpdate(userId, updated);
        await this.publishAuctionUpdate(auctionId);
        return updated;
      });
    } finally {
      await session.endSession();
    }
  }

  async unreserve(
    userId: Types.ObjectId,
    amount: number,
    auctionId: string,
    idempotencyKey: string,
  ) {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const wallet = await this.walletRepo.findByUserId(userId);
        if (!wallet || wallet.reserved < amount) {
          throw new BadRequestException('Insufficient reserved funds');
        }

        const res = await this.walletRepo.incBalanceAndReserve(
          userId,
          amount,
          -amount,
          session,
        );
        if (res.matchedCount === 0) {
          throw new BadRequestException('Insufficient reserved funds');
        }

        await this.ledgerRepo.append(userId, 'UNRESERVE', amount, idempotencyKey, auctionId, session);

        const updated = await this.walletRepo.findByUserId(userId);
        await this.updateWalletCache(userId, updated);
        await this.publishWalletUpdate(userId, updated);
        await this.publishAuctionUpdate(auctionId);
        return updated;
      });
    } finally {
      await session.endSession();
    }
  }

  async debitReserved(
    userId: Types.ObjectId,
    amount: number,
    auctionId: string,
    idempotencyKey: string,
  ) {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const wallet = await this.walletRepo.findByUserId(userId);
        if (!wallet || wallet.reserved < amount) {
          throw new BadRequestException('Insufficient reserved funds');
        }

        const res = await this.walletRepo.incBalanceAndReserve(
          userId,
          0,
          -amount,
          session,
        );
        if (res.matchedCount === 0) {
          throw new BadRequestException('Insufficient reserved funds');
        }

        await this.ledgerRepo.append(
          userId,
          'DEBIT_RESERVED',
          amount,
          idempotencyKey,
          auctionId,
          session,
        );

        const updated = await this.walletRepo.findByUserId(userId);
        await this.updateWalletCache(userId, updated);
        await this.publishWalletUpdate(userId, updated);
        await this.publishAuctionUpdate(auctionId);
        return updated;
      });
    } finally {
      await session.endSession();
    }
  }

  async getWalletCached(userId: Types.ObjectId) {
    const cacheKey = this.walletKey(userId);
    if (!this.redis.isOpen) {
      return this.walletRepo.findByUserId(userId);
    }
    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (_) {}
    const wallet = await this.walletRepo.findByUserId(userId);
    if (wallet) {
      await this.updateWalletCache(userId, wallet);
    }
    return wallet;
  }

  async ensureWallet(userId: Types.ObjectId, idempotencyKey = 'ws-snapshot') {
    const existing = await this.walletRepo.findByUserId(userId);
    if (existing) return existing;
    const userDoc = { _id: userId } as any;
    return this.initWalletIfNeeded(userDoc, idempotencyKey);
  }

  async setBalance(userId: Types.ObjectId, amount: number) {
    if (!Number.isFinite(amount) || amount < 0) {
      throw new BadRequestException('Amount must be >= 0');
    }
    const wallet = await this.walletRepo.findByUserId(userId);
    if (!wallet) throw new BadRequestException('Wallet not found');
    await this.walletRepo.setBalance(userId, amount, undefined as any);
    await this.ledgerRepo.append(
      userId,
      'DEPOSIT',
      amount - wallet.balance,
      'manual-set',
      undefined,
      undefined,
    );
    const updated = await this.walletRepo.findByUserId(userId);
    await this.updateWalletCache(userId, updated);
    await this.publishWalletUpdate(userId, updated);
    return updated;
  }

  private async updateWalletCache(userId: Types.ObjectId, wallet: any) {
    if (!wallet) return;
    if (!this.redis.isOpen) return;
    const cacheKey = this.walletKey(userId);
    try {
      await this.redis.set(cacheKey, JSON.stringify({ balance: wallet.balance, reserved: wallet.reserved }), {
        EX: 60,
      });
    } catch (_) {}
  }

  private async publishWalletUpdate(userId: Types.ObjectId, wallet: any) {
    if (!wallet) return;
    await this.pubsub.publish(`wallet:update:${userId.toString()}`, wallet);
  }

  private async publishAuctionUpdate(auctionId: string) {
    await this.pubsub.publish(`auction:update:${auctionId}`, { auctionId });
  }

  private walletKey(userId: Types.ObjectId) {
    return `wallet:${userId.toString()}`;
  }

  async broadcastWallet(userId: Types.ObjectId) {
    const wallet = await this.walletRepo.findByUserId(userId);
    if (!wallet) return;
    await this.updateWalletCache(userId, wallet);
    await this.publishWalletUpdate(userId, wallet);
  }

  async unreserveByAuction(auctionId: string, userIds: Types.ObjectId[]) {
    if (!userIds.length) return;
    const aggregates = await this.ledgerRepo.aggregateReserveByAuction(auctionId);
    const map = new Map<string, number>();
    for (const row of aggregates) {
      map.set(row.userId.toString(), row.amount);
    }
    for (const userId of userIds) {
      const amount = map.get(userId.toString());
      if (!amount || amount <= 0) continue;
      const session = await this.connection.startSession();
      try {
        await session.withTransaction(async () => {
          await this.walletRepo.incBalanceAndReserve(userId, amount, -amount, session);
          await this.ledgerRepo.append(
            userId,
            'UNRESERVE',
            amount,
            `auction:${auctionId}:finalize:${userId.toString()}`,
            auctionId,
            session,
          );
          const updated = await this.walletRepo.findByUserId(userId);
          await this.updateWalletCache(userId, updated);
          await this.publishWalletUpdate(userId, updated);
        });
      } finally {
        await session.endSession();
      }
    }
  }
}
