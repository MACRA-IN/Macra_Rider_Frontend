import { ApiClient } from './apiClient';

const initialNotifications = [
  {
    id: 'notif-1',
    category: 'assignment',
    title: 'New Assignment A-072 Offered',
    message: '2 orders from Green Table Kitchen ready for pickup by 12:35 PM.',
    timestamp: '12:24 PM',
    read: false,
    assignmentId: 'A-072',
  },
  {
    id: 'notif-2',
    category: 'pickup_reminder',
    title: 'Pickup Window Reminder',
    message: 'Collect both #MR-1042 and #MR-1043 from Begumpet Metro Station.',
    timestamp: '12:30 PM',
    read: false,
    assignmentId: 'A-072',
  },
  {
    id: 'notif-3',
    category: 'announcement',
    title: 'Begumpet Peak Surge',
    message: '₹40 extra payout active on completed batches in Begumpet zone.',
    timestamp: '11:45 AM',
    read: true,
  },
];

let notifsState = JSON.parse(JSON.stringify(initialNotifications));

export const NotificationsService = {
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
