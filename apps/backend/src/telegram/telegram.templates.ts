export const TelegramTemplates = {
  auctionStarted: (title: string) => `🎉 Старт аукциона: ${title}`,
  roundFinished: (round: number) => `Раунд ${round} завершён. Проверяй результаты!`,
  youWon: (title: string) => `Поздравляем! Ты выиграл в аукционе "${title}".`,
  outbid: (title: string) => `Тебя перебили в "${title}". Сделай ставку, чтобы вернуться в топ.`,
};
