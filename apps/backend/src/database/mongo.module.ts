import { Global, Module, Logger } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

@Global()
@Module({
  imports: [
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const uri = config.get<string>('MONGO_URI');
        const dbName = config.get<string>('MONGO_DB');

        Logger.log(`Mongo connecting to ${uri}/${dbName}`, 'MongoModule');

        return {
          uri,
          dbName,

          serverSelectionTimeoutMS: 5000,
          connectTimeoutMS: 5000,
          socketTimeoutMS: 5000,

          bufferCommands: false,

          retryWrites: true,
          writeConcern: { w: 'majority' },
        };
      },
    }),
  ],
  exports: [MongooseModule],
})
export class MongoModule {}
