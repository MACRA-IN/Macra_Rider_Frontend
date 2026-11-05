import { initialAssignments } from './mockOrdersData';

let assignmentsState = JSON.parse(JSON.stringify(initialAssignments));

export const OrdersService = {
  async getAssignments() {
    return JSON.parse(JSON.stringify(assignmentsState));
  },

  async getAssignmentById(id) {
    const found = assignmentsState.find((a) => a.id === id);
    return found ? JSON.parse(JSON.stringify(found)) : null;
  },

  async acceptAssignment(id) {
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

  async toggleOrderBagCheck(assignmentId, orderId) {
    const assignment = assignmentsState.find((a) => a.id === assignmentId);
    if (!assignment) return null;

    const order = assignment.orders.find((o) => o.id === orderId);
    if (order) {
      order.bagChecked = !order.bagChecked;
    }
    return JSON.parse(JSON.stringify(assignment));
  },

  // Point 6: Picking up orders is purely the Rider's choice (pick 1 or pick 2)
  async confirmKitchenPickup(assignmentId) {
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

    // Mark ONLY the orders the Rider chose to pick up as ongoing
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
    const assignment = assignmentsState.find((a) => a.id === assignmentId);
    if (!assignment) return null;

    const order = assignment.orders.find((o) => o.id === orderId);
    if (order) {
      order.status = 'at_doorstep';
    }
    return JSON.parse(JSON.stringify(assignment));
  },

  // Point 7: Handover completed by real physical checking without customer OTP
  async completeHandoverDelivery(assignmentId, orderId) {
    const assignment = assignmentsState.find((a) => a.id === assignmentId);
    if (!assignment) return { success: false, error: 'Assignment not found' };

    const order = assignment.orders.find((o) => o.id === orderId);
    if (!order) return { success: false, error: 'Order not found' };

    order.status = 'delivered';
    order.deliveredAt = '12:43 PM';

    // Check if all onboard orders are now delivered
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
