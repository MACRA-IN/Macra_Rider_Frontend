/**
 * Chat Mock Data from Figma Screen 10 (Customer Communication)
 */

export const mockConversationsData = [
  {
    id: 'conv-ananya',
    orderId: 'ord-1042',
    orderNumber: '#MR-1042',
    recipientName: 'Ananya Sharma',
    recipientInitials: 'AS',
    recipientPhone: '+91 98112 34567',
    orderContext: '#MR-1042 · Delivery in progress',
    chatDate: 'Today · Tue, 10 Nov',
    quickReplies: [
      'I’m at your doorstep',
      'Arriving in 2 minutes',
      'Please open the main gate',
    ],
    messages: [
      {
        id: 'msg-1',
        sender: 'rider',
        text: 'Hi Ananya, I’ve picked up your order from Green Table. I’ll be there in about 8 minutes.',
        timestamp: '12:36 PM',
        status: 'read',
      },
      {
        id: 'msg-2',
        sender: 'customer',
        text: 'Thank you! Please use the main entrance beside the pharmacy.',
        timestamp: '12:37 PM',
        status: 'received',
      },
      {
        id: 'msg-3',
        sender: 'rider',
        text: 'Got it. Apartment 203, Maple Residences, correct?',
        timestamp: '12:38 PM',
        status: 'read',
      },
      {
        id: 'msg-4',
        sender: 'customer',
        text: 'Yes, that’s right. Please ring the bell when you arrive.',
        timestamp: '12:38 PM',
        status: 'received',
      },
    ],
  },
  {
    id: 'conv-rahul',
    orderId: 'ord-1043',
    orderNumber: '#MR-1043',
    recipientName: 'Rahul Mehta',
    recipientInitials: 'RM',
    recipientPhone: '+91 99201 98765',
    orderContext: '#MR-1043 · Next stop in A-072',
    chatDate: 'Today · Tue, 10 Nov',
    quickReplies: [
      'I will reach in 10 minutes',
      'Waiting downstairs',
    ],
    messages: [
      {
        id: 'msg-5',
        sender: 'rider',
        text: 'Hello Rahul, I am completing stop 1 and will head to HAL 2nd Stage right after.',
        timestamp: '12:40 PM',
        status: 'delivered',
      },
    ],
  },
];

