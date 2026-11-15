import { useEffect, useState } from 'react';

import {
  calculateDistanceKm,
  calculateEtaMinutes,
  formatLocationName,
  LocationService,
} from '@/services/locationService';
import { NetworkService } from '@/services/networkService';

export function useRealtimeLocation() {
  const [location, setLocation] = useState(LocationService.getCurrentPosition());
  const [network, setNetwork] = useState(NetworkService.getCurrentState());
  const [syncTelemetry, setSyncTelemetry] = useState(LocationService.getSyncTelemetry());

  useEffect(() => {
    // 1. Subscribe to real-time location stream
    const unsubscribeLocation = LocationService.subscribe((newPos) => {
      setLocation(newPos);
      setSyncTelemetry(LocationService.getSyncTelemetry());
    });

    // 2. Subscribe to real-time network connectivity stream
    const unsubscribeNetwork = NetworkService.subscribe((newNet) => {
      setNetwork(newNet);
    });

    // 3. Subscribe to backend sync events (calculated movement triggers)
    const unsubscribeSync = LocationService.onBackendSync(() => {
      setSyncTelemetry(LocationService.getSyncTelemetry());
    });

    return () => {
      unsubscribeLocation();
      unsubscribeNetwork();
      unsubscribeSync();
    };
  }, []);

  const getDistanceTo = (targetLat, targetLon) => {
    if (!location?.coords || !targetLat || !targetLon) return null;
    return calculateDistanceKm(
      location.coords.latitude,
      location.coords.longitude,
      targetLat,
      targetLon
    );
  };

  const getEtaTo = (targetLat, targetLon, speedKmh = 22) => {
    const dist = getDistanceTo(targetLat, targetLon);
    if (dist === null) return null;
    return calculateEtaMinutes(dist, speedKmh);
  };

  const displayAddress = formatLocationName(location);

  return {
    location,
    coords: location?.coords || null,
    address: location?.address || '',
    displayAddress,
    suburb: location?.suburb || '',
    city: location?.city || '',
    road: location?.road || '',
    district: location?.suburb || location?.city || '',
    isLive: Boolean(location?.isLive && location?.coords),
    isBackground: Boolean(location?.isBackground),
    accuracy: location?.coords?.accuracy || null,
    speedKmh: location?.coords?.speed || 0,
    network,
    syncTelemetry,
    getDistanceTo,
    getEtaTo,
  };
}
