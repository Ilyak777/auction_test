import { RedisClientType } from 'redis';
import {
  REDIS_LAST_TTL_SECONDS,
  REDIS_TOP_TTL_SECONDS,
} from '../config';

export function topKey(auctionId: string, round: number) {
  return `auction:${auctionId}:round:${round}:bids`;
}

export function lastKey(auctionId: string, round: number) {
  return `auction:${auctionId}:round:${round}:last`;
}

export async function updateTopBidsCache(
  redis: RedisClientType,
  auctionId: string,
  round: number,
  userId: string,
  amount: number,
) {
  if (!redis.isOpen) return { topBids: [], userTotal: amount };
  const key = topKey(auctionId, round);
  const sumKey = `${key}:sum`;
  const pipe = redis.multi();
  pipe.hIncrBy(sumKey, userId, amount);
  pipe.hGet(sumKey, userId);
  const [, userTotalRaw] = (await pipe.exec()) as [any, string][];
  const userTotal = Number(userTotalRaw || amount);
  await redis.zAdd(key, { score: userTotal, value: userId });
  await redis.expire(key, REDIS_TOP_TTL_SECONDS);
  await redis.expire(sumKey, REDIS_TOP_TTL_SECONDS);
  const top = await redis.zRangeWithScores(key, -10, -1, { REV: true });
  return { topBids: top.map((t) => ({ userId: t.value, amount: t.score })), userTotal };
}

export async function setTopBidTotal(
  redis: RedisClientType,
  auctionId: string,
  round: number,
  userId: string,
  total: number,
) {
  if (!redis.isOpen) return;
  const key = topKey(auctionId, round);
  const sumKey = `${key}:sum`;
  await redis.hSet(sumKey, userId, total);
  await redis.zAdd(key, { score: total, value: userId });
  await redis.expire(key, REDIS_TOP_TTL_SECONDS);
  await redis.expire(sumKey, REDIS_TOP_TTL_SECONDS);
}

export async function getTopBidsCache(
  redis: RedisClientType,
  auctionId: string,
  round: number,
) {
  if (!redis.isOpen) return [];
  const key = topKey(auctionId, round);
  const top = await redis.zRangeWithScores(key, -10, -1, { REV: true });
  return top.map((t) => ({ userId: t.value, amount: t.score }));
}

export async function recordLastBidCache(
  redis: RedisClientType,
  auctionId: string,
  round: number,
  userId: string,
  amount: number,
) {
  if (!redis.isOpen) return [];
  const key = lastKey(auctionId, round);
  const payload = JSON.stringify({ userId, amount, ts: Date.now() });
  await redis.lPush(key, payload);
  await redis.lTrim(key, 0, 4);
  await redis.expire(key, REDIS_LAST_TTL_SECONDS);
  return getLastBidsCache(redis, auctionId, round);
}

export async function getLastBidsCache(
  redis: RedisClientType,
  auctionId: string,
  round: number,
) {
  if (!redis.isOpen) return [];
  const key = lastKey(auctionId, round);
  const items = await redis.lRange(key, 0, 4);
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

export async function cleanupRoundCaches(redis: RedisClientType, auctionId: string, round: number) {
  if (!redis.isOpen) return;
  const keys = [topKey(auctionId, round), `${topKey(auctionId, round)}:sum`, lastKey(auctionId, round)];
  await redis.del(keys);
}

export async function cleanupAuctionCaches(redis: RedisClientType, auctionId: string, rounds: number) {
  if (!redis.isOpen) return;
  const keys: string[] = [];
  for (let r = 1; r <= rounds; r += 1) {
    keys.push(topKey(auctionId, r), `${topKey(auctionId, r)}:sum`, lastKey(auctionId, r));
  }
  if (keys.length) {
    await redis.del(keys);
  }
}
