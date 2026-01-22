import { useEffect } from 'react';
import { Wallet } from '../api/client';

type Props = {
  wallet: Wallet | null;
  onRefresh(): void;
};

export function WalletBar({ wallet, onRefresh }: Props) {
  useEffect(() => {
    if (!wallet) onRefresh();
  }, [wallet, onRefresh]);

  return (
    <div className="wallet-bar">
      <div>
        <div className="wallet-label">Balance</div>
        <div className="wallet-value">{wallet?.balance ?? '—'}</div>
      </div>
      <div>
        <div className="wallet-label">Reserved</div>
        <div className="wallet-value">{wallet?.reserved ?? '—'}</div>
      </div>
      <button className="btn ghost small" onClick={onRefresh}>
        Обновить
      </button>
    </div>
  );
}
