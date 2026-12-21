import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { CollectOrderSheet } from '../components/CollectOrderSheet';
import type { ActiveOrder, OrderStatusResult } from '../types';
import { useActiveOrder } from './ActiveOrderContext';
import { useAuth } from './AuthContext';

/**
 * Шторка видачі живе в корені застосунку, над навігатором, тому:
 *  - відкривається поверх будь-якого екрана (профіль лишається на місці);
 *  - після успішного свайпу екран «Your order» відкривається ПІД нею,
 *    і коли шторку закривають, користувач уже бачить видане замовлення.
 */
interface CollectContextType {
  openCollect: (order: ActiveOrder) => void;
  /** Замовлення з урахуванням щойно підтвердженої видачі (до того, як refresh() оновить контекст). */
  withCollected: (order: ActiveOrder) => ActiveOrder;
}

const CollectContext = createContext<CollectContextType | null>(null);

export function CollectProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { token } = useAuth();
  const { activeOrders, orderHistory, refresh } = useActiveOrder();

  const [opened, setOpened] = useState<ActiveOrder | null>(null);
  const [flipped, setFlipped] = useState<{ id: string; collectedAt: string } | null>(null);

  const find = (id: string) => activeOrders.find((o) => o.id === id) ?? orderHistory.find((o) => o.id === id);

  // Сервер уже підтвердив видачу у списках — локальна позначка більше не потрібна.
  // Інакше після скидання демо-замовлення (новий вхід) воно й далі виглядало б виданим.
  const confirmedByServer = !!flipped && find(flipped.id)?.status === 'COLLECTED';
  useEffect(() => {
    if (confirmedByServer) setFlipped(null);
  }, [confirmedByServer]);
  useEffect(() => {
    setOpened(null);
    setFlipped(null);
  }, [token]);

  const openCollect = useCallback((order: ActiveOrder) => setOpened((prev) => prev ?? order), []);
  const withCollected = useCallback(
    (order: ActiveOrder): ActiveOrder =>
      flipped?.id === order.id && order.status !== 'COLLECTED'
        ? { ...order, status: 'COLLECTED', collectedAt: flipped.collectedAt }
        : order,
    [flipped]
  );

  const onCollected = (result: OrderStatusResult) => {
    setFlipped({ id: result.id, collectedAt: result.collectedAt ?? new Date().toISOString() });
    // Під темним шаром шторки; якщо шторку відкрито із самого екрана замовлення, він просто оновиться
    if (pathname !== `/order/${result.id}`) {
      router.push({ pathname: '/order/[id]', params: { id: result.id, via: 'collect' } });
    }
    void refresh();
  };
  const onClosed = () => {
    setOpened(null);
    if (flipped) void refresh(); // перший refresh міг не вдатися
  };

  const value = useMemo(() => ({ openCollect, withCollected }), [openCollect, withCollected]);

  return (
    <CollectContext.Provider value={value}>
      <View style={styles.root}>
        {children}
        {opened && (
          <CollectOrderSheet
            order={find(opened.id) ?? opened}
            onCollected={onCollected}
            onCollectFailed={() => void refresh()}
            onClosed={onClosed}
          />
        )}
      </View>
    </CollectContext.Provider>
  );
}

export function useCollect(): CollectContextType {
  const c = useContext(CollectContext);
  if (!c) throw new Error('useCollect must be used inside CollectProvider');
  return c;
}

const styles = StyleSheet.create({ root: { flex: 1 } });
