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
    distanceKm: 1.2,
    etaMinutes: 4,
    routeVia: 'via SP Road / Begumpet Main Rd',
    kitchen: {
      id: 'k-green-table',
      name: 'Green Table Kitchen',
      location: 'Near Begumpet Metro Station',
      address: 'Near Begumpet Metro Station (Exit Gate 2, Beside Main Road), Begumpet, Hyderabad 500016',
      phone: '040 4123 8920',
      leadName: 'Priya',
      instructions: 'Located on the near side of Begumpet Metro Station. Collect both #MR-1042 and #MR-1043 before leaving.',
      coordinates: {
        latitude: 17.4378,
        longitude: 78.4586,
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
          address: 'Flat 302, Green Meadows, Prakash Nagar, Near Begumpet Metro, Hyderabad 500016',
          shortAddress: 'Prakash Nagar, Begumpet',
          instructions: 'Please use the main entrance beside the pharmacy. Ring the bell on arrival.',
          coordinates: {
            latitude: 17.4485,
            longitude: 78.4665,
          },
        },
        items: [
          { name: 'Paneer grain bowl', quantity: 1, price: 299 },
          { name: 'Mint lime cooler', quantity: 1, price: 130 },
        ],
        dueTime: '12:50 PM',
        etaMinutes: 8,
        distanceKm: 1.4,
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
          address: 'House 14, Mayur Marg, Begumpet, Hyderabad 500016',
          shortAddress: 'Mayur Marg, Begumpet',
          instructions: 'Leave at security gate if intercom does not respond.',
          coordinates: {
            latitude: 17.4542,
            longitude: 78.4505,
          },
        },
        items: [
          { name: 'Grilled chicken bowl', quantity: 1, price: 399 },
          { name: 'Hummus & pita', quantity: 1, price: 150 },
        ],
        dueTime: '1:02 PM',
        etaMinutes: 12,
        distanceKm: 2.1,
      },
    ],
  },
];
