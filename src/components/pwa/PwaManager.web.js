import { useEffect, useState } from 'react';

function isStandaloneMode() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
    window.navigator?.standalone === true
  );
}

function isIosSafari() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  return isIos && !isStandaloneMode();
}

export function useOnlineStatus() {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return online;
}

export function PwaManager({ appName = 'Macra Rider' }) {
  const online = useOnlineStatus();
  const [waitingWorker, setWaitingWorker] = useState(null);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installed, setInstalled] = useState(() => isStandaloneMode());
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissedInstall, setDismissedInstall] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    let refreshing = false;
    const onControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((registration) => {
          if (registration.waiting) {
            setWaitingWorker(registration.waiting);
          }
          registration.addEventListener('updatefound', () => {
            const next = registration.installing;
            if (!next) return;
            next.addEventListener('statechange', () => {
              if (next.state === 'installed' && navigator.serviceWorker.controller) {
                setWaitingWorker(next);
              }
            });
          });
        })
        .catch(() => {});
    }

    const onBeforeInstall = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };
    const onAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setShowIosGuide(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      }
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleUpdate = () => {
    if (waitingWorker) {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice.catch(() => null);
      if (choice?.outcome === 'accepted') {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    if (isIosSafari()) {
      setShowIosGuide(true);
    }
  };

  const canOfferInstall = !installed && !dismissedInstall && (!!deferredPrompt || isIosSafari());

  return (
    <>
      {!online && (
        <div
          role="status"
          style={{
            position: 'fixed',
            top: 'env(safe-area-inset-top, 0px)',
            left: 12,
            right: 12,
            zIndex: 99990,
            backgroundColor: '#18181B',
            color: '#FFFFFF',
            borderRadius: 12,
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 13,
            boxShadow: '0 8px 24px rgba(0,0,0,0.22)',
          }}
        >
          <span>Offline — live order, delivery &amp; COD actions are disabled.</span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              minHeight: 36,
              padding: '6px 12px',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.35)',
              backgroundColor: 'transparent',
              color: '#FFFFFF',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            Retry
          </button>
        </div>
      )}

      {waitingWorker && (
        <div
          role="alert"
          style={{
            position: 'fixed',
            bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
            left: 12,
            right: 12,
            maxWidth: 420,
            margin: '0 auto',
            zIndex: 99991,
            backgroundColor: '#18181B',
            color: '#FFFFFF',
            borderRadius: 12,
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 13,
            boxShadow: '0 10px 28px rgba(0,0,0,0.28)',
          }}
        >
          <span>New version available</span>
          <button
            type="button"
            onClick={handleUpdate}
            style={{
              minHeight: 40,
              padding: '8px 14px',
              borderRadius: 8,
              border: 0,
              backgroundColor: '#E60064',
              color: '#FFFFFF',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            Update
          </button>
        </div>
      )}

      {canOfferInstall && !waitingWorker && (
        <div
          style={{
            position: 'fixed',
            bottom: 'calc(76px + env(safe-area-inset-bottom, 0px))',
            right: 12,
            zIndex: 99980,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            backgroundColor: '#FFFFFF',
            border: '1px solid #E4E4E7',
            borderRadius: 999,
            padding: '4px 6px 4px 12px',
            boxShadow: '0 6px 20px rgba(24,24,27,0.14)',
          }}
        >
          <button
            type="button"
            onClick={handleInstallClick}
            style={{
              minHeight: 36,
              padding: '4px 10px',
              borderRadius: 999,
              border: 0,
              backgroundColor: '#E60064',
              color: '#FFFFFF',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Install app
          </button>
          <button
            type="button"
            aria-label="Dismiss install prompt"
            onClick={() => setDismissedInstall(true)}
            style={{
              width: 36,
              height: 36,
              borderRadius: 999,
              border: 0,
              backgroundColor: 'transparent',
              color: '#71717A',
              fontSize: 16,
              cursor: 'pointer',
            }}
          >
            ×
          </button>
        </div>
      )}

      {showIosGuide && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99995,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setShowIosGuide(false)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 360,
              backgroundColor: '#FFFFFF',
              borderRadius: 16,
              padding: 20,
              color: '#18181B',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>Install {appName}</h2>
            <p style={{ margin: '0 0 16px', fontSize: 14, lineHeight: 1.5, color: '#52525B' }}>
              Tap <strong>Share</strong> in Safari, then choose <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              style={{
                width: '100%',
                minHeight: 44,
                borderRadius: 10,
                border: 0,
                backgroundColor: '#E60064',
                color: '#FFFFFF',
                fontSize: 15,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
