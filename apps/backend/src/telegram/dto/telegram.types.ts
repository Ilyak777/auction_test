export type TelegramPayload = {
  tgId: string;
  type: 'WIN' | 'ROUND_FINISHED' | 'OUTBID' | 'AUCTION_FINISHED' | 'BROADCAST';
  payload: any;
};
