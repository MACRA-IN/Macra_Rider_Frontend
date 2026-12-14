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

function istDateKey(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date);
}

function completedTimestampInfo(value) {
  if (!value) return { label: '', isToday: false };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { label: String(value), isToday: false };
  const timeStr = date.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  const key = istDateKey(date);
  const now = new Date();
  const todayKey = istDateKey(now);
  const yesterdayKey = istDateKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  if (key && key === todayKey) {
    return { label: `Today, ${timeStr}`, isToday: true };
  }
  if (key && key === yesterdayKey) {
    return { label: `Yesterday, ${timeStr}`, isToday: false };
  }
  const dateStr = date.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
  });
  return { label: `${dateStr}, ${timeStr}`, isToday: false };
}

function formatMoney(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '0';
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

/** Completed assignment (GET /deliveries/completed) -> history card. */
export function completedCard(assignment) {
  const orders = (assignment.orders || []).filter(
    (o) => String(o?.status || '').toLowerCase() !== 'cancelled'
  );
  const completedSource =
    assignment.completedAt ||
    orders.find((o) => o?.deliveredAt)?.deliveredAt ||
    assignment.updatedAt;
  const { label: completedAt, isToday } = completedTimestampInfo(completedSource);
  const customerNames = [
    ...new Set(orders.map((o) => o?.customer?.name?.trim()).filter(Boolean)),
  ];
  let collectedAmount = 0;
  let orderAmount = 0;
  let isCodOrder = false;
  for (const o of orders) {
    const p = o?.payment || {};
    if (String(p.method || '').toLowerCase() === 'cod') isCodOrder = true;
    const total = Number(p.amount ?? p.amountToCollect ?? 0);
    if (Number.isFinite(total)) orderAmount += total;
    const paid = Number(p.collectedAmount ?? (p.collected ? total : 0));
    if (Number.isFinite(paid)) collectedAmount += paid;
  }
  const earnings = Number(assignment.totalEarnings ?? 0) || 0;
  let paymentLabel = '';
  if (collectedAmount > 0) {
    paymentLabel = `₹${formatMoney(collectedAmount)} ${isCodOrder ? 'collected in cash' : 'collected'}`;
  } else if (orderAmount > 0) {
    paymentLabel = `Order value ₹${formatMoney(orderAmount)}`;
  }
  return {
    id: assignment.assignmentNumber || assignment.assignmentCode || assignment.id,
    kitchen: assignment.kitchen?.name || 'Kitchen',
    ordersCount: orders.length,
    completedAt,
    isToday,
    orderIds: orders.map((o) => o.orderNumber || o.orderId).filter(Boolean),
    customerNames,
    earnings,
    collectedAmount,
    orderAmount,
    paymentLabel,
  };
}
