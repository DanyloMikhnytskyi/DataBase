// Рівно 4 категорії, як у базі даних (enum StoreCategory)
export type StoreCategory = 'BAKERY' | 'RESTAURANT' | 'SUPERMARKET' | 'CAFE';

export type OrderStatus = 'RESERVED' | 'PAID' | 'COLLECTED' | 'CANCELLED';

export interface SurpriseBag {
  id: string;
  storeId?: string;
  title: string;
  description: string | null;
  originalPrice: number;
  discountedPrice: number;
  quantityAvailable: number;
  pickupStartTime: string;
  pickupEndTime: string;
  isActive: boolean;
  category?: StoreCategory;
}

export interface Store {
  id: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  address: string;
  latitude: number;
  longitude: number;
  rating: number;
  category: StoreCategory;
  distanceKm?: number | null;
  totalBagsAvailable?: number;
  surpriseBags: SurpriseBag[];
  isFavorite?: boolean;
}

export interface ActiveOrder {
  id: string;
  pickupCode: string;
  status: OrderStatus;
  quantity: number;
  totalPrice: number;
  pickupState: 'UPCOMING' | 'READY_NOW' | 'OVERDUE';
  pickupStartTime: string;
  pickupEndTime: string;
  store: {
    id: string;
    name: string;
    address: string;
    latitude?: number;
    longitude?: number;
    logoUrl: string | null;
    coverUrl?: string | null;
  };
  bag: {
    id: string;
    title: string;
    description: string | null;
    originalPrice: number;
    discountedPrice: number;
  };
  createdAt: string;
  payment?: PaymentInfo | null;
}

// ---- Типи відповідей API ----

export type PaymentMethod = 'CARD' | 'APPLE_PAY' | 'GOOGLE_PAY';

export interface PaymentInfo {
  method: PaymentMethod;
  status: 'SUCCEEDED' | 'REFUNDED';
  amount: number;
  paidAt: string;
  refundedAt: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

// Відповідь POST /api/orders (той самий формат, що й GET /api/orders/active)
export type CreatedOrder = ActiveOrder;

// Відповідь pay / cancel / collect
export interface OrderStatusResult {
  id: string;
  status: OrderStatus;
}

// Елемент історії GET /api/orders
export interface OrderHistoryItem {
  id: string;
  status: OrderStatus;
  quantity: number;
  totalPrice: number;
  savedAmount: number;
  pickupCode: string;
  createdAt: string;
  store: { id: string; name: string; logoUrl: string | null };
  bag: { id: string; title: string };
  payment: PaymentInfo | null;
}

export interface FavoriteItem {
  storeId: string;
  createdAt: string;
}
