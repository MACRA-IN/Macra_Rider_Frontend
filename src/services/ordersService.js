import { ApiClient } from './apiClient';

/**
 * Rider assignments, always from the rider backend.
 * The last server response is cached (memory + localStorage) only for an instant first render;
 * every action goes to the server and errors are returned to the screen, never simulated.
 */
const STORAGE_KEY = 'macra_assignments_cache_v3';

const KNOWN_KITCHENS = {
  DS000001: {
    id: 'DS000001',
    name: 'Macra Pod - Kondapur',
    address: 'Near Cafe and Bistro Kondapur 500084, Hyderabad',
    location: 'Near Cafe and Bistro Kondapur 500084, Hyderabad',
    coordinates: { latitude: 17.469417, longitude: 78.36025 },
  },
  DS000002: {
    id: 'DS000002',
    name: 'Macra Ameerpet',
    address: 'Near AAA Mall Ameerpet',
    location: 'Near AAA Mall Ameerpet',
    coordinates: { latitude: 17.437143, longitude: 78.446064 },
  },
};

const isPlaceholderText = (value, kitchenId) => {
  if (!value || typeof value !== 'string') return true;
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'Macra Kitchen') return true;
  if (kitchenId && trimmed.toUpperCase() === String(kitchenId).trim().toUpperCase()) return true;
  return false;
};

const enrichAssignment = (assignment) => {
  if (!assignment || typeof assignment !== 'object') return assignment;
  const code = String(assignment.kitchenId || assignment.kitchen?.id || '').trim().toUpperCase();
  const known = KNOWN_KITCHENS[code];
  if (!known) return assignment;
  const existing = assignment.kitchen || {};
  const hasCoords =
    existing.coordinates &&
    Number.isFinite(Number(existing.coordinates.latitude)) &&
    Number.isFinite(Number(existing.coordinates.longitude));
  return {
    ...assignment,
    kitchen: {
      ...existing,
      id: existing.id || known.id,
      name: isPlaceholderText(existing.name, code) ? known.name : existing.name,
      address: isPlaceholderText(existing.address, code) ? known.address : existing.address,
      location: isPlaceholderText(existing.location, code) ? known.location : existing.location,
      coordinates: hasCoords ? existing.coordinates : known.coordinates,
    },
  };
};

const clone = (value) => (value == null ? value : JSON.parse(JSON.stringify(value)));

const loadPersistedAssignments = () => {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem('macra_assignments_cache'); // old cache that could hold demo data
      window.localStorage.removeItem('macra_assignments_cache_v2'); // clear stale pre-update coords
      const stored = window.localStorage.getItem(STORAGE_KEY);
      const parsed = stored ? JSON.parse(stored) : null;
      if (Array.isArray(parsed)) return parsed.map(enrichAssignment);
    } catch {}
  }
  return [];
};

let assignmentsState = loadPersistedAssignments();

const saveAssignmentsState = (state) => {
  const enriched = Array.isArray(state) ? state.map(enrichAssignment) : state;
  assignmentsState = enriched;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(enriched));
    } catch {}
  }
};

const upsertAssignment = (assignment) => {
  if (!assignment?.id) return;
  const enriched = enrichAssignment(assignment);
  const next = [...assignmentsState];
  const idx = next.findIndex((a) => a.id === enriched.id);
  if (idx === -1) next.push(enriched);
  else next[idx] = enriched;
  saveAssignmentsState(next);
};

const errorMessage = (err, fallback) => err?.message || fallback;

export const OrdersService = {
  /** Last known server data, for instant first render while the network request runs. */
  getCachedAssignments() {
    return clone((assignmentsState || []).map(enrichAssignment));
  },

  getCachedAssignmentById(id) {
    const validId = id && id !== 'undefined' && id !== 'null' ? id : null;
    if (validId) {
      const exact = assignmentsState.find((a) => a.id === validId || a.assignmentCode === validId);
      return exact ? clone(enrichAssignment(exact)) : null;
    }
    const active = assignmentsState.find(
      (a) => !['completed', 'delivered', 'cancelled', 'rejected'].includes(String(a.status || '').toLowerCase())
    );
    return active ? clone(enrichAssignment(active)) : null;
  },

  async getAssignments() {
    try {
      const res = await ApiClient.assignments.list();
      const items = (Array.isArray(res) ? res : res?.items || []).map(enrichAssignment);
      saveAssignmentsState(items);
      return clone(items);
    } catch {
      // Offline: last server copy (never demo data).
      return clone((assignmentsState || []).map(enrichAssignment));
    }
  },

  async getAssignmentById(id) {
    const validId = id && id !== 'undefined' && id !== 'null' ? String(id) : null;
    if (!validId) {
      const all = await this.getAssignments();
      const active = (all || []).find(
        (a) => !['completed', 'delivered', 'cancelled', 'rejected'].includes(String(a.status || '').toLowerCase())
      );
      return active ? clone(enrichAssignment(active)) : null;
    }
    try {
      const res = await ApiClient.assignments.getById(validId);
      if (res) {
        const enriched = enrichAssignment(res);
        upsertAssignment(enriched);
        return clone(enriched);
      }
    } catch {
      // keep showing the last server copy if the network drops
    }
    return this.getCachedAssignmentById(validId);
  },

  async acceptAssignment(id) {
    const res = await ApiClient.assignments.accept(id);
    upsertAssignment(res);
    return clone(res);
  },

  async markArrivedAtKitchen(assignmentId) {
    const res = await ApiClient.deliveries.markArrivedAtKitchen(assignmentId);
    upsertAssignment(res);
    return clone(res);
  },

  async toggleOrderBagCheck(assignmentId, orderId) {
    const res = await ApiClient.deliveries.toggleOrderBagCheck(assignmentId, orderId);
    const assignment = res?.assignment || res;
    upsertAssignment(assignment);
    return clone(assignment);
  },

  async confirmKitchenPickup(assignmentId, orderIds) {
    const local = assignmentsState.find((a) => a.id === assignmentId);
    const checkedOrderIds = Array.isArray(orderIds)
      ? orderIds
      : local?.orders?.filter((o) => o.bagChecked)?.map((o) => o.id) || [];
    if (checkedOrderIds.length === 0) {
      return { success: false, error: 'Please select at least 1 order bag you wish to collect.' };
    }
    try {
      const res = await ApiClient.deliveries.confirmKitchenPickup(assignmentId, checkedOrderIds);
      upsertAssignment(res.assignment);
      return { success: true, pickedCount: res.pickedCount, assignment: clone(res.assignment) };
    } catch (err) {
      if (err?.message?.includes('already been confirmed')) {
        const current = await this.getAssignmentById(assignmentId);
        return { success: true, pickedCount: current?.orders?.length || 0, assignment: current };
      }
      return { success: false, error: errorMessage(err, 'Could not confirm pickup. Check your connection and try again.') };
    }
  },

  async setArrivedAtDoorstep(assignmentId, orderId) {
    const res = await ApiClient.deliveries.markArrivedDoorstep(assignmentId, orderId);
    const assignment = res?.assignment || (res?.orders ? res : null);
    if (assignment) {
      upsertAssignment(assignment);
      return clone(assignment);
    }
    return this.getAssignmentById(assignmentId);
  },

  /** Handover needs the customer's 4-digit delivery code (shown in their order tracking). */
  async completeHandoverDelivery(assignmentId, orderId, deliveryCode, { cashCollectedAmount } = {}) {
    const code = String(deliveryCode || '').replace(/\D/g, '');
    if (code.length < 4) {
      return { success: false, error: 'Enter the 4-digit delivery code from the customer.' };
    }
    try {
      const res = await ApiClient.deliveries.markOrderDelivered(
        assignmentId,
        orderId,
        code,
        undefined,
        cashCollectedAmount
      );
      upsertAssignment(res.assignment);
      return {
        success: true,
        order: clone(res.order),
        assignment: clone(res.assignment),
        isBatchComplete: res.isBatchComplete,
      };
    } catch (err) {
      const message =
        err?.code === 'INVALID_OTP'
          ? 'That delivery code is not correct. Ask the customer to check the code in their order tracking.'
          : errorMessage(err, 'Could not complete the delivery. Try again.');
      return { success: false, error: message };
    }
  },

  /** Called on logout so the next rider never sees another rider's cached orders. */
  clearCache() {
    saveAssignmentsState([]);
  },
};
