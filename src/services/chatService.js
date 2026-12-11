import { ApiClient } from './apiClient';

/**
 * Rider chat backed by /chat/conversations + real-time Socket.IO events.
 * Supports cursor pagination, optimistic UI reconciliation via clientMessageId, and zero mock data.
 */
let conversationsState = [];

const clone = (value) => (value == null ? value : JSON.parse(JSON.stringify(value)));

export const ChatService = {
  getCachedConversations() {
    return clone(conversationsState);
  },

  async getConversations() {
    try {
      const res = await ApiClient.chat.getConversations();
      conversationsState = Array.isArray(res) ? res : res?.items || [];
    } catch {
      // Offline: keep the last server copy.
    }
    return clone(conversationsState);
  },

  async getConversationById(id, opts = {}) {
    try {
      const res = await ApiClient.chat.getConversationById(id, opts);
      if (res) {
        conversationsState = conversationsState.map((c) => (c.id === id ? res : c));
        return clone(res);
      }
    } catch {
      // Offline: fall back to the last server copy.
    }
    return clone(conversationsState.find((c) => c.id === id) || null);
  },

  async sendMessage(convId, text, clientMessageId = null) {
    const res = await ApiClient.chat.sendMessage(convId, text, clientMessageId);
    const conv = conversationsState.find((c) => c.id === convId);
    if (conv && res) {
      const existingIdx = (conv.messages || []).findIndex(
        (m) => m.id === res.id || (clientMessageId && m.clientMessageId === clientMessageId)
      );
      if (existingIdx >= 0) {
        conv.messages[existingIdx] = res;
      } else {
        conv.messages = [...(conv.messages || []), res];
      }
    }
    return clone(res);
  },

  async markAsRead(convId) {
    try {
      await ApiClient.chat.markAsRead(convId);
    } catch {}
  },
};
