import { ApiClient } from './apiClient';

let notifsState = [];

export const NotificationsService = {
  getCachedNotifications() {
    return JSON.parse(JSON.stringify(notifsState));
  },

  async getNotifications() {
    try {
      const res = await ApiClient.notifications.getNotifications();
      const items = Array.isArray(res) ? res : res?.items;
      if (Array.isArray(items)) {
        notifsState = items;
      }
    } catch {
      // Offline: retain only previously fetched server notifications
    }
    return JSON.parse(JSON.stringify(notifsState));
  },

  async markAsRead(id) {
    try {
      await ApiClient.notifications.markAsRead(id);
    } catch {
      // Best-effort offline state sync
    }
    const notif = notifsState.find((n) => n.id === id);
    if (notif) notif.read = true;
    return true;
  },

  async markAllAsRead() {
    try {
      await ApiClient.notifications.markAllAsRead();
    } catch {
      // Best-effort offline state sync
    }
    notifsState.forEach((n) => {
      n.read = true;
    });
    return true;
  },

  async addNotification(notif) {
    const newEntry = {
      id: `notif-${Date.now()}`,
      category: notif.category || 'system',
      title: notif.title || 'Notification',
      message: notif.message || '',
      timestamp: 'Just now',
      read: false,
      assignmentId: notif.assignmentId,
    };
    notifsState.unshift(newEntry);
    return newEntry;
  },
};
