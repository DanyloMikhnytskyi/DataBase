import {
  Store,
  ActiveOrder,
  StoreCategory,
  AuthResponse,
  AuthUser,
  CreatedOrder,
  OrderStatusResult,
  OrderHistoryItem,
  FavoriteItem,
  PaymentMethod,
} from '../types';
import { translate } from '../i18n';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

// Токен JWT зберігається лише в пам'яті: після перезапуску застосунку треба увійти знову
let authToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

export const getAuthToken = () => authToken;

/** '/stores/x.png' -> `${API_BASE_URL}/stores/x.png`; http(s) URL без змін; порожнє -> null */
export function resolveAssetUrl(url?: string | null): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE_URL.replace(/\/+$/, '')}/${url.replace(/^\/+/, '')}`;
}

/**
 * Універсальний запит. Успіх: { success: true, data }, помилка: { success: false, error }.
 */
async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new Error(translate('error.network'));
  }

  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.success === false) {
    throw new Error((json && json.error) || translate('error.server', { status: res.status }));
  }
  return json.data as T;
}

export interface FetchStoresParams {
  lat?: number;
  lng?: number;
  radius?: number;
  category?: StoreCategory;
  availableOnly?: boolean;
}

export const api = {
  // ---- Авторизація ----
  login(email: string, password: string) {
    return request<AuthResponse>('/api/auth/login', { method: 'POST', body: { email, password } });
  },

  register(email: string, password: string, name: string) {
    return request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: { email, password, name },
    });
  },

  me() {
    return request<AuthUser>('/api/auth/me');
  },

  // ---- Заклади ----
  getStores(params: FetchStoresParams = {}) {
    const query = new URLSearchParams();
    if (params.lat !== undefined) query.set('lat', params.lat.toString());
    if (params.lng !== undefined) query.set('lng', params.lng.toString());
    if (params.radius !== undefined) query.set('radius', params.radius.toString());
    if (params.category) query.set('category', params.category);
    if (params.availableOnly) query.set('availableOnly', 'true');
    return request<Store[]>(`/api/stores?${query.toString()}`);
  },

  // ---- Замовлення ----
  createOrder(bagId: string, quantity = 1) {
    return request<CreatedOrder>('/api/orders', { method: 'POST', body: { bagId, quantity } });
  },

  getActiveOrders() {
    return request<ActiveOrder[]>('/api/orders/active');
  },

  getOrderHistory() {
    return request<OrderHistoryItem[]>('/api/orders');
  },

  payOrder(id: string, method: PaymentMethod = 'CARD') {
    return request<OrderStatusResult>(`/api/orders/${id}/pay`, { method: 'POST', body: { method } });
  },

  cancelOrder(id: string) {
    return request<OrderStatusResult>(`/api/orders/${id}/cancel`, { method: 'POST' });
  },

  collectOrder(id: string) {
    return request<OrderStatusResult>(`/api/orders/${id}/collect`, { method: 'POST' });
  },

  // ---- Обрані заклади ----
  getFavorites() {
    return request<FavoriteItem[]>('/api/favorites');
  },

  addFavorite(storeId: string) {
    return request<unknown>('/api/favorites', { method: 'POST', body: { storeId } });
  },

  removeFavorite(storeId: string) {
    return request<unknown>(`/api/favorites/${storeId}`, { method: 'DELETE' });
  },
};
