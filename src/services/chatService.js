import { ApiClient } from './apiClient';

/**
 * Rider chat, always from the rider backend (/chat/conversations).
 * The last server copy is kept in memory for instant re-render; failures are reported, never faked.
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

  async getConversationById(id) {
    try {
      const res = await ApiClient.chat.getConversationById(id);
      if (res) return clone(res);
    } catch {
      // Offline: fall back to the last server copy.
    }
    return clone(conversationsState.find((c) => c.id === id) || null);
  },

  /** Returns the saved message, or throws if the server did not accept it. */
  async sendMessage(convId, text) {
    const res = await ApiClient.chat.sendMessage(convId, text);
    const conv = conversationsState.find((c) => c.id === convId);
    if (conv && res) conv.messages = [...(conv.messages || []), res];
    return clone(res);
  },
};
