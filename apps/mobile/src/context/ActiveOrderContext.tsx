import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import { Alert } from 'react-native';
import { ActiveOrder, CreatedOrder, OrderHistoryItem, Store } from '../types';
import { api } from '../services/api';
import { translate } from '../i18n';
import { useAuth } from './AuthContext';

// Дані сіду київські, а геолокації в застосунку немає — беремо центр Києва
const WROCLAW_LAT = 51.1100;
const WROCLAW_LNG = 17.0320;

interface ActiveOrderContextType {
  activeOrder: ActiveOrder | null;
  activeOrders: ActiveOrder[];
  orderHistory: OrderHistoryItem[];
  isModalVisible: boolean;
  openModal: () => void;
  closeModal: () => void;
  stores: Store[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  reserveBag: (storeId: string, bagId: string) => Promise<CreatedOrder>;
  payOrder: (orderId: string) => Promise<boolean>;
  cancelOrder: (orderId: string) => Promise<boolean>;
  redeemOrder: () => Promise<boolean>;
  toggleFavorite: (storeId: string) => Promise<void>;
}

const ActiveOrderContext = createContext<ActiveOrderContextType | undefined>(undefined);

export const ActiveOrderProvider = ({ children }: { children: ReactNode }) => {
  const { token } = useAuth();

  const [activeOrders, setActiveOrders] = useState<ActiveOrder[]>([]);
  const [orderHistory, setOrderHistory] = useState<OrderHistoryItem[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Найновіше активне замовлення (API повертає найновіші першими)
  const activeOrder = activeOrders.length > 0 ? activeOrders[0] : null;

  const openModal = () => setIsModalVisible(true);
  const closeModal = () => setIsModalVisible(false);

  /** Завантажує заклади, активні замовлення та історію. */
  const loadAll = useCallback(async () => {
    const [storesData, activeData, historyData] = await Promise.all([
      api.getStores({ lat: WROCLAW_LAT, lng: WROCLAW_LNG }),
      api.getActiveOrders(),
      api.getOrderHistory(),
    ]);
    setStores(storesData);
    setActiveOrders(activeData);
    setOrderHistory(historyData);
  }, []);

  /** Перезавантаження після дій; помилки не кидає, а показує в стані error. */
  const refresh = useCallback(async () => {
    try {
      await loadAll();
      setError(null);
    } catch (e: any) {
      setError(e.message || translate('error.load'));
    }
  }, [loadAll]);

  // Після входу — завантажити дані, після виходу — очистити
  useEffect(() => {
    if (!token) {
      setStores([]);
      setActiveOrders([]);
      setOrderHistory([]);
      setIsModalVisible(false);
      setError(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      try {
        await loadAll();
        if (!cancelled) setError(null);
      } catch (e: any) {
        if (!cancelled) setError(e.message || translate('error.load'));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, loadAll]);

  const reserveBag = async (_storeId: string, bagId: string): Promise<CreatedOrder> => {
    try {
      const created = await api.createOrder(bagId, 1);
      await refresh();
      return created;
    } catch (e) {
      // Напр. «розпродано» — оновимо залишки перед показом помилки
      await refresh();
      throw e;
    }
  };

  // Спільна обгортка для pay / cancel / collect
  const runOrderAction = async (action: () => Promise<unknown>): Promise<boolean> => {
    try {
      await action();
      await refresh();
      return true;
    } catch (e: any) {
      Alert.alert(translate('common.error'), e.message || translate('error.action'));
      await refresh();
      return false;
    }
  };

  const payOrder = (orderId: string) => runOrderAction(() => api.payOrder(orderId, 'CARD'));

  const cancelOrder = (orderId: string) => runOrderAction(() => api.cancelOrder(orderId));

  /**
   * Видача замовлення (свайп). Список активних тут навмисно не перезавантажуємо:
   * після видачі замовлення зникає з активних, а модальне вікно ще показує екран «Смачного».
   * Модальне вікно викликає refresh() при закритті.
   */
  const redeemOrder = async (): Promise<boolean> => {
    if (!activeOrder) return false;
    try {
      await api.collectOrder(activeOrder.id);
      return true;
    } catch (e: any) {
      Alert.alert(translate('error.collectTitle'), e.message || translate('error.collect'));
      return false;
    }
  };

  const toggleFavorite = async (storeId: string) => {
    const store = stores.find((s) => s.id === storeId);
    if (!store) return;
    const wasFavorite = !!store.isFavorite;

    const setFlag = (value: boolean) =>
      setStores((prev) => prev.map((s) => (s.id === storeId ? { ...s, isFavorite: value } : s)));

    setFlag(!wasFavorite); // одразу оновлюємо UI
    try {
      if (wasFavorite) await api.removeFavorite(storeId);
      else await api.addFavorite(storeId);
    } catch (e: any) {
      setFlag(wasFavorite); // відкат
      Alert.alert(translate('common.error'), e.message || translate('error.favourite'));
    }
  };

  return (
    <ActiveOrderContext.Provider
      value={{
        activeOrder,
        activeOrders,
        orderHistory,
        isModalVisible,
        openModal,
        closeModal,
        stores,
        isLoading,
        error,
        refresh,
        reserveBag,
        payOrder,
        cancelOrder,
        redeemOrder,
        toggleFavorite,
      }}
    >
      {children}
    </ActiveOrderContext.Provider>
  );
};

export const useActiveOrder = () => {
  const context = useContext(ActiveOrderContext);
  if (!context) {
    throw new Error('useActiveOrder must be used within an ActiveOrderProvider');
  }
  return context;
};
