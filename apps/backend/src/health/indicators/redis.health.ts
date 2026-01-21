import { Inject, Injectable } from '@nestjs/common';
import { HealthCheckError, HealthIndicator, HealthIndicatorResult } from '@nestjs/terminus';
import { RedisClientType } from 'redis';
import { REDIS_CLIENT } from '../../database/redis.constants';

@Injectable()
export class RedisHealthIndicator extends HealthIndicator {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: RedisClientType) {
    super();
  }

  async isHealthy(key = 'redis'): Promise<HealthIndicatorResult> {
    try {
      const response = await this.redis.ping();
      const isHealthy = response === 'PONG';
      const result = this.getStatus(key, isHealthy);

      if (isHealthy) {
        return result;
      }

      throw new HealthCheckError('Redis ping failed', result);
    } catch (error) {
      const result = this.getStatus(key, false);
      throw new HealthCheckError('Redis ping failed', result);
    }
  }
}
