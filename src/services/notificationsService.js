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
    message: 'Collect both #MR-1042 and #MR-1043 from 12th Main Road.',
    timestamp: '12:30 PM',
    read: false,
    assignmentId: 'A-072',
  },
  {
    id: 'notif-3',
    category: 'announcement',
    title: 'Indiranagar Peak Surge',
    message: '₹40 extra payout active on completed batches in Indiranagar zone.',
    timestamp: '11:45 AM',
    read: true,
  },
];

let notifsState = JSON.parse(JSON.stringify(initialNotifications));

export const NotificationsService = {
  async getNotifications() {
    return JSON.parse(JSON.stringify(notifsState));
  },

  async markAsRead(id) {
    const notif = notifsState.find((n) => n.id === id);
    if (notif) notif.read = true;
    return true;
  },

  async markAllAsRead() {
    notifsState.forEach((n) => {
      n.read = true;
    });
    return true;
  },

  async addNotification(notif) {
    notifsState.unshift(notif);
    return true;
  },
};

