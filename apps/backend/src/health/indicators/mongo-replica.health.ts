import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { HealthCheckError, HealthIndicator, HealthIndicatorResult } from '@nestjs/terminus';
import { Connection } from 'mongoose';

@Injectable()
export class MongoReplicaHealthIndicator extends HealthIndicator {
  constructor(@InjectConnection() private readonly connection: Connection) {
    super();
  }

  async isHealthy(key = 'mongo'): Promise<HealthIndicatorResult> {
    const isConnected = this.connection.readyState === 1;
    const baseStatus = this.getStatus(key, isConnected);

    if (!isConnected) {
      throw new HealthCheckError('Mongo connection not ready', baseStatus);
    }

    try {
      const status = await this.connection.db.admin().command({ replSetGetStatus: 1 });
      const primary = status?.members?.find((member: any) => member.stateStr === 'PRIMARY');
      const isReplicaOk = status.ok === 1 && Boolean(primary);
      const details = this.getStatus(key, isReplicaOk, {
        set: status.set,
        primary: primary?.name,
        members: status.members?.map((member: any) => ({
          name: member.name,
          state: member.stateStr,
        })),
      });

      if (isReplicaOk) {
        return details;
      }

      throw new HealthCheckError('Mongo replica set check failed', details);
    } catch (error) {
      throw new HealthCheckError('Mongo replica set check failed', baseStatus);
    }
  }
}
