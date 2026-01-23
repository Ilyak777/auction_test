import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, AuctionSummary, getUser, Wallet } from '../api/client';
import { CreateAuctionForm } from '../components/CreateAuctionForm';
import { getSocket } from '../ws/socket';

type Props = { wallet: Wallet | null };

export function Home({ wallet }: Props) {
  const [items, setItems] = useState<AuctionSummary[]>([]);
  const [finished, setFinished] = useState<AuctionSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingFinished, setLoadingFinished] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const [loadCfg, setLoadCfg] = useState({
    usersCount: 100,
    maxConcurrentUsers: 50,
    bidsPerUser: 3,
    participationRatio: 0.7,
    duration: '3m',
  });
  const [loadStarting, setLoadStarting] = useState(false);
  const [loadResult, setLoadResult] = useState('');
  const [loadStatus, setLoadStatus] = useState<{ running: boolean; jobId?: string }>({
    running: false,
  });

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      api
        .getAuctionsByStatus('ACTIVE')
        .then((res) => setItems(res))
        .catch(() => {});
    }, 7000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .getAuctionsByStatus('ACTIVE')
      .then((res) => setItems(res))
      .catch((e: any) => setError(e?.message || 'Ошибка загрузки'))
      .finally(() => setLoading(false));
    setLoadingFinished(true);
    api
      .getAuctionsByStatus('FINISHED')
      .then((res) => setFinished(res))
      .catch(() => {})
      .finally(() => setLoadingFinished(false));
    const socket = getSocket({ userId: getUser()?.id, auctionId: undefined });
    socket.on('auction:update', (payload: any) => {
      setItems((prev) => {
        const idx = prev.findIndex((a) => a._id === payload.auctionId);
        if (idx === -1) return prev;
        const updated = { ...prev[idx] };
        if (payload.roundEndsAt) updated.roundEndsAt = payload.roundEndsAt;
        if (payload.nextRound) updated.currentRound = payload.nextRound;
        if (payload.status) (updated as any).status = payload.status;
        const copy = [...prev];
        copy[idx] = updated;
        return copy;
      });
    });
    socket.on('loadtest:update', (payload: any) => {
      if (payload && typeof payload.running === 'boolean') {
        setLoadStatus({ running: payload.running, jobId: payload.jobId });
      }
    });
    return () => {
      socket.off('auction:update');
      socket.off('loadtest:update');
    };
  }, []);

  const user = getUser();
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPERADMIN';

  const startLoad = async () => {
    setLoadStarting(true);
    setLoadResult('');
    try {
      if (loadStatus.running) {
        setLoadResult('Load test already running');
        return;
      }
      const res = await api.startLoadTest(loadCfg);
      setLoadResult(JSON.stringify(res));
    } catch (e: any) {
      setLoadResult(e?.message || 'Ошибка запуска');
    } finally {
      setLoadStarting(false);
    }
  };

  return (
    <div className="page">
      <div className="shell">
       <div className="header">
          <div>
            <div className="eyebrow">Auctions</div>
            <h1>Добро пожаловать{user?.username ? `, ${user.username}` : ''}</h1>
          </div>
          <div className="header-right">
            <div className="pill">Баланс: {wallet ? wallet.balance : '—'}</div>
            <div className="pill">Reserved: {wallet ? wallet.reserved : '—'}</div>
            <Link className="btn ghost small" to="/profile">
              Профиль
            </Link>
            <button className="btn ghost" disabled>
              WS
            </button>
          </div>
        </div>
        {isAdmin && (
          <div className="card">
            <div className="section-title">Создать аукцион</div>
            <CreateAuctionForm onCreated={() => {}} />
          </div>
        )}
        {isAdmin && (
          <div className="card">
            <div className="section-title">Нагрузочный тест (k6)</div>
            {loadStatus.running && (
              <div className="muted">Уже запущен (jobId: {loadStatus.jobId || '—'})</div>
            )}
            <div className="controls">
              <div className="field">
                <label>Пользователей</label>
                <input
                  type="number"
                  value={loadCfg.usersCount}
                  onChange={(e) =>
                    setLoadCfg({ ...loadCfg, usersCount: Number(e.target.value || 0) })
                  }
                />
              </div>
              <div className="field">
                <label>Одновременных</label>
                <input
                  type="number"
                  value={loadCfg.maxConcurrentUsers}
                  onChange={(e) =>
                    setLoadCfg({ ...loadCfg, maxConcurrentUsers: Number(e.target.value || 0) })
                  }
                />
              </div>
              <div className="field">
                <label>Ставок на юзера</label>
                <input
                  type="number"
                  value={loadCfg.bidsPerUser}
                  onChange={(e) =>
                    setLoadCfg({ ...loadCfg, bidsPerUser: Number(e.target.value || 0) })
                  }
                />
              </div>
              <div className="field">
                <label>Доля участвующих</label>
                <input
                  type="number"
                  step="0.1"
                  value={loadCfg.participationRatio}
                  onChange={(e) =>
                    setLoadCfg({
                      ...loadCfg,
                      participationRatio: Number(e.target.value || 0),
                    })
                  }
                />
              </div>
              <div className="field">
                <label>Длительность</label>
                <input
                  value={loadCfg.duration}
                  onChange={(e) => setLoadCfg({ ...loadCfg, duration: e.target.value })}
                />
              </div>
            </div>
            <div className="actions">
              <button className="btn" onClick={startLoad} disabled={loadStarting || loadStatus.running}>
                {loadStarting ? 'Запуск...' : 'Старт теста'}
              </button>
              {loadResult && <div className="muted">Ответ: {loadResult}</div>}
            </div>
          </div>
        )}
        {error && <div className="error">{error}</div>}
        <Tabs
          activeTitle="Активные"
          finishedTitle="Завершённые"
          activeContent={
            <div className="list">
              {items.map((a) => (
                <AuctionCard key={a._id} a={a} now={now} />
              ))}
              {items.length === 0 && !loading && <div className="muted">Нет аукционов</div>}
              {loading && <div className="muted">Загрузка...</div>}
            </div>
          }
          finishedContent={
            <div className="list">
              {finished.map((a) => (
                <AuctionCard key={a._id} a={a} now={now} finished />
              ))}
              {finished.length === 0 && !loadingFinished && <div className="muted">Нет завершённых</div>}
              {loadingFinished && <div className="muted">Загрузка...</div>}
            </div>
          }
        />
      </div>
    </div>
  );
}

function AuctionCard({ a, now, finished }: { a: AuctionSummary; now: number; finished?: boolean }) {
  return (
    <div className="card list-item">
      <div className="item-main">
        <div className="title">{a.title}</div>
        {a.prizeName && <div className="muted">Приз: {a.prizeName}</div>}
        {a.remainingPrizes !== undefined && (
          <div className="muted">Осталось призов: {a.remainingPrizes}</div>
        )}
        <div className="row muted">
          Раунд {a.currentRound} / {a.rounds}
        </div>
        <div className="row muted">
          {finished ? `Завершён: ${a.finishedAt ? new Date(a.finishedAt).toLocaleString() : '—'}` : `До конца: ${formatCountdown(a.roundEndsAt, now)}`}
        </div>
      </div>
      <div className="item-side">
        <div className={`status pill ${a.status.toLowerCase()}`}>{a.status}</div>
        <Link className="btn small" to={`/auction/${a._id}`}>
          Открыть
        </Link>
      </div>
    </div>
  );
}

function Tabs({
  activeTitle,
  finishedTitle,
  activeContent,
  finishedContent,
}: {
  activeTitle: string;
  finishedTitle: string;
  activeContent: React.ReactNode;
  finishedContent: React.ReactNode;
}) {
  const [tab, setTab] = useState<'active' | 'finished'>('active');
  return (
    <div>
      <div className="tabs">
        <button className={tab === 'active' ? 'tab active' : 'tab'} onClick={() => setTab('active')}>
          {activeTitle}
        </button>
        <button
          className={tab === 'finished' ? 'tab active' : 'tab'}
          onClick={() => setTab('finished')}
        >
          {finishedTitle}
        </button>
      </div>
      <div>{tab === 'active' ? activeContent : finishedContent}</div>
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
