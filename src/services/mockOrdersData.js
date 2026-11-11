/**
 * Batched Assignment & Orders Mock Data
 * Direct reproduction of Figma Screens 04 - 11
 */

export const initialAssignments = [
  {
    id: 'A-072',
    assignmentNumber: 'ASSIGNMENT A-072',
    status: 'assigned', // 'assigned' | 'accepted' | 'ongoing' | 'completed'
    isBatched: true,
    totalEarnings: 240, // ₹
    pickupDeadline: '12:35 PM',
    distanceKm: 1.8,
    etaMinutes: 6,
    routeVia: 'via 12th Main',
    kitchen: {
      id: 'k-green-table',
      name: 'Green Table Kitchen',
      location: '12th Main, Indiranagar',
      address: '48, 12th Main Road, Indiranagar, Bengaluru 560038',
      phone: '080 4123 8920',
      leadName: 'Priya',
      instructions: 'Use the side entrance. Collect both #MR-1042 and #MR-1043 before leaving.',
      coordinates: {
        latitude: 12.9784,
        longitude: 77.6408,
      },
    },
    orders: [
      {
        id: 'ord-1042',
        orderNumber: '#MR-1042',
        stopSequence: 1,
        status: 'assigned', // 'assigned' | 'ready' | 'picked_up' | 'ongoing' | 'at_doorstep' | 'delivered'
        bagChecked: false,
        deliveryOtp: '638204',
        payment: {
          method: 'paid_online',
          amount: 429, // ₹
          status: '₹429 paid online · Nothing to collect',
        },
        customer: {
          name: 'Ananya Sharma',
          initials: 'AS',
          phone: '+91 98112 34567',
          address: '203, Maple Residences, 100 Feet Road, Indiranagar, Bengaluru 560038',
          shortAddress: '203, Maple Residences, Indiranagar',
          instructions: 'Please use the main entrance beside the pharmacy. Ring the bell on arrival.',
          coordinates: {
            latitude: 12.9716,
            longitude: 77.6412,
          },
        },
        items: [
          { name: 'Paneer grain bowl', quantity: 1, price: 299 },
          { name: 'Mint lime cooler', quantity: 1, price: 130 },
        ],
        dueTime: '12:50 PM',
        etaMinutes: 8,
        distanceKm: 2.4,
      },
      {
        id: 'ord-1043',
        orderNumber: '#MR-1043',
        stopSequence: 2,
        status: 'assigned',
        bagChecked: false,
        deliveryOtp: '482916',
        payment: {
          method: 'paid_online',
          amount: 549, // ₹
          status: '₹549 paid online · Nothing to collect',
        },
        customer: {
          name: 'Rahul Mehta',
          initials: 'RM',
          phone: '+91 99201 98765',
          address: '12, 4th Main, HAL 2nd Stage, Bengaluru 560008',
          shortAddress: 'HAL 2nd Stage',
          instructions: 'Leave at security gate if intercom does not respond.',
          coordinates: {
            latitude: 12.9642,
            longitude: 77.6481,
          },
        },
        items: [
          { name: 'Grilled chicken bowl', quantity: 1, price: 399 },
          { name: 'Hummus & pita', quantity: 1, price: 150 },
        ],
        dueTime: '1:02 PM',
        etaMinutes: 14,
        distanceKm: 4.1,
      },
    ],
  },
];

