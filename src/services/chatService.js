import { mockConversationsData } from './mockChatData';

let conversationsState = JSON.parse(JSON.stringify(mockConversationsData));

export const ChatService = {
  async getConversations() {
    return JSON.parse(JSON.stringify(conversationsState));
  },

  async getConversationById(id) {
    const conv = conversationsState.find((c) => c.id === id);
    return conv ? JSON.parse(JSON.stringify(conv)) : null;
  },

  async sendMessage(convId, text) {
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

