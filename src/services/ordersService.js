import { ApiClient } from './apiClient';

/**
 * Rider assignments, always from the rider backend.
 * The last server response is cached (memory + localStorage) only for an instant first render;
 * every action goes to the server and errors are returned to the screen, never simulated.
 */
const STORAGE_KEY = 'macra_assignments_cache_v2';

const clone = (value) => (value == null ? value : JSON.parse(JSON.stringify(value)));

const loadPersistedAssignments = () => {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem('macra_assignments_cache'); // old cache that could hold demo data
      const stored = window.localStorage.getItem(STORAGE_KEY);
      const parsed = stored ? JSON.parse(stored) : null;
      if (Array.isArray(parsed)) return parsed;
    } catch {}
  }
  return [];
};

let assignmentsState = loadPersistedAssignments();

const saveAssignmentsState = (state) => {
  assignmentsState = state;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }
};

const upsertAssignment = (assignment) => {
  if (!assignment?.id) return;
  const next = [...assignmentsState];
  const idx = next.findIndex((a) => a.id === assignment.id);
  if (idx === -1) next.push(assignment);
  else next[idx] = assignment;
  saveAssignmentsState(next);
};

const errorMessage = (err, fallback) => err?.message || fallback;

export const OrdersService = {
  /** Last known server data, for instant first render while the network request runs. */
  getCachedAssignments() {
    return clone(assignmentsState);
  },

  getCachedAssignmentById(id) {
    const found = id ? assignmentsState.find((a) => a.id === id) : assignmentsState[0];
    return found ? clone(found) : null;
  },

  async getAssignments() {
    try {
      const res = await ApiClient.assignments.list();
      const items = Array.isArray(res) ? res : res?.items || [];
      saveAssignmentsState(items);
      return clone(items);
    } catch {
      // Offline: last server copy (never demo data).
      return clone(assignmentsState);
    }
  },

  async getAssignmentById(id) {
    try {
      const res = await ApiClient.assignments.getById(id);
      if (res) {
        upsertAssignment(res);
        return clone(res);
      }
    } catch {
      // keep showing the last server copy if the network drops
    }
    return this.getCachedAssignmentById(id);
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
  async completeHandoverDelivery(assignmentId, orderId, deliveryCode) {
    const code = String(deliveryCode || '').replace(/\D/g, '');
    if (code.length < 4) {
      return { success: false, error: 'Enter the 4-digit delivery code from the customer.' };
    }
    try {
      const res = await ApiClient.deliveries.markOrderDelivered(assignmentId, orderId, code);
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
