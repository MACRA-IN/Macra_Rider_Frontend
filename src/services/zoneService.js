import { straightLineMeters, toPoint } from './routeService';

/**
 * Delivery zones come from the kitchen's admin-set coverage (assignment.kitchen.coverage, sent by the backend):
 * concentric 1 km rings up to the configured radius. Nothing here is hardcoded. With no configured coverage, or
 * no customer location, there is no zone and the screens show none.
 */
export function kitchenCoverage(kitchen) {
  const c = kitchen?.coverage;
  if (!c || !c.configured || !c.enabled || !Number.isFinite(Number(c.radiusMeters))) return null;
  const center = toPoint(c.center) || toPoint(kitchen?.coordinates);
  if (!center) return null;
  const interval = Number(c.zoneIntervalMeters) > 0 ? Number(c.zoneIntervalMeters) : 1000;
  const radiusMeters = Number(c.radiusMeters);
  const zones =
    Array.isArray(c.zones) && c.zones.length
      ? c.zones
      : Array.from({ length: Math.ceil(radiusMeters / interval) }, (_, i) => ({
          zone: i + 1,
          innerMeters: i * interval,
          outerMeters: Math.min((i + 1) * interval, radiusMeters),
        }));
  return { center, radiusMeters, zoneIntervalMeters: interval, zones, version: c.version ?? null };
}

/** "2 km", "2.5 km", "750 m". */
export function formatRadius(meters) {
  const m = Number(meters);
  if (!Number.isFinite(m)) return '';
  if (m < 1000) return `${Math.round(m)} m`;
  const km = m / 1000;
  return `${Number.isInteger(km) ? km : km.toFixed(km * 10 === Math.round(km * 10) ? 1 : 2)} km`;
}

/**
 * The order's zone: the ring its delivery address falls in, by straight-line distance from the kitchen. Returns
 * null when the kitchen has no coverage or the customer has no map location. An address outside the current
 * radius (radius reduced after the order was placed) is still delivered: it is reported as outside, not hidden.
 */
export function getOrderZone(order, kitchen) {
  const coverage = kitchenCoverage(kitchen);
  const customer = toPoint(order?.customer?.coordinates);
  if (!coverage || !customer) return null;
  const distanceMeters = straightLineMeters(coverage.center, customer);
  if (distanceMeters == null) return null;
  if (distanceMeters > coverage.radiusMeters) {
    return { zoneNumber: null, outside: true, distanceMeters, label: 'Outside current area' };
  }
  const zoneNumber = Math.max(1, Math.ceil(distanceMeters / coverage.zoneIntervalMeters));
  return { zoneNumber, outside: false, distanceMeters, label: `Zone ${zoneNumber}` };
}
