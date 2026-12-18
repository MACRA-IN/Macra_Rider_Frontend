import { Linking, Platform } from 'react-native';

import { toPoint } from './routeService';

/**
 * Small display helpers shared by the rider screens. Internal ids (assignment UUIDs) are never returned
 * for display: screens use the order number, kitchen name or a count instead.
 */

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function firstName(name) {
  const first = String(name || '').trim().split(/\s+/)[0];
  return first && first.toLowerCase() !== 'rider' ? first : '';
}

/** Hides raw "17.4371, 78.4461"-style strings that some location fallbacks produce. */
export function readablePlace(text) {
  const value = String(text || '').trim();
  if (!value) return '';
  if (/^-?\d{1,3}\.\d+\s*,\s*-?\d{1,3}\.\d+$/.test(value)) return '';
  if (/^acquiring/i.test(value) || /^current location$/i.test(value)) return '';
  return value;
}

export function todayLabel(date = new Date()) {
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function initials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return (parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?').slice(0, 2);
}

export const isCod = (order) => order?.payment?.method === 'cod';

export function rupees(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return null;
  return `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;
}

/** "Cash on delivery · ₹381.45" or "Paid online". */
export function paymentLine(order) {
  if (isCod(order)) {
    const amount = rupees(order.payment?.amountToCollect ?? order.payment?.amount);
    return amount ? `Cash on delivery · ${amount}` : 'Cash on delivery · amount unavailable';
  }
  return 'Paid online';
}

export function itemCount(order) {
  const n = (order?.items || []).reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
  return `${n} ${n === 1 ? 'item' : 'items'}`;
}

export const ORDER_STATE = {
  ready: (o) => String(o?.status || '').toLowerCase() === 'ready',
  cancelled: (o) => String(o?.status || '').toLowerCase() === 'cancelled',
  delivered: (o) => String(o?.status || '').toLowerCase() === 'delivered',
  pickedUp: (o) => ['picked_up', 'ongoing', 'out_for_delivery', 'at_doorstep', 'delivered'].includes(String(o?.status || '').toLowerCase()),
};

/** Kitchen-side state of an assignment in words, from the orders' real statuses. */
export function kitchenProgress(assignment) {
  const orders = (assignment?.orders || []).filter((o) => !ORDER_STATE.cancelled(o));
  if (!orders.length) return 'No active orders';
  const pickedUp = orders.filter(ORDER_STATE.pickedUp).length;
  if (pickedUp === orders.length) return orders.length === 1 ? 'Picked up' : 'All orders picked up';
  const ready = orders.filter((o) => ORDER_STATE.ready(o) || ORDER_STATE.pickedUp(o)).length;
  if (ready === orders.length) return orders.length === 1 ? 'Order ready' : 'All orders ready';
  if (ready > 0) return `${ready} of ${orders.length} ready`;
  return 'Kitchen preparing';
}

export function assignmentStatus(assignment) {
  const s = String(assignment?.status || '').toLowerCase();
  const map = {
    assigned: { label: 'Assigned', variant: 'assigned' },
    accepted: { label: 'Accepted', variant: 'accepted' },
    arrived_at_kitchen: { label: 'At kitchen', variant: 'accepted' },
    picked_up: { label: 'Picked up', variant: 'ongoing' },
    out_for_delivery: { label: 'Out for delivery', variant: 'ongoing' },
    ongoing: { label: 'Out for delivery', variant: 'ongoing' },
    completed: { label: 'Completed', variant: 'completed' },
    delivered: { label: 'Delivered', variant: 'completed' },
    cancelled: { label: 'Cancelled', variant: 'error' },
  };
  return map[s] || { label: s ? s.replace(/_/g, ' ') : 'Assigned', variant: 'default' };
}

export function ordersCountLabel(n) {
  return `${n} ${n === 1 ? 'order' : 'orders'}`;
}

/** Google Maps directions / search URL for a kitchen, usable in Pressable href and Linking.openURL. */
export function kitchenDirectionsUrl(kitchen, origin = null) {
  if (!kitchen || typeof kitchen !== 'object') return null;
  const d = toPoint(kitchen.coordinates);
  const o = toPoint(origin);
  if (d) {
    return o
      ? `https://www.google.com/maps/dir/?api=1&origin=${o.latitude},${o.longitude}&destination=${d.latitude},${d.longitude}&travelmode=two-wheeler`
      : `https://www.google.com/maps/search/?api=1&query=${d.latitude},${d.longitude}`;
  }
  const query = [kitchen.name, kitchen.address || kitchen.location].filter(Boolean).join(', ');
  return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : null;
}

/** Opens Google Maps / native Maps directions for a kitchen (coordinates preferred, text query fallback). */
export async function openKitchenMap(kitchen, origin = null) {
  const d = toPoint(kitchen?.coordinates);
  if (d) return openDirections(d, origin);
  const url = kitchenDirectionsUrl(kitchen, origin);
  if (!url) return false;
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.open(url, '_blank', 'noopener');
    return true;
  }
  await Linking.openURL(url).catch(() => {});
  return true;
}

/** Opens Google Maps / native Maps directions to a real destination point. */
export async function openDirections(destination, origin) {
  const d = toPoint(destination);
  if (!d) return false;
  const o = toPoint(origin);
  const googleWebUrl = o
    ? `https://www.google.com/maps/dir/?api=1&origin=${o.latitude},${o.longitude}&destination=${d.latitude},${d.longitude}&travelmode=two-wheeler`
    : `https://www.google.com/maps/dir/?api=1&destination=${d.latitude},${d.longitude}&travelmode=two-wheeler`;

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.open(googleWebUrl, '_blank', 'noopener');
    return true;
  }

  if (Platform.OS === 'ios') {
    const googleAppUrl = o
      ? `comgooglemaps://?saddr=${o.latitude},${o.longitude}&daddr=${d.latitude},${d.longitude}&directionsmode=driving`
      : `comgooglemaps://?daddr=${d.latitude},${d.longitude}&directionsmode=driving`;
    const appleMapsUrl = o
      ? `https://maps.apple.com/?saddr=${o.latitude},${o.longitude}&daddr=${d.latitude},${d.longitude}&dirflg=d`
      : `https://maps.apple.com/?daddr=${d.latitude},${d.longitude}&dirflg=d`;
    try {
      const hasGoogleMaps = await Linking.canOpenURL(googleAppUrl);
      await Linking.openURL(hasGoogleMaps ? googleAppUrl : appleMapsUrl);
      return true;
    } catch {
      Linking.openURL(googleWebUrl).catch(() => {});
      return true;
    }
  }

  try {
    await Linking.openURL(googleWebUrl);
  } catch {
    Linking.openURL(`geo:${d.latitude},${d.longitude}?q=${d.latitude},${d.longitude}`).catch(() => {});
  }
  return true;
}

export function callNumber(phone) {
  const digits = String(phone || '').replace(/[^\d+]/g, '');
  if (digits.length < 8) return false;
  Linking.openURL(`tel:${digits}`).catch(() => {});
  return true;
}
