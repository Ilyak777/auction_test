import { io, Socket } from 'socket.io-client';
import { BACKEND_URL, getToken } from '../api/client';

let socket: Socket | null = null;

export function getSocket(opts: { userId?: string; auctionId?: string }) {
  const desiredAuctionId = opts.auctionId ?? '';
  const desiredUserId = opts.userId ?? '';
  if (socket) {
    const currentQuery = socket.io.opts.query || {};
    const needsAuctionReconnect = (currentQuery as any).auctionId !== desiredAuctionId;
    const needsUserReconnect = (currentQuery as any).userId !== desiredUserId;
    if (needsAuctionReconnect || needsUserReconnect) {
      socket.io.opts.query = {
        ...currentQuery,
        auctionId: desiredAuctionId || undefined,
        userId: desiredUserId || undefined,
      };
      socket.disconnect();
      socket.connect();
    }
    return socket;
  }

  const base =
    (import.meta.env.VITE_BACKEND_WS as string | undefined)?.trim() || BACKEND_URL || 'http://localhost:3000';

  socket = io(base, {
    transports: ['websocket'],
    query: {
      userId: desiredUserId || undefined,
      auctionId: desiredAuctionId || undefined,
    },
    auth: {
      token: getToken(),
    },
  });

  return socket;
}
