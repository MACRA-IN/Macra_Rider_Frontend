import { useCallback, useEffect, useState } from 'react';

import { ApiClient } from '@/services/apiClient';
import { completedCard } from '@/services/riderProfile';

/** The signed-in rider's completed assignments from the rider backend. */
export function useCompletedDeliveries() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async ({ forceRefresh = false } = {}) => {
    setLoading(true);
    setError('');
    try {
      const res = await ApiClient.deliveries.getCompleted({ forceRefresh });
      const list = Array.isArray(res) ? res : res?.items || [];
      setItems(list.map(completedCard));
    } catch (err) {
      setError(err?.message || 'Could not load completed deliveries.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(() => load({ forceRefresh: true }), [load]);

  useEffect(() => {
    load();
    if (typeof window !== 'undefined') {
      const onRefresh = () => {
        load({ forceRefresh: true });
      };
      window.addEventListener('macra:rider-refresh', onRefresh);
      return () => window.removeEventListener('macra:rider-refresh', onRefresh);
    }
  }, [load]);

  const deliveredOrders = items.reduce((sum, item) => sum + item.ordersCount, 0);
  const todayOrders = items
    .filter((item) => item.isToday)
    .reduce((sum, item) => sum + item.ordersCount, 0);
  return { items, loading, error, reload: refresh, refresh, deliveredOrders, todayOrders };
}
