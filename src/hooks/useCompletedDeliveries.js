import { useCallback, useEffect, useState } from 'react';

import { ApiClient } from '@/services/apiClient';
import { completedCard } from '@/services/riderProfile';

/** The signed-in rider's completed assignments from the rider backend. */
export function useCompletedDeliveries() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await ApiClient.deliveries.getCompleted();
      const list = Array.isArray(res) ? res : res?.items || [];
      setItems(list.map(completedCard));
    } catch (err) {
      setError(err?.message || 'Could not load completed deliveries.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const deliveredOrders = items.reduce((sum, item) => sum + item.ordersCount, 0);
  return { items, loading, error, reload: load, refresh: load, deliveredOrders };
}
