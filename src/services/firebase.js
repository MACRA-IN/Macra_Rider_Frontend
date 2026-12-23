import { getApp, getApps, initializeApp } from 'firebase/app';
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { Platform } from 'react-native';

// Web & Mobile Firebase Configuration
const firebaseConfig = {
  apiKey: 'AIzaSyAG3hxwVcOhF8PscVRzjBHCZ7Z_C9Y6bqk',
  authDomain: 'macra-9e48d.firebaseapp.com',
  projectId: 'macra-9e48d',
  storageBucket: 'macra-9e48d.firebasestorage.app',
  messagingSenderId: '8080797498',
  appId: '1:8080797498:web:27904c92a45834616c2a03',
};

// Initialize Firebase singleton
export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

let messagingInstance = null;

/**
 * Get Firebase Cloud Messaging instance if supported in current environment
 */
export async function getFirebaseMessaging() {
  if (Platform.OS !== 'web') return null;

  try {
    const supported = await isSupported();
    if (supported && !messagingInstance) {
      messagingInstance = getMessaging(firebaseApp);
    }
    return messagingInstance;
  } catch (err) {
    console.warn('Firebase Messaging support check notice:', err?.message || err);
    return null;
  }
}

/**
 * Request FCM Device Push Token for Rider Dispatch
 */
export async function requestFCMToken(vapidKey) {
  try {
    const messaging = await getFirebaseMessaging();
    if (!messaging) return null;

    if (typeof window !== 'undefined' && 'Notification' in window) {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') return null;

      let serviceWorkerRegistration;
      if ('serviceWorker' in navigator) {
        serviceWorkerRegistration =
          (await navigator.serviceWorker.getRegistration('/')) ||
          (await navigator.serviceWorker.register('/sw.js', { scope: '/' }));
      }

      const resolvedVapidKey = vapidKey || process.env.EXPO_PUBLIC_FIREBASE_VAPID_KEY || undefined;
      const token = await getToken(messaging, {
        vapidKey: resolvedVapidKey,
        serviceWorkerRegistration,
      });
      return token;
    }
    return null;
  } catch (err) {
    console.warn('FCM token request notice:', err?.message || err);
    return null;
  }
}

/**
 * Subscribe to incoming Firebase push messages in foreground
 */
export async function onFirebaseMessage(callback) {
  try {
    const messaging = await getFirebaseMessaging();
    if (messaging) {
      return onMessage(messaging, (payload) => {
        callback?.(payload);
      });
    }
  } catch (err) {
    console.warn('FCM message listener notice:', err?.message || err);
  }
  return () => {};
}
