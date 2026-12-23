import { io } from 'socket.io-client';
import { API_BASE_URL, getAuthToken, tryRefreshAccessToken } from './apiClient';

let socket = null;
let socketRefreshInFlight = null;
const eventSubscribers = new Map();
const reconnectHandlers = new Set();

function socketOrigin() {
  return String(API_BASE_URL || '').replace(/\/api\/v\d+\/?$/i, '');
}

function dispatchToSubscribers(eventName, payload) {
  const listeners = eventSubscribers.get(eventName);
  if (!listeners) return;
  listeners.forEach((cb) => {
    try {
      cb(payload);
    } catch {}
  });
}

export function ensureRiderSocket() {
  const token = getAuthToken();
  if (!token) return null;

  if (socket) {
    if (!socket.connected) socket.connect();
    return socket;
  }

  socket = io(socketOrigin(), {
    auth: (cb) => cb({ token: getAuthToken() }),
    transports: ['polling', 'websocket'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
  });

  socket.on('connect', () => {
    reconnectHandlers.forEach((cb) => {
      try {
        cb();
      } catch {}
    });
  });

  socket.on('connect_error', (err) => {
    const msg = String(err?.message || '').toLowerCase();
    if ((msg.includes('token') || msg.includes('auth')) && !socketRefreshInFlight) {
      socketRefreshInFlight = tryRefreshAccessToken()
        .then((ok) => {
          if (!ok) disconnectRiderSocket();
        })
        .catch(() => {})
        .finally(() => {
          socketRefreshInFlight = null;
        });
    }
  });

  for (const eventName of [
    'assignment:assigned',
    'assignment:updated',
    'assignment:order_ready',
    'assignment:picked_up',
    'assignment:order_cancelled',
    'chat:message',
    'kitchen:coverage-updated',
  ]) {
    socket.on(eventName, (payload) => dispatchToSubscribers(eventName, payload));
  }

  return socket;
}

export function joinOrderRoom(orderId) {
  const s = ensureRiderSocket();
  if (s && orderId) {
    s.emit('join:order', String(orderId));
  }
}

export function subscribeRiderSocket(eventName, handler) {
  ensureRiderSocket();
  if (!eventSubscribers.has(eventName)) {
    eventSubscribers.set(eventName, new Set());
  }
  eventSubscribers.get(eventName).add(handler);
  return () => {
    eventSubscribers.get(eventName)?.delete(handler);
  };
}

export function onRiderSocketReconnect(handler) {
  ensureRiderSocket();
  reconnectHandlers.add(handler);
  return () => reconnectHandlers.delete(handler);
}

export function disconnectRiderSocket() {
  if (!socket) return;
  socket.removeAllListeners();
  socket.disconnect();
  socket = null;
}

// Reconnect Socket.IO and trigger data refetch when returning to foreground or back online
let lifecycleWired = false;
if (typeof window !== 'undefined' && !lifecycleWired) {
  lifecycleWired = true;
  const handleResume = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const s = ensureRiderSocket();
    if (s && !s.connected) {
      s.connect();
    }
    reconnectHandlers.forEach((cb) => {
      try {
        cb();
      } catch {}
    });
  };
  window.addEventListener('online', handleResume);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleResume);
  }
}
