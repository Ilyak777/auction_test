import { useState } from 'react';
import { api } from '../api/client';

type Props = {
  onCreated(): void;
};

export function CreateAuctionForm({ onCreated }: Props) {
  const [title, setTitle] = useState('');
  const [prizeName, setPrizeName] = useState('Prize');
  const [totalPrizes, setTotalPrizes] = useState('1000');
  const [rounds, setRounds] = useState('10');
  const [minBid, setMinBid] = useState('10');
  const [roundDuration, setRoundDuration] = useState('20'); // minutes
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    try {
      const body = {
        title,
        prizeName,
        totalPrizes: Number(totalPrizes),
        rounds: Number(rounds),
        minBid: Number(minBid),
        roundDurationMs: Number(roundDuration) * 60 * 1000,
        timingMode: 'ROUND_DURATION',
      };
      await api.createAuction(body);
      setTitle('');
      setPrizeName('Prize');
      setTotalPrizes('1000');
      setRounds('10');
      setMinBid('10');
      setRoundDuration('20');
      onCreated();
    } catch (e: any) {
      alert(e?.message || 'Ошибка создания');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="form-grid">
      <div>
        <label>Название</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div>
        <label>Название приза</label>
        <input value={prizeName} onChange={(e) => setPrizeName(e.target.value)} />
      </div>
      <div>
        <label>Всего призов</label>
        <input value={totalPrizes} onChange={(e) => setTotalPrizes(e.target.value)} />
      </div>
      <div>
        <label>Раундов</label>
        <input value={rounds} onChange={(e) => setRounds(e.target.value)} />
      </div>
      <div>
        <label>Мин. ставка</label>
        <input value={minBid} onChange={(e) => setMinBid(e.target.value)} />
      </div>
      <div>
        <label>Длительность раунда (минуты)</label>
        <input value={roundDuration} onChange={(e) => setRoundDuration(e.target.value)} />
      </div>
      <button className="btn" onClick={submit} disabled={loading}>
        {loading ? 'Создаём...' : 'Создать'}
      </button>
    </div>
  );
}
