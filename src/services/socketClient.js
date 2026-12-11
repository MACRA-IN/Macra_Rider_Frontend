import { io } from 'socket.io-client';
import { API_BASE_URL, getAuthToken } from './apiClient';

let socket = null;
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

  if (socket && socket.auth?.token === token) {
    if (!socket.connected) socket.connect();
    return socket;
  }

  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }

  socket = io(socketOrigin(), {
    auth: { token },
    transports: ['websocket', 'polling'],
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

  for (const eventName of [
    'assignment:assigned',
    'assignment:updated',
    'assignment:order_ready',
    'assignment:picked_up',
    'assignment:order_cancelled',
    'chat:message',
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
