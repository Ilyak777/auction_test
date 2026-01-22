export const TelegramTemplates = {
  auctionStarted: (title: string) => `🎉 Старт аукциона: ${title}`,
  roundFinished: (title: string, round: number) =>
    `Раунд ${round} завершён в "${title}". Проверяй результаты!`,
  youWon: (title: string, round?: number) =>
    `Поздравляем! Ты выиграл в "${title}"${round ? ` (раунд ${round})` : ''}.`,
  outbid: (title: string, round?: number) =>
    `Тебя перебили${round ? ` в раунде ${round}` : ''} аукциона "${title}". Сделай ставку, чтобы вернуться в топ.`,
  auctionFinished: (title: string) => `Аукцион "${title}" завершён. Спасибо за участие!`,
};
