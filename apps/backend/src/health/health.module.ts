import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { HealthController } from './health.controller';
import { MongoReplicaHealthIndicator } from './indicators/mongo-replica.health';
import { RedisHealthIndicator } from './indicators/redis.health';

@Module({
  imports: [TerminusModule],
  controllers: [HealthController],
  providers: [MongoReplicaHealthIndicator, RedisHealthIndicator],
})
export class HealthModule {}
