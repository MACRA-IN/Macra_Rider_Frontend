/**
 * Normalises the rider profile from GET /rider/me so screens never crash on a missing field.
 * Missing values show as neutral placeholders, never invented data.
 */
const DASH = '—';

export function normalizeRider(rider) {
  const r = rider || {};
  const name = r.name || r.fullName || 'Rider';
  const initials =
    r.initials ||
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') ||
    'R';
  const metrics = r.todayMetrics || {};
  return {
    ...r,
    id: r.raiderCode || r.id || DASH,
    name,
    initials,
    city: r.city || DASH,
    rating: r.rating ?? DASH,
    totalDeliveries: r.totalDeliveries ?? 0,
    shiftDate:
      r.shiftDate ||
      new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' }),
    shiftHours: r.shiftHours || DASH,
    phone: r.phone || r.phoneNumber || DASH,
    serviceZone: r.serviceZone || DASH,
    vehicleModel: r.vehicleModel || r.vehicleType || DASH,
    vehicleRegistration: r.vehicleRegistration || r.vehicleNumber || DASH,
    emergencyContact: {
      name: r.emergencyContact?.name || DASH,
      phone: r.emergencyContact?.phone || DASH,
    },
    todayMetrics: {
      orders: metrics.orders ?? 0,
      delivered: metrics.delivered ?? 0,
      activeOrders: metrics.activeOrders ?? 0,
      todayEarnings: metrics.todayEarnings ?? 0,
      tipsEarnings: metrics.tipsEarnings ?? 0,
    },
  };
}

function timeLabel(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
}

/** Completed assignment (GET /deliveries/completed) -> history card. */
export function completedCard(assignment) {
  const orders = assignment.orders || [];
  return {
    id: assignment.assignmentNumber || assignment.assignmentCode || assignment.id,
    kitchen: assignment.kitchen?.name || 'Kitchen',
    ordersCount: orders.length,
    completedAt: timeLabel(assignment.completedAt || assignment.updatedAt),
    orderIds: orders.map((o) => o.orderNumber || o.orderId),
    earnings: assignment.totalEarnings ?? 0,
  };
}
