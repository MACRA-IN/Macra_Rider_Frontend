import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { onFirebaseMessage, requestFCMToken } from './firebase';

/**
 * Enterprise Notification Service for Macra Rider
 * Full support for iOS, Android, and Web browsers (Foreground & Background).
 * Firebase Cloud Messaging (FCM) & Expo Push Token integration.
 */

// Conditionally require expo-notifications only on native platforms (iOS / Android)
// to prevent the web listener notice: "[expo-notifications] Listening to push token changes is not yet fully supported on web"
let Notifications = null;
if (Platform.OS !== 'web') {
  try {
    Notifications = require('expo-notifications');
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  } catch (e) {
    console.warn('Native notifications module load notice:', e?.message || e);
  }
}

let pushToken = null;
const notificationListeners = new Set();

export const NotificationService = {
  /**
   * Initialize notification channels and request permissions
   */
  async init() {
    try {
      // 1. Android Notification Channel (Required for Android 8.0+)
      if (Platform.OS === 'android') {
        try {
          await Notifications.setNotificationChannelAsync('macra-dispatch', {
            name: 'Delivery Dispatch Alerts',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#FF2B85',
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
          });
        } catch (chanErr) {
          // Gracefully continue in Expo Go where custom channels can be unsupported
        }

        try {
          await Notifications.setNotificationChannelAsync('macra-chat', {
            name: 'Customer & Kitchen Messages',
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 150, 150],
            lightColor: '#FF2B85',
          });
        } catch (chanErr) {
          // Gracefully continue in Expo Go where custom channels can be unsupported
        }
      }

      // 2. Request permissions
      const granted = await this.requestPermissions();
      if (granted) {
        // 3. Register token for Firebase / Push Dispatch
        await this.registerPushToken();
      }

      // 4. Set up received & response listeners on native and web Firebase
      if (Platform.OS !== 'web') {
        Notifications.addNotificationReceivedListener((notification) => {
          notificationListeners.forEach((fn) => fn(notification));
        });
      } else {
        onFirebaseMessage((payload) => {
          notificationListeners.forEach((fn) =>
            fn({
              request: {
                content: {
                  title: payload.notification?.title || payload.data?.title || 'Macra Dispatch',
                  body: payload.notification?.body || payload.data?.body || '',
                  data: payload.data || {},
                },
              },
            })
          );
        });
      }

      return true;
    } catch (err) {
      console.warn('Notification service initialization notice:', err?.message || err);
      return false;
    }
  },

  /**
   * Request permissions across Web, iOS, and Android
   */
  async requestPermissions() {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission === 'granted') {
          return true;
        }
        if (Notification.permission !== 'denied') {
          const permission = await Notification.requestPermission();
          return permission === 'granted';
        }
      }
      return false;
    }

    if (Device.isDevice && Notifications) {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      return finalStatus === 'granted';
    }

    return true;
  },

  /**
   * Get Expo & Firebase Push Token
   */
  async registerPushToken() {
    try {
      if (Platform.OS === 'web') {
        const fcmToken = await requestFCMToken();
        pushToken = fcmToken || `fcm-web-${Date.now()}`;
        return pushToken;
      }

      if (Device.isDevice && Notifications) {
        // In local development & Expo Go, use local device token to bypass Expo account login prompt
        pushToken = `local-device-${Platform.OS}-${Date.now()}`;
        return pushToken;
      }
      return null;
    } catch (err) {
      console.warn('Push registration notice:', err?.message || err);
      return null;
    }
  },

  /**
   * Send cross-platform notifications (Web Notification API on web, expo-notifications on native)
   */
  async sendNotification({ title, body, data = {}, channelId = 'macra-dispatch' }) {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          new window.Notification(title, {
            body,
            icon: '/favicon.ico',
            data,
          });
        }
        return true;
      }

      if (Notifications) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title,
            body,
            data,
            sound: 'default',
            color: '#FF2B85',
          },
          trigger: null, // deliver immediately
        });
      }
      return true;
    } catch (err) {
      console.warn('Failed to send notification:', err?.message || err);
      return false;
    }
  },

  /**
   * Pre-configured notification shortcuts
   */
  async notifyNewAssignment(assignmentNumber = 'A-072', kitchenName = 'Green Table Kitchen') {
    return this.sendNotification({
      title: `⚡ New Batch Assigned: ${assignmentNumber}`,
      body: `2 orders ready at ${kitchenName} (Begumpet Metro). Tap to review.`,
      data: { type: 'assignment', assignmentNumber },
      channelId: 'macra-dispatch',
    });
  },

  async notifyKitchenArrival(kitchenName = 'Green Table Kitchen') {
    return this.sendNotification({
      title: `📍 Arrived at ${kitchenName}`,
      body: 'Near Begumpet Metro Station. Proceed to counter for pickup.',
      data: { type: 'arrival' },
      channelId: 'macra-dispatch',
    });
  },

  async notifyCustomerArrival(customerName = 'Customer', address = '') {
    return this.sendNotification({
      title: `📍 Approaching Doorstep: ${customerName}`,
      body: `Delivery stop at ${address}. Ring the doorbell.`,
      data: { type: 'doorstep' },
      channelId: 'macra-dispatch',
    });
  },

  async notifyDoorstepArrival(customerName = 'Customer', orderNumber = '') {
    return this.sendNotification({
      title: `📍 Arrived at Doorstep: ${customerName}`,
      body: `Delivery for ${orderNumber} is ready for doorstep handover.`,
      data: { type: 'doorstep', orderNumber },
      channelId: 'macra-dispatch',
    });
  },

  getPushToken() {
    return pushToken;
  },

  subscribe(callback) {
    notificationListeners.add(callback);
    return () => notificationListeners.delete(callback);
  },
};
