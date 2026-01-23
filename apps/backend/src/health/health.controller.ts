import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';
import { MongoReplicaHealthIndicator } from './indicators/mongo-replica.health';
import { RedisHealthIndicator } from './indicators/redis.health';

@Controller('healthz')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly mongoIndicator: MongoReplicaHealthIndicator,
    private readonly redisIndicator: RedisHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  check() {
    return this.health.check([
      () => this.mongoIndicator.isHealthy(),
      () => this.redisIndicator.isHealthy(),
    ]);
  }
}
