/**
 * Macra Rider Zone Classification Service
 * Concentric zones radiating from Kitchen Hub location:
 * - Zone 1: 0 - 1.0 km (Express Delivery, Emerald Green #10B981)
 * - Zone 2: 1.0 - 2.0 km (Standard Delivery, Sky Blue #0284C7)
 * - Zone 3: 2.0 - 3.0+ km (Extended Delivery, Macra Pink #FF2B85)
 */

export const ZONES = {
  ZONE_1: {
    zoneNumber: 1,
    name: 'Zone 1',
    code: 'Z-1',
    shortLabel: 'ZONE 1',
    badgeText: 'ZONE 1 · 1KM EXPRESS',
    description: 'Within 1.0 km Express Radius',
    radiusKm: 1.0,
    radiusMeters: 1000,
    color: '#10B981',
    bgColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    lightBorder: '#D1FAE5',
    tag: '1KM EXPRESS',
  },
  ZONE_2: {
    zoneNumber: 2,
    name: 'Zone 2',
    code: 'Z-2',
    shortLabel: 'ZONE 2',
    badgeText: 'ZONE 2 · 2KM STANDARD',
    description: 'Within 2.0 km Standard Radius',
    radiusKm: 2.0,
    radiusMeters: 2000,
    color: '#0284C7',
    bgColor: '#F0F9FF',
    borderColor: '#BAE6FD',
    lightBorder: '#E0F2FE',
    tag: '2KM STANDARD',
  },
  ZONE_3: {
    zoneNumber: 3,
    name: 'Zone 3',
    code: 'Z-3',
    shortLabel: 'ZONE 3',
    badgeText: 'ZONE 3 · 3KM EXTENDED',
    description: 'Within 3.0 km Extended Radius',
    radiusKm: 3.0,
    radiusMeters: 3000,
    color: '#FF2B85',
    bgColor: '#FFE4F1',
    borderColor: '#FFB8DA',
    lightBorder: '#FFD1E6',
    tag: '3KM EXTENDED',
  },
};

/**
 * Calculate distance in km between two lat/lng pairs using Haversine formula
 */
export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Resolve delivery zone for an order based on customer delivery address
 * Distance measured from Kitchen Hub to customer delivery location:
 * - Zone 1: <= 1.0 km (1km Express Radius)
 * - Zone 2: 1.0 - 2.0 km (2km Standard Radius)
 * - Zone 3: > 2.0 km (3km Extended Radius)
 */
export function getOrderZone(order, kitchen = null, customDistance = null) {
  let dist = null;

  // 1. Explicit delivery distance passed (e.g. live GPS road distance to delivery address)
  if (typeof customDistance === 'number' && customDistance > 0) {
    dist = customDistance;
  }
  // 2. Order documented delivery distance to customer takes priority
  else if (typeof order?.distanceKm === 'number' && order.distanceKm > 0) {
    dist = order.distanceKm;
  }
  // 3. Calculate from delivery address coordinates to kitchen hub coordinates
  else if (order?.customer?.coordinates && kitchen?.coordinates) {
    dist = calculateDistanceKm(
      kitchen.coordinates.latitude,
      kitchen.coordinates.longitude,
      order.customer.coordinates.latitude,
      order.customer.coordinates.longitude
    );
  }

  // 4. Default fallback: Stop 1 = 1.4 km (Zone 2), Stop 2 = 2.1 km (Zone 3)
  const d = typeof dist === 'number' && dist > 0
    ? dist
    : (order?.stopSequence === 1 ? 1.4 : 2.1);

  if (d <= 1.0) {
    return { ...ZONES.ZONE_1, calculatedDistanceKm: d };
  } else if (d <= 2.0) {
    return { ...ZONES.ZONE_2, calculatedDistanceKm: d };
  } else {
    return { ...ZONES.ZONE_3, calculatedDistanceKm: d };
  }
}
