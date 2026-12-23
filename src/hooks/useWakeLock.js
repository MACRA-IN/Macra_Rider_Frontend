import { useEffect } from 'react';
import { Platform } from 'react-native';

/**
 * Requests a Screen Wake Lock on web while `active` is true and re-acquires it
 * whenever the document becomes visible again. Safe no-op on unsupported browsers/native.
 */
export function useWakeLock(active = true) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !active) return undefined;
    if (!('wakeLock' in navigator)) return undefined;

    let sentinel = null;
    let cancelled = false;

    const requestLock = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      try {
        sentinel = await navigator.wakeLock.request('screen');
      } catch {
        sentinel = null;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestLock();
      }
    };

    requestLock();
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (sentinel && typeof sentinel.release === 'function') {
        sentinel.release().catch(() => {});
      }
    };
  }, [active]);
}
