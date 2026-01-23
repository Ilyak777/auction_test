export const BACKEND_URL =
  (import.meta.env.VITE_BACKEND_URL as string | undefined)?.trim() || 'http://localhost:3000';
export const BASE_URL = BACKEND_URL;

export type User = {
  id: string;
  tgId: string;
  username?: string;
  role: string;
  status: string;
};

export type Wallet = { balance: number; reserved: number };

export type AuctionSummary = {
  _id: string;
  title: string;
  prizeName?: string;
  remainingPrizes?: number;
  rounds: number;
  currentRound: number;
  status: string;
  roundEndsAt: string;
  finishedAt?: string;
};

export type AuctionDetail = AuctionSummary & {
  lastBid?: { userId: string; amount: number };
  antiSnipingSeconds?: number;
  resultsSummary?: {
    totalParticipants: number;
    totalWinners: number;
    rounds: number;
  };
};

export type AuctionRoundResult = {
  auctionId: string;
  roundIndex: number;
  endsAt: string;
  participantsCount: number;
  totalBids: number;
  winners: { userId: string; username?: string; tgId?: string; totalBid: number; rank: number }[];
};

export type ParticipationItem = {
  auctionId?: string;
  title?: string;
  status?: string;
  lastBidAt?: string;
  totalBid?: number;
  wonCount?: number;
  roundsParticipated?: number[];
  wonRounds?: number[];
};

export type Profile = {
  user: { id?: string; username?: string; tgId?: string; role?: string };
  wallet: Wallet | null;
  stats: { participatedAuctionsCount: number; wonRoundsCount: number };
  recentParticipation: ParticipationItem[];
  recentWins: ParticipationItem[];
  inventory: { auctionId: string; roundIndex: number; giftName: string; rank: number }[];
};

let token: string | null = null;
let user: User | null = null;

export function setAuth(auth: { accessToken: string; user: User }) {
  token = auth.accessToken;
  user = auth.user;
  if (typeof window !== 'undefined') {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  }
}

export function getUser() {
  if (!user && typeof window !== 'undefined') {
    const stored = localStorage.getItem('user');
    if (stored) {
      try {
        user = JSON.parse(stored);
      } catch (_) {}
    }
  }
  return user;
}

export function getToken() {
  if (!token && typeof window !== 'undefined') {
    token = localStorage.getItem('token');
  }
  return token;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  token = token || (typeof window !== 'undefined' ? localStorage.getItem('token') : null);
  const url = path.startsWith('http') ? path : `${BACKEND_URL}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data?.message || res.statusText;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  async loginWithTelegram(initData: string) {
    const data = await request<{ accessToken: string; user: User }>('/auth/telegram', {
      method: 'POST',
      body: JSON.stringify({ initData }),
    });
    setAuth(data);
    return data;
  },
  getAuctions(): Promise<AuctionSummary[]> {
    return request('/auction');
  },
  getAuctionsByStatus(status: string): Promise<AuctionSummary[]> {
    return request(`/auction?status=${encodeURIComponent(status)}`);
  },
  getAuction(id: string): Promise<AuctionDetail> {
    return request(`/auction/${id}`);
  },
  getAuctionResults(id: string): Promise<AuctionRoundResult[]> {
    return request(`/auction/${id}/results`);
  },
  bid(auctionId: string, amount: number) {
    return request(`/auction/${auctionId}/bid`, {
      method: 'POST',
      body: JSON.stringify({ amount }),
    });
  },
  createAuction(body: {
    title: string;
    totalPrizes: number;
    rounds: number;
    minBid: number;
    roundDurationMs: number;
    timingMode: string;
  }) {
    return request('/auction', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  startLoadTest(payload: {
    baseUrl?: string;
    usersCount?: number;
    maxConcurrentUsers?: number;
    bidsPerUser?: number;
    participationRatio?: number;
    duration?: string;
    dryRun?: boolean;
  }) {
    return request('/admin/load-test/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  finishAuction(id: string) {
    return request(`/admin/auction/${id}/finish`, { method: 'POST' });
  },
  setWallet(amount: number) {
    return request('/wallet/set', {
      method: 'POST',
      body: JSON.stringify({ amount }),
    }) as Promise<Wallet>;
  },
  getProfile(): Promise<Profile> {
    return request('/me/profile');
  },
  getParticipation(page = 1, limit = 20): Promise<ParticipationItem[]> {
    return request(`/me/participation?page=${page}&limit=${limit}`);
  },
  getWins(page = 1, limit = 20): Promise<ParticipationItem[]> {
    return request(`/me/wins?page=${page}&limit=${limit}`);
  },
};
