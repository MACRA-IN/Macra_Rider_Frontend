import { initialAssignments } from './mockOrdersData';
import { ApiClient } from './apiClient';

const STORAGE_KEY = 'macra_assignments_cache';

const loadPersistedAssignments = () => {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}
  }
  return JSON.parse(JSON.stringify(initialAssignments));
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

export const OrdersService = {
  /**
   * Synchronous cached getters for 0ms instant first render on 3G/4G
   */
  getCachedAssignments() {
    return JSON.parse(JSON.stringify(assignmentsState));
  },

  getCachedAssignmentById(id) {
    if (!id && assignmentsState.length > 0) {
      return JSON.parse(JSON.stringify(assignmentsState[0]));
    }
    const found = assignmentsState.find((a) => a.id === id);
    return found ? JSON.parse(JSON.stringify(found)) : (assignmentsState[0] ? JSON.parse(JSON.stringify(assignmentsState[0])) : null);
  },

  async getAssignments() {
    try {
      const res = await ApiClient.assignments.list();
      if (res && res.items && res.items.length > 0) {
        saveAssignmentsState(res.items);
        return JSON.parse(JSON.stringify(res.items));
      }
    } catch {
      // Fallback to local state if backend is offline or slow
    }
    return JSON.parse(JSON.stringify(assignmentsState));
  },

  async getAssignmentById(id) {
    try {
      const res = await ApiClient.assignments.getById(id);
      if (res) {
        const idx = assignmentsState.findIndex((a) => a.id === id);
        if (idx !== -1) {
          assignmentsState[idx] = res;
        } else {
          assignmentsState.push(res);
        }
        saveAssignmentsState(assignmentsState);
        return JSON.parse(JSON.stringify(res));
      }
    } catch {
      // Fallback
    }
    const found = assignmentsState.find((a) => a.id === id);
    return found ? JSON.parse(JSON.stringify(found)) : (assignmentsState[0] ? JSON.parse(JSON.stringify(assignmentsState[0])) : null);
  },

  async acceptAssignment(id) {
    try {
      const res = await ApiClient.assignments.accept(id);
      if (res) {
        const idx = assignmentsState.findIndex((a) => a.id === id);
        if (idx !== -1) assignmentsState[idx] = res;
        saveAssignmentsState(assignmentsState);
        return JSON.parse(JSON.stringify(res));
      }
    } catch {
      // Fallback
    }

    const assignment = assignmentsState.find((a) => a.id === id);
    if (assignment) {
      assignment.status = 'accepted';
      assignment.orders.forEach((o) => {
        if (o.status === 'assigned') {
          o.status = 'ready';
        }
      });
      saveAssignmentsState(assignmentsState);
    }
    return assignment ? JSON.parse(JSON.stringify(assignment)) : null;
  },

  async markArrivedAtKitchen(assignmentId) {
    try {
      const res = await ApiClient.deliveries.markArrivedAtKitchen(assignmentId);
      if (res) {
        const idx = assignmentsState.findIndex((a) => a.id === assignmentId);
        if (idx !== -1) assignmentsState[idx] = res;
        saveAssignmentsState(assignmentsState);
        return JSON.parse(JSON.stringify(res));
      }
    } catch {
      // Fallback
    }

    const assignment = assignmentsState.find((a) => a.id === assignmentId);
    if (assignment) {
      assignment.status = 'arrived_at_kitchen';
      assignment.arrivedAtKitchenAt = new Date().toISOString();
      saveAssignmentsState(assignmentsState);
    }
    return assignment ? JSON.parse(JSON.stringify(assignment)) : null;
  },

  async toggleOrderBagCheck(assignmentId, orderId) {
    // 1. Instantly update in-memory assignment state for 0ms lag
    const assignment = assignmentsState.find((a) => a.id === assignmentId);
    if (assignment) {
      const order = assignment.orders.find((o) => o.id === orderId);
      if (order) {
        order.bagChecked = !order.bagChecked;
        saveAssignmentsState(assignmentsState);
      }
    }

    try {
      const res = await ApiClient.deliveries.toggleOrderBagCheck(assignmentId, orderId);
      if (res) {
        const idx = assignmentsState.findIndex((a) => a.id === assignmentId);
        if (idx !== -1) assignmentsState[idx] = res;
        saveAssignmentsState(assignmentsState);
        return JSON.parse(JSON.stringify(res));
      }
    } catch {
      // Fallback
    }

    return assignment ? JSON.parse(JSON.stringify(assignment)) : null;
  },

  async confirmKitchenPickup(assignmentId) {
    const localAssignment = assignmentsState.find((a) => a.id === assignmentId);
    const checkedOrderIds = localAssignment?.orders
      ?.filter((o) => o.bagChecked)
      ?.map((o) => o.id) || [];

    try {
      const res = await ApiClient.deliveries.confirmKitchenPickup(assignmentId, checkedOrderIds);
      if (res && res.success) {
        const idx = assignmentsState.findIndex((a) => a.id === assignmentId);
        if (idx !== -1) assignmentsState[idx] = res.assignment;
        saveAssignmentsState(assignmentsState);
        return {
          success: true,
          pickedCount: res.pickedCount,
          assignment: JSON.parse(JSON.stringify(res.assignment)),
        };
      }
    } catch (err) {
      if (err.message && err.message.includes('select at least 1 order bag')) {
        return { success: false, error: err.message };
      }
      if (err.message && err.message.includes('already been confirmed')) {
        const current = await this.getAssignmentById(assignmentId);
        return {
          success: true,
          pickedCount: current?.orders?.length || 2,
          assignment: current,
        };
      }
      // Network/offline fallback below
    }

    const assignment = assignmentsState.find((a) => a.id === assignmentId);
    if (!assignment) return { success: false, error: 'Assignment not found' };

    const selectedOrders = assignment.orders.filter((o) => o.bagChecked);
    if (selectedOrders.length === 0) {
      return {
        success: false,
        error: 'Please select at least 1 order bag you wish to collect.',
      };
    }

    assignment.status = 'ongoing';
    assignment.pickedUpAt = '12:34 PM';

    selectedOrders.forEach((o) => {
      o.status = 'ongoing';
    });
    saveAssignmentsState(assignmentsState);

    return {
      success: true,
      pickedCount: selectedOrders.length,
      assignment: JSON.parse(JSON.stringify(assignment)),
    };
  },

  async setArrivedAtDoorstep(assignmentId, orderId) {
    try {
      const res = await ApiClient.deliveries.markArrivedDoorstep(assignmentId, orderId);
      if (res && res.assignment) {
        const idx = assignmentsState.findIndex((a) => a.id === assignmentId);
        if (idx !== -1) assignmentsState[idx] = res.assignment;
        saveAssignmentsState(assignmentsState);
        return JSON.parse(JSON.stringify(res.assignment));
      }
    } catch {
      // Fallback
    }

    const assignment = assignmentsState.find((a) => a.id === assignmentId);
    if (!assignment) return null;

    const order = assignment.orders.find((o) => o.id === orderId);
    if (order) {
      order.status = 'at_doorstep';
      saveAssignmentsState(assignmentsState);
    }
    return JSON.parse(JSON.stringify(assignment));
  },

  async completeHandoverDelivery(assignmentId, orderId) {
    try {
      const res = await ApiClient.deliveries.markOrderDelivered(assignmentId, orderId);
      if (res && res.success) {
        const idx = assignmentsState.findIndex((a) => a.id === assignmentId);
        if (idx !== -1) assignmentsState[idx] = res.assignment;
        saveAssignmentsState(assignmentsState);
        return {
          success: true,
          order: JSON.parse(JSON.stringify(res.order)),
          assignment: JSON.parse(JSON.stringify(res.assignment)),
          isBatchComplete: res.isBatchComplete,
        };
      }
    } catch {
      // Fallback
    }

    const assignment = assignmentsState.find((a) => a.id === assignmentId);
    if (!assignment) return { success: false, error: 'Assignment not found' };

    const order = assignment.orders.find((o) => o.id === orderId);
    if (!order) return { success: false, error: 'Order not found' };

    order.status = 'delivered';
    order.deliveredAt = '12:43 PM';

    const allPickedDelivered = assignment.orders
      .filter((o) => o.bagChecked || o.status === 'delivered')
      .every((o) => o.status === 'delivered');

    if (allPickedDelivered) {
      assignment.status = 'completed';
      assignment.completedAt = '12:56 PM';
    }
    saveAssignmentsState(assignmentsState);

    return {
      success: true,
      order: JSON.parse(JSON.stringify(order)),
      assignment: JSON.parse(JSON.stringify(assignment)),
      isBatchComplete: allPickedDelivered,
    };
  },

  resetMockState() {
    saveAssignmentsState(JSON.parse(JSON.stringify(initialAssignments)));
  },
};
