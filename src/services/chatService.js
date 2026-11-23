import { mockConversationsData } from './mockChatData';
import { ApiClient } from './apiClient';

let conversationsState = JSON.parse(JSON.stringify(mockConversationsData));

export const ChatService = {
  getCachedConversations() {
    return JSON.parse(JSON.stringify(conversationsState));
  },

  async getConversations() {
    try {
      const res = await ApiClient.chat.getConversations();
      if (res && res.length > 0) {
        conversationsState = res;
        return JSON.parse(JSON.stringify(res));
      }
    } catch {
      // Fallback
    }
    return JSON.parse(JSON.stringify(conversationsState));
  },

  async getConversationById(id) {
    try {
      const res = await ApiClient.chat.getConversationById(id);
      if (res) return JSON.parse(JSON.stringify(res));
    } catch {
      // Fallback
    }
    const conv = conversationsState.find((c) => c.id === id);
    return conv ? JSON.parse(JSON.stringify(conv)) : null;
  },

  async sendMessage(convId, text) {
    try {
      const res = await ApiClient.chat.sendMessage(convId, text);
      if (res) {
        const conv = conversationsState.find((c) => c.id === convId);
        if (conv) conv.messages.push(res);
        return JSON.parse(JSON.stringify(res));
      }
    } catch {
      // Fallback
    }

    const conv = conversationsState.find((c) => c.id === convId);
    if (!conv) return null;

    const newMsg = {
      id: `msg-${Date.now()}`,
      sender: 'rider',
      text: text.trim(),
      timestamp: 'Just now',
      status: 'sent',
    };

    conv.messages.push(newMsg);
    return JSON.parse(JSON.stringify(newMsg));
  },
};
