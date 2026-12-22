/**
 * Cross-platform secure token & session storage for Macra Raider.
 * - Native (iOS / Android): expo-secure-store (Keychain / Keystore encrypted)
 * - Web: window.sessionStorage (clears on tab close)
 */
import { Platform } from 'react-native';

let SecureStore = null;
if (Platform.OS !== 'web') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    SecureStore = require('expo-secure-store');
  } catch {
    SecureStore = null;
  }
}

const getWebSessionStorage = () => {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage || null;
  } catch {
    return null;
  }
};

export async function getSecureItem(key) {
  if (Platform.OS !== 'web' && SecureStore?.getItemAsync) {
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  }
  const storage = getWebSessionStorage();
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

export async function setSecureItem(key, value) {
  if (Platform.OS !== 'web' && SecureStore?.setItemAsync) {
    try {
      if (value == null || value === '') {
        await SecureStore.deleteItemAsync(key);
      } else {
        await SecureStore.setItemAsync(key, String(value));
      }
      return true;
    } catch {
      return false;
    }
  }
  const storage = getWebSessionStorage();
  if (!storage) return false;
  try {
    if (value == null || value === '') storage.removeItem(key);
    else storage.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}

export async function deleteSecureItem(key) {
  if (Platform.OS !== 'web' && SecureStore?.deleteItemAsync) {
    try {
      await SecureStore.deleteItemAsync(key);
      return true;
    } catch {
      return false;
    }
  }
  const storage = getWebSessionStorage();
  if (!storage) return false;
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
