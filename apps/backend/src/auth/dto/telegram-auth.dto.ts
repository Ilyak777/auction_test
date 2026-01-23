import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class TelegramAuthDto {
  @ApiProperty({
    description: 'Telegram initData string from WebApp',
    example:
      'query_id=AA...&user=%7B%22id%22%3A123%2C%22username%22%3A%22demo%22%7D&auth_date=1700000000&hash=...',
  })
  @IsString()
  initData!: string;
}
