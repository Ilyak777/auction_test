import { useEffect, useState } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { retrieveRawInitData } from '@tma.js/sdk-react';
import { api, getUser, setAuth, Wallet } from './api/client';
import { Home } from './pages/Home';
import { AuctionPage } from './pages/Auction';
import { ProfilePage } from './pages/Profile';
import { getSocket } from './ws/socket';
import './styles.css';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [authError, setAuthError] = useState('');
  const [runtimeError, setRuntimeError] = useState('');

  useEffect(() => {
    window.Telegram?.WebApp?.ready();
    window.Telegram?.WebApp?.expand();

    const init = async () => {
      try {
        let initData = '';
        if (window.Telegram?.WebApp?.initData) {
          initData = window.Telegram.WebApp.initData;
        }
        if (!initData) {
          try {
            initData = retrieveRawInitData();
          } catch (err) {
            console.error('retrieveRawInitData error', err);
          }
        }
        if (!initData) {
          setAuthError('initData not found');
          return;
        }

        const auth = await api.loginWithTelegram(initData);
        setAuth(auth);
        const user = getUser();
        if (user) {
          // initial wallet snapshot
          try {
            const profile = await api.getProfile();
            if (profile?.wallet) setWallet(profile.wallet);
          } catch (_) {}
          const socket = getSocket({ userId: user.id });
          const attach = () => {
            socket.off('wallet:update');
            socket.on('wallet:update', (payload) => {
              if (payload && typeof payload.balance === 'number') {
                setWallet({ balance: payload.balance, reserved: payload.reserved ?? 0 });
              }
            });
          };
          attach();
          socket.off('connect', attach);
          socket.on('connect', attach);
        }
        setAuthReady(true);
      } catch (e: any) {
        setAuthError(e?.message || 'Auth error');
      }
    };
    init();

    const handleError = (e: ErrorEvent) => {
      setRuntimeError(e.message);
    };
    const handleRejection = (e: PromiseRejectionEvent) => {
      setRuntimeError(String(e.reason));
    };
    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  if (authError) {
    return (
      <div className="page">
        <div className="shell">
          <div className="error">{authError}</div>
          {runtimeError && <div className="error">{runtimeError}</div>}
        </div>
      </div>
    );
  }

  if (!authReady && !authError) {
    return (
      <div className="page">
        <div className="shell">
          <div className="muted">Авторизация...</div>
        </div>
      </div>
    );
  }

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home wallet={wallet} />} />
        <Route path="/auction/:id" element={<AuctionPage wallet={wallet} onWalletUpdate={setWallet} />} />
        <Route path="/profile" element={<ProfilePage wallet={wallet} />} />
        <Route path="*" element={<Home wallet={wallet} />} />
      </Routes>
    </HashRouter>
  );
}
