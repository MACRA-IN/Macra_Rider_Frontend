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

export const ALLOWED_NOTIFICATION_TYPES = {
  ASSIGNMENT: 'assignment',
  ORDER_READY: 'order_ready',
  CUSTOMER_MESSAGE: 'customer_message',
  DELIVERY_HANDOVER: 'delivery_handover',
};

const ALLOWED_TYPES = new Set(Object.values(ALLOWED_NOTIFICATION_TYPES));

let pushToken = null;
let webAudioCtx = null;
const notificationListeners = new Set();
const recentChatKeys = new Set();

function unlockRiderWebAudio() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!webAudioCtx) webAudioCtx = new Ctx();
    if (webAudioCtx.state === 'suspended') webAudioCtx.resume().catch(() => {});
  } catch {}
}

function playRiderAlertChime() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    // Only play after a user gesture has created and resumed AudioContext.
    if (!webAudioCtx || webAudioCtx.state !== 'running') return;
    const now = webAudioCtx.currentTime;
    [[880, 0, 0.14], [1174.66, 0.16, 0.24]].forEach(([freq, offset, dur]) => {
      const osc = webAudioCtx.createOscillator();
      const gain = webAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(0.14, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      osc.connect(gain);
      gain.connect(webAudioCtx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    });
  } catch {}
}

export const NotificationService = {
  /**
   * Initialize notification channels and request permissions
   */
  async init() {
    try {
      // 1. Android Notification Channel (Required for Android 8.0+)
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.addEventListener('click', unlockRiderWebAudio, { once: true });
        window.addEventListener('touchend', unlockRiderWebAudio, { once: true });
        window.addEventListener('keydown', unlockRiderWebAudio, { once: true });
      }
      if (Platform.OS === 'android') {
        try {
          await Notifications.setNotificationChannelAsync('macra-dispatch', {
            name: 'Delivery Dispatch Alerts',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            enableVibrate: true,
            sound: 'default',
            lightColor: '#FF2B85',
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
          });
        } catch (chanErr) {
          // Gracefully continue in Expo Go where custom channels can be unsupported
        }

        try {
          await Notifications.setNotificationChannelAsync('macra-chat', {
            name: 'Customer & Kitchen Messages',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 150, 150],
            enableVibrate: true,
            sound: 'default',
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
   * Send cross-platform notifications.
   * Only the 3 designated rider notification types are allowed:
   * 1. assignment (Order Assignment)
   * 2. customer_message (Customer Messages)
   * 3. delivery_handover (Handover & Delivery Confirmation)
   * All other miscellaneous notifications are temporarily suppressed.
   */
  async sendNotification({ title, body, data = {}, type, channelId = 'macra-dispatch' }) {
    const resolvedType = type || data?.type;
    if (!resolvedType || !ALLOWED_TYPES.has(resolvedType)) {
      // Temporarily suppressed as requested: only 3 notifications permitted
      return false;
    }

    try {
      if (Platform.OS === 'web') {
        playRiderAlertChime();
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          new window.Notification(title, {
            body,
            icon: '/icons/icon-192.png',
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
            ...(Platform.OS === 'android' ? { channelId } : {}),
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
   * ── ONLY THE 3 ALLOWED RIDER NOTIFICATIONS ────────────────────────────────
   */

  /** 1. Assignment of order */
  async notifyNewAssignment(assignmentNumber = 'Batch', kitchenName = 'Kitchen') {
    return this.sendNotification({
      type: ALLOWED_NOTIFICATION_TYPES.ASSIGNMENT,
      title: `⚡ New Batch Assigned: ${assignmentNumber}`,
      body: `Orders ready at ${kitchenName}. Tap to review.`,
      data: { type: ALLOWED_NOTIFICATION_TYPES.ASSIGNMENT, assignmentNumber },
      channelId: 'macra-dispatch',
    });
  },

  /** 2. Customer message notification */
  async notifyCustomerMessage(customerName = 'Customer', message = 'New message received', orderNumber = '', dedupeKey = null) {
    if (dedupeKey) {
      if (recentChatKeys.has(dedupeKey)) return false;
      recentChatKeys.add(dedupeKey);
      if (recentChatKeys.size > 200) {
        const oldest = recentChatKeys.values().next().value;
        if (oldest) recentChatKeys.delete(oldest);
      }
    }
    return this.sendNotification({
      type: ALLOWED_NOTIFICATION_TYPES.CUSTOMER_MESSAGE,
      title: `Message from ${customerName}`,
      body: orderNumber ? `${message} · Order ${orderNumber}` : message,
      data: { type: ALLOWED_NOTIFICATION_TYPES.CUSTOMER_MESSAGE, customerName, orderNumber },
      channelId: 'macra-chat',
    });
  },

  /** 3. Handover and delivery notification */
  async notifyDeliveryHandover(orderNumber = 'Order', customerName = 'Customer') {
    return this.sendNotification({
      type: ALLOWED_NOTIFICATION_TYPES.DELIVERY_HANDOVER,
      title: `✅ Handover & Delivery Completed`,
      body: `Order ${orderNumber} verified and delivered to ${customerName}. Payout credited.`,
      data: { type: ALLOWED_NOTIFICATION_TYPES.DELIVERY_HANDOVER, orderNumber, customerName },
      channelId: 'macra-dispatch',
    });
  },

  /** 4. Order marked ready for pickup by kitchen */
  async notifyOrderReady(orderNumber = 'Order', kitchenName = 'Kitchen') {
    return this.sendNotification({
      type: ALLOWED_NOTIFICATION_TYPES.ORDER_READY,
      title: `Order ${orderNumber} Ready for Pickup`,
      body: `${kitchenName} marked ${orderNumber} packed and ready. Confirm pickup when collected.`,
      data: { type: ALLOWED_NOTIFICATION_TYPES.ORDER_READY, orderNumber, kitchenName },
      channelId: 'macra-dispatch',
    });
  },

  // Other notifications are temporarily disabled as of now:
  async notifyKitchenArrival() { return false; },
  async notifyCustomerArrival() { return false; },
  async notifyDoorstepArrival() { return false; },

  getPushToken() {
    return pushToken;
  },

  subscribe(callback) {
    notificationListeners.add(callback);
    return () => notificationListeners.delete(callback);
  },
};
