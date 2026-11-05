/**
 * Macra Rider Official Mock Data (Bengaluru, India)
 * Sourced directly from Figma: Macra Rider Module
 */

export const mockRider = {
  id: 'MR-2048',
  name: 'Arjun Rao',
  initials: 'AR',
  phone: '+91 98765 43210',
  email: 'arjun.rao@rider.macra.in',
  vehicleType: 'scooter',
  vehicleModel: 'Honda Activa',
  vehicleRegistration: 'KA 03 MN 2048',
  serviceZone: 'Indiranagar',
  city: 'Bengaluru',
  rating: 4.96,
  totalDeliveries: 1420,
  status: 'online', // 'online' | 'offline'
  shiftDate: 'Tuesday, 10 Nov',
  shiftHours: '9:00 AM – 5:00 PM',
  emergencyContact: {
    name: 'Meera Rao',
    relationship: 'Spouse',
    phone: '+91 98450 11223',
  },
  todayMetrics: {
    orders: 8,
    delivered: 6,
    activeOrders: 2,
    todayEarnings: 780,
    tipsEarnings: 150,
  },
};

export const mockCompletedAssignments = [
  {
    id: 'A-071',
    kitchen: 'Daily Dose Kitchen',
    ordersCount: 2,
    completedAt: '11:35 AM',
    orderIds: ['#MR-1040', '#MR-1041'],
    earnings: 190,
  },
  {
    id: 'A-070',
    kitchen: 'Bowl & Co.',
    ordersCount: 2,
    completedAt: '10:25 AM',
    orderIds: ['#MR-1038', '#MR-1039'],
    earnings: 210,
  },
  {
    id: 'A-069',
    kitchen: 'Green Table Kitchen',
    ordersCount: 2,
    completedAt: '9:40 AM',
    orderIds: ['#MR-1036', '#MR-1037'],
    earnings: 180,
  },
];

