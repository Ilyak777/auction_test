import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { LoadTestJob, LoadTestJobSchema } from './load-test.schema';
import { LoadTestRepository } from './load-test.repository';
import { LoadTestService } from './load-test.service';
import { RedisPubSubModule } from '../redis/redis-pubsub.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: LoadTestJob.name, schema: LoadTestJobSchema }]),
    RedisPubSubModule,
  ],
  providers: [LoadTestRepository, LoadTestService],
  exports: [LoadTestService, LoadTestRepository],
})
export class LoadTestModule {}
