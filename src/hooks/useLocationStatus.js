import { useEffect, useState } from 'react';

import { LocationService } from '@/services/locationService';
import { useRealtimeLocation } from './useRealtimeLocation';

// Browsers and phones may not report a new fix while the rider stands still, so allow a generous window.
const STALE_AFTER_MS = 5 * 60_000;

/**
 * Plain-language GPS status for the rider: never raw coordinates.
 *   Location active · Updating location · Location permission required · Location temporarily unavailable
 */
export function useLocationStatus() {
  const loc = useRealtimeLocation();
  const [permission, setPermission] = useState('unknown');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let alive = true;
    const check = () =>
      LocationService.checkPermissions()
        .then((p) => alive && setPermission(p.granted ? 'granted' : p.denied ? 'denied' : 'prompt'))
        .catch(() => {});
    check();
    const id = setInterval(() => {
      setNow(Date.now());
      check();
    }, 30_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const ts = Number(loc.location?.timestamp) || 0;
  const fresh = Boolean(loc.coords) && now - ts < STALE_AFTER_MS;

  let status;
  if (permission === 'denied') status = { key: 'denied', label: 'Location permission required', tone: 'error' };
  else if (loc.coords && loc.isLive && fresh) status = { key: 'active', label: 'Location active', tone: 'success' };
  else if (loc.coords && !fresh) status = { key: 'stale', label: 'Location temporarily unavailable', tone: 'warning' };
  else if (permission === 'prompt') status = { key: 'prompt', label: 'Location permission required', tone: 'warning' };
  else status = { key: 'updating', label: 'Updating location', tone: 'warning' };

  return { ...loc, status, permission, isFresh: fresh };
}
