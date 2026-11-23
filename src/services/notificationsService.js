import { ApiClient } from './apiClient';

const initialNotifications = [
  {
    id: 'notif-1',
    category: 'assignment',
    title: '⚡ New Batch Assigned: A-072',
    message: '2 orders from Green Table Kitchen ready for pickup by 12:35 PM.',
    timestamp: '12:24 PM',
    read: false,
    assignmentId: 'A-072',
  },
  {
    id: 'notif-2',
    category: 'customer_message',
    title: '💬 Message from Ananya Sharma',
    message: 'Please leave the order with security guard at gate 2.',
    timestamp: '12:38 PM',
    read: false,
    assignmentId: 'A-072',
  },
  {
    id: 'notif-3',
    category: 'delivery_handover',
    title: '✅ Handover & Delivery Completed',
    message: 'Order #MR-1042 verified and handed over. ₹65 payout credited.',
    timestamp: '12:45 PM',
    read: true,
    assignmentId: 'A-072',
  },
];

let notifsState = JSON.parse(JSON.stringify(initialNotifications));

export const NotificationsService = {
  getCachedNotifications() {
    return JSON.parse(JSON.stringify(notifsState));
  },

  async getNotifications() {
    try {
      const res = await ApiClient.notifications.getNotifications();
      if (res && res.length > 0) {
        notifsState = res;
        return JSON.parse(JSON.stringify(res));
      }
    } catch {
      // Fallback
    }
    return JSON.parse(JSON.stringify(notifsState));
  },

  async markAsRead(id) {
    try {
      await ApiClient.notifications.markAsRead(id);
    } catch {
      // Fallback
    }
    const notif = notifsState.find((n) => n.id === id);
    if (notif) notif.read = true;
    return true;
  },

  async markAllAsRead() {
    try {
      await ApiClient.notifications.markAllAsRead();
    } catch {
      // Fallback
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
