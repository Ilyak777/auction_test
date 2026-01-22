import { useEffect, useState } from 'react';
import { api, Profile, Wallet } from '../api/client';
import { Link } from 'react-router-dom';

type Props = { wallet: Wallet | null };

export function ProfilePage({ wallet }: Props) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .getProfile()
      .then((p) => setProfile(p))
      .catch((e: any) => setError(e?.message || 'Ошибка'))
      .finally(() => setLoading(false));
  }, []);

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
                <ul className="simple-list">
                  {profile.recentParticipation.map((p, idx) => (
                    <li key={idx}>
                      <Link to={`/auction/${p.auctionId}`}>{p.title || p.auctionId}</Link>
                      <div className="muted">
                        {p.status} • {p.totalBid} • {p.lastBidAt ? new Date(p.lastBidAt).toLocaleString() : ''}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="card">
              <div className="section-title">Последние выигрыши</div>
              {profile.recentWins.length === 0 && <div className="muted">Пусто</div>}
              {profile.recentWins.length > 0 && (
                <ul className="simple-list">
                  {profile.recentWins.map((p, idx) => (
                    <li key={idx}>
                      <Link to={`/auction/${p.auctionId}`}>{p.title || p.auctionId}</Link>
                      <div className="muted">
                        Победы: {p.wonRounds?.length || 0} • Ставки: {p.totalBid}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
