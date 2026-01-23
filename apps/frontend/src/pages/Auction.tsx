import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, AuctionDetail, AuctionRoundResult, getUser, Wallet } from '../api/client';
import { WalletBar } from '../components/WalletBar';
import { getSocket } from '../ws/socket';

type Props = { wallet: Wallet | null; onWalletUpdate?: (w: Wallet) => void };

export function AuctionPage({ wallet, onWalletUpdate }: Props) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [auction, setAuction] = useState<AuctionDetail | null>(null);
  const [topBids, setTopBids] = useState<{ userId: string; amount: number }[]>([]);
  const [lastBids, setLastBids] = useState<{ userId: string; amount: number; ts?: number }[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingResults, setLoadingResults] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [amount, setAmount] = useState('100');
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const [results, setResults] = useState<AuctionRoundResult[]>([]);
  const user = getUser();

  useEffect(() => {
    window.Telegram?.WebApp?.ready();
    window.Telegram?.WebApp?.expand();
  }, []);

  useEffect(() => {
    const idTimer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(idTimer);
  }, []);

  useEffect(() => {
    if (!user || !id) return;
    setLoading(true);
    api
      .getAuction(id)
      .then((a) => {
        setAuction(a);
        setLoading(false);
        if (a.status === 'FINISHED') {
          setLoadingResults(true);
          api
            .getAuctionResults(id)
            .then((r) => setResults(r))
            .finally(() => setLoadingResults(false));
        } else {
          const socket = getSocket({ userId: user.id, auctionId: id });
          socket.on('auction:update', (payload) => {
            if (payload?.auctionId === id) {
              setAuction((prev) => {
                if (!prev) return prev;
                const nextRoundVal =
                  payload.type === 'ROUND_FINISHED'
                    ? payload.nextRound ?? prev.currentRound
                    : payload.type === 'ROUND_STARTED'
                    ? payload.round ?? prev.currentRound
                    : payload.nextRound ?? prev.currentRound;
                return {
                  ...prev,
                  currentRound: nextRoundVal,
                  status:
                    payload.type === 'ROUND_FINISHED' && !payload.nextRound
                      ? 'FINISHED'
                      : payload.type === 'ROUND_STARTED'
                      ? 'ACTIVE'
                      : prev.status,
                  lastBid: payload.bid ?? prev.lastBid,
                  roundEndsAt: payload.roundEndsAt ?? prev.roundEndsAt,
                  remainingPrizes: payload.remainingPrizes ?? prev.remainingPrizes,
                };
              });
              setLoading(false);
              if (Object.prototype.hasOwnProperty.call(payload, 'topBids')) {
                const next = (payload.topBids || []) as { userId: string; amount: number }[];
                setTopBids([...next].sort((a, b) => b.amount - a.amount).slice(0, 10));
              }
              if (Object.prototype.hasOwnProperty.call(payload, 'lastBids')) {
                setLastBids(payload.lastBids || []);
              }
              if (payload.type === 'ROUND_STARTED') {
                setTopBids([]);
                setLastBids([]);
                if (payload.roundEndsAt) {
                  setAuction((prev) =>
                    prev
                      ? { ...prev, roundEndsAt: payload.roundEndsAt, status: 'ACTIVE' }
                      : prev,
                  );
                }
              }
            }
          });
          socket.on('auction:list', (list: AuctionDetail[]) => {
            const found = list.find((a) => a._id === id);
            if (found) {
              setAuction(found);
              setTopBids((found as any).topBids || []);
              setLastBids((found as any).lastBids || []);
              setLoading(false);
            }
          });
          return () => {
            socket.off('auction:list');
            socket.off('auction:update');
          };
        }
      })
      .catch((e: any) => {
        setError(e?.message || 'Ошибка');
        setLoading(false);
      });
  }, [id, user]);

  const countdown = useMemo(
    () => (auction ? formatCountdown(auction.roundEndsAt, now) : '—'),
    [auction, now],
  );

  useEffect(() => {
    if (!auction || auction.status !== 'ACTIVE' || !id) return;
    const diff = new Date(auction.roundEndsAt).getTime() - Date.now();
    if (diff > 0) return;
    // soft refetch when timer hits zero
    api
      .getAuction(id)
      .then((a) => {
        setAuction(a);
        if (a.status === 'FINISHED') {
          setLoadingResults(true);
          api
            .getAuctionResults(id)
            .then((r) => setResults(r))
            .finally(() => setLoadingResults(false));
        }
      })
      .catch(() => {});
  }, [auction, id, now]);

  const submitBid = async () => {
    if (!id) return;
    setPlacing(true);
    try {
      const num = Number(amount);
      if (!Number.isFinite(num) || num <= 0) throw new Error('Неверная сумма');
      await api.bid(id, num);
      if (wallet && onWalletUpdate) {
        onWalletUpdate({
          balance: wallet.balance - num,
          reserved: wallet.reserved + num,
        });
      }
      if (user?.id) {
        setTopBids((prev) => {
          const existing = prev.find((b) => b.userId === user.id)?.amount || 0;
          const updated = [
            ...prev.filter((b) => b.userId !== user.id),
            { userId: user.id, amount: existing + num },
          ];
          return updated.sort((a, b) => b.amount - a.amount).slice(0, 10);
        });
        setLastBids((prev) => {
          const existing = prev.find((b) => b.userId === user.id)?.amount || 0;
          const newItem = { userId: user.id, amount: existing + num, ts: Date.now() };
          const list = [newItem, ...prev.filter((b) => b.userId !== user.id)];
          return list.slice(0, 5);
        });
      }
    } catch (e: any) {
      alert(e?.message || 'Ошибка ставки');
    } finally {
      setPlacing(false);
    }
  };

  if (!id) return null;

  return (
    <div className="page">
      <div className="shell">
        <button className="btn ghost" onClick={() => navigate(-1)}>
          Назад
        </button>
        {auction && (
          <>
            <div className="header">
              <div>
                <div className="eyebrow">Аукцион</div>
                <h1>{auction.title}</h1>
                {auction.prizeName && <div className="muted">Приз: {auction.prizeName}</div>}
                {auction.remainingPrizes !== undefined && (
                  <div className="muted">Осталось призов: {auction.remainingPrizes}</div>
                )}
                <div className="muted">
                  Раунд {auction.currentRound} / {auction.rounds}
                </div>
                {auction.status === 'ACTIVE' ? (
                  <div className="muted">До конца: {countdown}</div>
                ) : (
                  <div className="muted">Статус: {auction.status}</div>
                )}
              </div>
            </div>

            <WalletBar wallet={wallet} onRefresh={() => {}} />
            {(user?.role === 'SUPERADMIN' || user?.role === 'ADMIN') && (
              <div className="card">
                <button className="btn danger" onClick={async () => {
                  if (!id) return;
                  if (!confirm('Завершить аукцион и вернуть средства?')) return;
                  try {
                    await api.finishAuction(id);
                    const refreshed = await api.getAuction(id);
                    setAuction(refreshed);
                  } catch (e: any) {
                    alert(e?.message || 'Ошибка завершения');
                  }
                }}>
                  FINISH
                </button>
              </div>
            )}

            {auction.status === 'ACTIVE' && (
              <>
                <div className="card">
                  <div className="section-title">Моя ставка (раунд)</div>
                  <div className="muted">
                    {user
                      ? (() => {
                          const mine =
                            topBids.find((b) => b.userId === user.id)?.amount ||
                            lastBids.find((b) => b.userId === user.id)?.amount ||
                            0;
                          return mine ? `${mine}` : 'Нет ставки';
                        })()
                      : 'Нет ставки'}
                  </div>
                </div>

                <div className="card">
                  <div className="section-title">Top 10 ставок (раунд)</div>
                  {topBids.length === 0 && <div className="muted">Пока нет ставок</div>}
                  {topBids.length > 0 && (
                    <ol className="top-list">
                      {topBids.map((b, idx) => (
                        <li key={b.userId + idx}>
                          <span className="pill ghost">{idx + 1}</span>
                          <span className="top-amount">{b.amount}</span>
                          <span className="muted">{b.userId}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                <div className="card">
                  <div className="section-title">Последние ставки</div>
                  {lastBids.length === 0 && <div className="muted">Пока нет</div>}
                  {lastBids.length > 0 && (
                    <ol className="top-list">
                      {lastBids.map((b, idx) => (
                        <li key={b.userId + b.amount + idx}>
                          <span className="pill ghost">{idx + 1}</span>
                          <span className="top-amount">{b.amount}</span>
                          <span className="muted">{b.userId}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                <div className="card">
                  <div className="section-title">Сделать ставку</div>
                  <label>Сумма</label>
                  <input value={amount} onChange={(e) => setAmount(e.target.value)} />
                  <button className="btn" onClick={submitBid} disabled={placing}>
                    {placing ? 'Отправка...' : 'Сделать ставку'}
                  </button>
                </div>
              </>
            )}

            {auction.status === 'FINISHED' && (
              <div className="card">
                <div className="section-title">Результаты</div>
                {loadingResults && <div className="muted">Загрузка...</div>}
                {!loadingResults &&
                  results.map((r) => (
                    <div key={r.roundIndex} className="result-block">
                      <div className="muted">
                        Раунд {r.roundIndex} • участники {r.participantsCount} • суммы {r.totalBids}
                      </div>
                      {r.winners.length === 0 && <div className="muted">Нет победителей</div>}
                      {r.winners.length > 0 && (
                        <ol className="top-list">
                          {r.winners.map((w) => (
                            <li key={w.userId + w.rank}>
                              <span className="pill ghost">{w.rank}</span>
                              <span className="top-amount">{w.totalBid}</span>
                              <span className="muted">{w.username || w.tgId || w.userId}</span>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </>
        )}
        {error && <div className="error">{error}</div>}
        {(loading || !wallet) && <div className="muted">Загрузка...</div>}
      </div>
    </div>
  );
}

function formatCountdown(target: string | undefined, now: number) {
  if (!target) return '—';
  const diff = new Date(target).getTime() - now;
  if (diff <= 0) return '00:00';
  const s = Math.floor(diff / 1000);
  const m = String(Math.floor(s / 60)).padStart(2, '0');
  const sec = String(s % 60).padStart(2, '0');
  return `${m}:${sec}`;
}
