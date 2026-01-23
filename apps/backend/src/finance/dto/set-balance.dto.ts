import { IsNumber } from 'class-validator';

export class SetBalanceDto {
  @IsNumber()
  amount!: number;
}
