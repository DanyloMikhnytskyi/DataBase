import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  Platform,
} from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { formatDate, STATUS_LABELS } from '../../src/utils/format';
import { useActiveOrder } from '../../src/context/ActiveOrderContext';
import type { OrderHistoryItem } from '../../src/types';

const BRAND = '#00664F';

// Польська множина: 1 zamówienie, 2–4 zamówienia, 5+ zamówień (але 22 zamówienia)
function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const lastDigit = n % 10;
  const lastTwo = n % 100;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)) return few;
  return many;
}

function initialsOf(name: string): string {
  return name
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function ProfileScreen() {
  const { openModal, activeOrder, orderHistory } = useActiveOrder();
  const { user, logout } = useAuth();
  const [showAll, setShowAll] = useState(false);

  // Кнопка-шестерня прокручує екран до розділу налаштувань
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [settingsY, setSettingsY] = useState(0);

  const firstName = (user?.name || 'Użytkownik').split(' ')[0];

  // Статистика з реальних замовлень користувача (скасовані не рахуємо)
  const realOrders = orderHistory.filter((o) => o.status !== 'CANCELLED');
  const ordersCount = realOrders.length;
  const storesCount = new Set(realOrders.map((o) => o.store.id)).size;
  const savedTotal = realOrders.reduce((sum, o) => sum + o.savedAmount, 0);

  // API віддає історію від найновішого замовлення.
  // За замовчуванням показуємо останнє завершене (активне вже є в банері вище).
  const latestDone = orderHistory.find((o) => o.status === 'COLLECTED') ?? orderHistory[0];
  const visibleOrders = showAll ? orderHistory : latestDone ? [latestDone] : [];

  const hasActiveOrder =
    activeOrder && (activeOrder.status === 'RESERVED' || activeOrder.status === 'PAID');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Шапка: привітання + налаштування */}
        <View style={styles.header}>
          <Text style={styles.greeting} numberOfLines={1}>
            Cześć, {firstName}!
          </Text>
          <TouchableOpacity
            style={styles.gearButton}
            activeOpacity={0.7}
            accessibilityLabel="Ustawienia"
            onPress={() => scrollRef.current?.scrollTo({ y: settingsY, animated: true })}
          >
            <Ionicons name="settings-outline" size={24} color="#111827" />
          </TouchableOpacity>
        </View>

        {/* Три плитки статистики */}
        <View style={styles.statsRow}>
          <StatTile value={String(ordersCount)} label={plural(ordersCount, 'zamówienie', 'zamówienia', 'zamówień')} />
          <StatTile value={String(storesCount)} label={plural(storesCount, 'lokal', 'lokale', 'lokali')} />
          <StatTile value={`${Math.round(savedTotal)} zł`} label="zaoszczędzono" />
        </View>

        {/* Активне замовлення — швидкий банер */}
        {hasActiveOrder && (
          <TouchableOpacity style={styles.activeOrderBanner} activeOpacity={0.85} onPress={openModal}>
            <View style={styles.activeDot} />
            <View style={{ marginLeft: 10, flex: 1 }}>
              <Text style={styles.activeBannerTitle} numberOfLines={1}>
                Aktywne zamówienie: {activeOrder.store.name}
              </Text>
              <Text style={styles.activeBannerSub}>
                Kod odbioru {activeOrder.pickupCode} • Dotknij, aby zobaczyć
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={BRAND} />
          </TouchableOpacity>
        )}

        {/* Замовлення */}
        <View style={styles.sectionTitleRow}>
          <Text style={styles.sectionTitle}>Twoje zamówienia</Text>
          {orderHistory.length > 1 && (
            <TouchableOpacity onPress={() => setShowAll((v) => !v)} hitSlop={8}>
              <Text style={styles.seeAll}>{showAll ? 'Zwiń' : 'Zobacz wszystkie'}</Text>
            </TouchableOpacity>
          )}
        </View>

        {orderHistory.length === 0 ? (
          <View style={styles.orderCard}>
            <Text style={styles.emptyText}>Nie złożyłeś jeszcze żadnych zamówień</Text>
          </View>
        ) : (
          visibleOrders.map((item) => <OrderCard key={item.id} item={item} />)
        )}

        {/* Налаштування і допомога */}
        <View
          style={styles.settingsSection}
          onLayout={(e) => setSettingsY(e.nativeEvent.layout.y)}
        >
          <Text style={styles.sectionTitle}>Ustawienia i pomoc</Text>
          <View style={styles.settingsMenu}>
            <MenuRow icon="notifications-outline" text="Powiadomienia o nowych paczkach" />
            <MenuRow icon="location-outline" text="Moje zapisane adresy" />
            <MenuRow icon="card-outline" text="Metody płatności (Apple Pay / karty)" />
            <MenuRow icon="help-buoy-outline" text="Pomoc i FAQ" />
            <MenuRow icon="log-out-outline" text="Wyloguj się" danger last onPress={logout} />
          </View>
        </View>

        <Text style={styles.footer}>{user?.email}</Text>

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.statTile}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function OrderCard({ item }: { item: OrderHistoryItem }) {
  return (
    <View style={styles.orderCard}>
      {item.store.logoUrl ? (
        <Image source={{ uri: item.store.logoUrl }} style={styles.orderAvatar} />
      ) : (
        <View style={[styles.orderAvatar, styles.orderAvatarFallback]}>
          <Text style={styles.orderAvatarText}>{initialsOf(item.store.name)}</Text>
        </View>
      )}
      <View style={styles.orderInfo}>
        <Text style={styles.orderStore} numberOfLines={1}>
          {item.store.name}
        </Text>
        <Text style={styles.orderStatus}>
          {STATUS_LABELS[item.status] || item.status} {formatDate(item.createdAt)}
        </Text>
      </View>
    </View>
  );
}

function MenuRow({
  icon,
  text,
  danger,
  last,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  danger?: boolean;
  last?: boolean;
  onPress?: () => void;
}) {
  const color = danger ? '#DC2626' : BRAND;
  return (
    <TouchableOpacity
      style={[styles.menuRow, last && { borderBottomWidth: 0 }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.menuIconWrap, danger && { backgroundColor: '#FEE2E2' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.menuText, danger && { color: '#DC2626', fontWeight: '700' }]}>{text}</Text>
      {!danger && <Ionicons name="chevron-forward" size={16} color="#9CA3AF" />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'android' ? 24 : 0,
  },
  scroll: {
    paddingTop: 16,
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  greeting: {
    flex: 1,
    fontSize: 32,
    fontWeight: '800',
    color: '#111827',
    marginRight: 12,
  },
  gearButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F2F2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 28,
  },
  statTile: {
    flex: 1,
    backgroundColor: '#F2F2F2',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: BRAND,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  activeOrderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E6F0ED',
    marginBottom: 24,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: BRAND,
  },
  activeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: BRAND,
  },
  activeBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#004D3C',
  },
  activeBannerSub: {
    fontSize: 11,
    color: '#065F46',
    marginTop: 1,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
  },
  seeAll: {
    fontSize: 15,
    fontWeight: '700',
    color: BRAND,
    textDecorationLine: 'underline',
  },
  orderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  orderAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  orderAvatarFallback: {
    backgroundColor: '#E6F0ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderAvatarText: {
    fontSize: 18,
    fontWeight: '800',
    color: BRAND,
  },
  orderInfo: {
    flex: 1,
    marginLeft: 14,
  },
  orderStore: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
  },
  orderStatus: {
    fontSize: 14,
    color: '#4B5563',
    marginTop: 4,
  },
  emptyText: {
    color: '#6B7280',
    fontSize: 13,
  },
  settingsSection: {
    marginTop: 18,
  },
  settingsMenu: {
    marginTop: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#F0F2F1',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  menuIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E6F0ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  footer: {
    textAlign: 'center',
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 20,
  },
});
