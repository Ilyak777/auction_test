import { useEffect, useState } from 'react';
import { api, ParticipationItem, Profile, Wallet } from '../api/client';
import { Link } from 'react-router-dom';

type Props = { wallet: Wallet | null };

export function ProfilePage({ wallet }: Props) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .getProfile()
      .then((p) => setProfile(p))
      .catch((e: any) => setError(e?.message || 'Ошибка'))
      .finally(() => setLoading(false));
  }, []);

  const onSetBalance = async () => {
    if (!amount.trim()) return;
    const num = Number(amount);
    if (!Number.isFinite(num) || num < 0) {
      setError('Введите неотрицательное число');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const w = await api.setWallet(num);
      setProfile((p) => (p ? { ...p, wallet: w } : p));
      setAmount('');
    } catch (e: any) {
      setError(e?.message || 'Ошибка');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page">
      <div className="shell">
        <div className="header">
          <div>
            <div className="eyebrow">Профиль</div>
            <h1>{profile?.user?.username || profile?.user?.tgId || 'Вы'}</h1>
          </div>
          <div className="header-right">
            <div className="pill">Баланс: {profile?.wallet?.balance ?? wallet?.balance ?? '—'}</div>
            <div className="pill">Reserved: {profile?.wallet?.reserved ?? wallet?.reserved ?? '—'}</div>
            <Link className="btn ghost small" to="/">
              На главную
            </Link>
          </div>
        </div>
        {error && <div className="error">{error}</div>}
        {loading && <div className="muted">Загрузка...</div>}
        {profile && (
          <>
            <div className="card">
              <div className="section-title">Баланс</div>
              <div className="row-space">
                <input
                  className="input"
                  type="number"
                  min={0}
                  placeholder="Введите сумму"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
                <button className="btn" onClick={onSetBalance} disabled={saving}>
                  {saving ? 'Сохранение...' : 'Установить'}
                </button>
              </div>
            </div>
            <div className="card">
              <div className="section-title">Статистика</div>
              <div className="pill-row">
                <span className="pill">Участвовал: {profile.stats.participatedAuctionsCount}</span>
                <span className="pill">Победы (аукционы): {profile.stats.wonAuctionsCount}</span>
                <span className="pill">Победы (раунды): {profile.stats.wonRoundsCount}</span>
              </div>
            </div>
            <div className="card">
              <div className="section-title">Последние участия</div>
              {profile.recentParticipation.length === 0 && <div className="muted">Пусто</div>}
              {profile.recentParticipation.length > 0 && (
                <div className="grid-list">
                  {profile.recentParticipation.map((p, idx) => (
                    <ParticipationCard key={idx} item={p} />
                  ))}
                </div>
              )}
            </div>
            <div className="card">
              <div className="section-title">Последние выигрыши</div>
              {profile.recentWins.length === 0 && <div className="muted">Пусто</div>}
              {profile.recentWins.length > 0 && (
                <div className="grid-list">
                  {profile.recentWins.map((p, idx) => (
                    <ParticipationCard key={idx} item={p} highlightWins />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ParticipationCard({ item, highlightWins }: { item: ParticipationItem; highlightWins?: boolean }) {
  return (
    <div className="card subcard">
      <div className="row-space">
        <Link to={`/auction/${item.auctionId}`}>{item.title || item.auctionId}</Link>
        <span className="pill ghost">{item.status}</span>
      </div>
      <div className="muted">
        Последняя ставка: {item.lastBidAt ? new Date(item.lastBidAt).toLocaleString() : '—'} • Сумма: {item.totalBid ?? '—'}
      </div>
      {highlightWins && item.wonCount !== undefined && (
        <div className="muted">Выигрышных раундов: {item.wonCount}</div>
      )}
      {item.lastBids && item.lastBids.length > 0 && (
        <div className="muted">Последние ставки:</div>
      )}
      {item.lastBids && item.lastBids.length > 0 && (
        <ol className="top-list small">
          {item.lastBids.map((b, idx) => (
            <li key={idx}>
              <span className="pill ghost">{idx + 1}</span>
              <span className="top-amount">{b.amount}</span>
              <span className="muted">{b.at ? new Date(b.at).toLocaleTimeString() : ''}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
