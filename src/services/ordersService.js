import { initialAssignments } from './mockOrdersData';
import { ApiClient } from './apiClient';

let assignmentsState = JSON.parse(JSON.stringify(initialAssignments));

export const OrdersService = {
  async getAssignments() {
    try {
      const res = await ApiClient.assignments.list();
      if (res && res.items && res.items.length > 0) {
        assignmentsState = res.items;
        return JSON.parse(JSON.stringify(res.items));
      }
    } catch {
      // Fallback to local state if backend is offline
    }
    return JSON.parse(JSON.stringify(assignmentsState));
  },

  async getAssignmentById(id) {
    try {
      const res = await ApiClient.assignments.getById(id);
      if (res) return JSON.parse(JSON.stringify(res));
    } catch {
      // Fallback
    }
    const found = assignmentsState.find((a) => a.id === id);
    return found ? JSON.parse(JSON.stringify(found)) : null;
  },

  async acceptAssignment(id) {
    try {
      const res = await ApiClient.assignments.accept(id);
      if (res) {
        const idx = assignmentsState.findIndex((a) => a.id === id);
        if (idx !== -1) assignmentsState[idx] = res;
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
    }
    return assignment ? JSON.parse(JSON.stringify(assignment)) : null;
  },

  async markArrivedAtKitchen(assignmentId) {
    try {
      const res = await ApiClient.deliveries.markArrivedAtKitchen(assignmentId);
      if (res) {
        const idx = assignmentsState.findIndex((a) => a.id === assignmentId);
        if (idx !== -1) assignmentsState[idx] = res;
        return JSON.parse(JSON.stringify(res));
      }
    } catch {
      // Fallback
    }

    const assignment = assignmentsState.find((a) => a.id === assignmentId);
    if (assignment) {
      assignment.status = 'arrived_at_kitchen';
      assignment.arrivedAtKitchenAt = new Date().toISOString();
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
      }
    }

    try {
      const res = await ApiClient.deliveries.toggleOrderBagCheck(assignmentId, orderId);
      if (res) {
        const idx = assignmentsState.findIndex((a) => a.id === assignmentId);
        if (idx !== -1) assignmentsState[idx] = res;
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
    }
    return JSON.parse(JSON.stringify(assignment));
  },

  async completeHandoverDelivery(assignmentId, orderId) {
    try {
      const res = await ApiClient.deliveries.markOrderDelivered(assignmentId, orderId);
      if (res && res.success) {
        const idx = assignmentsState.findIndex((a) => a.id === assignmentId);
        if (idx !== -1) assignmentsState[idx] = res.assignment;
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

    return {
      success: true,
      order: JSON.parse(JSON.stringify(order)),
      assignment: JSON.parse(JSON.stringify(assignment)),
      isBatchComplete: allPickedDelivered,
    };
  },

  resetMockState() {
    assignmentsState = JSON.parse(JSON.stringify(initialAssignments));
  },
};
