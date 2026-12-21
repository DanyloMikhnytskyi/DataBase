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
import { formatDate, formatDaySlash, formatTime, STATUS_LABELS } from '../../src/utils/format';
import { useActiveOrder } from '../../src/context/ActiveOrderContext';
import { CollectOrderSheet } from '../../src/components/CollectOrderSheet';
import { colors, font, fonts, type, layout, cardShadow } from '../../src/theme';
import type { OrderHistoryItem } from '../../src/types';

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
  const { activeOrders, orderHistory } = useActiveOrder();
  const { user, logout } = useAuth();
  const [showAll, setShowAll] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Кнопка-шестерня прокручує екран до розділу налаштувань
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [settingsY, setSettingsY] = useState(0);

  const firstName = (user?.name || 'Użytkownik').split(' ')[0];

  // Статистика з реальних замовлень користувача (скасовані не рахуємо)
  const realOrders = orderHistory.filter((o) => o.status !== 'CANCELLED');
  const ordersCount = realOrders.length;
  const storesCount = new Set(realOrders.map((o) => o.store.id)).size;
  const savedTotal = realOrders.reduce((sum, o) => sum + o.savedAmount, 0);

  // Замовлення, яке очікує на відбір
  const pendingOrder =
    activeOrders.find((o) => o.status === 'PAID' || o.status === 'RESERVED') ?? null;

  // Минулі замовлення: лише видані (COLLECTED), від найновішого (API так і віддає)
  const pastOrders = orderHistory.filter(
    (o) => o.status === 'COLLECTED' && o.id !== pendingOrder?.id
  );
  const visiblePast = showAll ? pastOrders : pastOrders.slice(0, 1);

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
            <Ionicons name="settings-outline" size={26} color="#000" />
          </TouchableOpacity>
        </View>

        {/* Три плитки статистики */}
        <View style={styles.statsRow}>
          <StatTile value={String(ordersCount)} label={plural(ordersCount, 'zamówienie', 'zamówienia', 'zamówień')} />
          <StatTile value={String(storesCount)} label={plural(storesCount, 'lokal', 'lokale', 'lokali')} />
          <StatTile value={`${Math.round(savedTotal)} zł`} label="zaoszczędzono" />
        </View>

        {/* Замовлення */}
        <View style={styles.sectionTitleRow}>
          <Text style={type.sectionTitle}>Twoje zamówienia</Text>
          {pastOrders.length > 1 && (
            <TouchableOpacity onPress={() => setShowAll((v) => !v)} hitSlop={8}>
              <Text style={type.link}>{showAll ? 'Zwiń' : 'Zobacz wszystkie'}</Text>
            </TouchableOpacity>
          )}
        </View>

        {pendingOrder && (
          <View style={[styles.orderCard, styles.pendingCard]}>
            <View style={styles.badge}>
              <Text style={type.badge}>Oczekuje na odbiór</Text>
            </View>
            <View style={styles.cardRow}>
              <Avatar name={pendingOrder.store.name} logoUrl={pendingOrder.store.logoUrl} />
              <View style={styles.orderInfo}>
                <Text style={type.cardTitle} numberOfLines={1}>
                  {pendingOrder.store.name}
                </Text>
                <Text style={[type.cardBody, styles.orderLine]}>
                  Odbiór {formatDaySlash(pendingOrder.pickupStartTime)},{' '}
                  {formatTime(pendingOrder.pickupStartTime)} - {formatTime(pendingOrder.pickupEndTime)}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.collectButton}
              activeOpacity={0.85}
              onPress={() => setSheetOpen(true)}
            >
              <Text style={type.buttonLabel}>Dotknij, aby odebrać</Text>
            </TouchableOpacity>
          </View>
        )}

        {!pendingOrder && pastOrders.length === 0 && (
          <View style={styles.orderCard}>
            <Text style={styles.emptyText}>Nie złożyłeś jeszcze żadnych zamówień</Text>
          </View>
        )}
        {visiblePast.map((item) => (
          <OrderCard key={item.id} item={item} />
        ))}

        {/* Налаштування і допомога */}
        <View
          style={styles.settingsSection}
          onLayout={(e) => setSettingsY(e.nativeEvent.layout.y)}
        >
          <Text style={type.sectionTitle}>Ustawienia i pomoc</Text>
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

      <CollectOrderSheet
        visible={sheetOpen}
        order={pendingOrder}
        onClose={() => setSheetOpen(false)}
      />
    </SafeAreaView>
  );
}

function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.statTile}>
      <Text style={type.statNumber} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={type.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </Text>
    </View>
  );
}

function Avatar({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  if (logoUrl) return <Image source={{ uri: logoUrl }} style={styles.avatar} />;
  return (
    <View style={[styles.avatar, styles.avatarFallback]}>
      <Text style={styles.avatarText}>{initialsOf(name)}</Text>
    </View>
  );
}

function OrderCard({ item }: { item: OrderHistoryItem }) {
  return (
    <View style={styles.orderCard}>
      <View style={styles.cardRow}>
        <Avatar name={item.store.name} logoUrl={item.store.logoUrl} />
        <View style={styles.orderInfo}>
          <Text style={type.cardTitle} numberOfLines={1}>
            {item.store.name}
          </Text>
          <Text style={[type.cardBody, styles.orderLine, { color: colors.grey }]}>
            {STATUS_LABELS[item.status] || item.status} {formatDate(item.createdAt)}
          </Text>
        </View>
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
  const color = danger ? '#DC2626' : colors.teal;
  return (
    <TouchableOpacity
      style={[styles.menuRow, last && { borderBottomWidth: 0 }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.menuIconWrap, danger && { backgroundColor: '#FEE2E2' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.menuText, danger && { color: '#DC2626', fontFamily: fonts.bold }]}>
        {text}
      </Text>
      {!danger && <Ionicons name="chevron-forward" size={16} color="#9CA3AF" />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.pageBg,
    paddingTop: Platform.OS === 'android' ? 24 : 0,
  },
  scroll: {
    paddingTop: 16,
    paddingHorizontal: layout.screenPadding,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  greeting: {
    ...type.greeting,
    flex: 1,
    marginRight: 12,
  },
  gearButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.gearBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 30,
  },
  statTile: {
    // Ширина за вмістом + рівний розподіл решти: «zaoszczędzono» (16pt) не влазить у 1/3 ширини 375pt
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto',
    minHeight: 56,
    backgroundColor: colors.tile,
    borderRadius: layout.tileRadius,
    padding: 12,
    alignItems: 'flex-start',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  orderCard: {
    backgroundColor: colors.white,
    borderRadius: layout.cardRadius,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 16,
    marginBottom: 14,
    ...cardShadow,
  },
  pendingCard: {
    marginTop: 14, // місце під бейдж, що виступає над карткою
  },
  badge: {
    position: 'absolute',
    top: -14,
    left: 16,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.teal,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  avatarFallback: {
    backgroundColor: colors.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: font('bold', 16, colors.teal),
  orderInfo: {
    flex: 1,
    marginLeft: 12,
  },
  orderLine: {
    marginTop: 2,
  },
  collectButton: {
    height: 40,
    borderRadius: layout.pillRadius,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  emptyText: font('regular', 14, colors.grey),
  settingsSection: {
    marginTop: 18,
  },
  settingsMenu: {
    marginTop: 14,
    backgroundColor: colors.white,
    borderRadius: layout.cardRadius,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  menuIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.tile,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuText: {
    ...font('medium', 15, '#374151'),
    flex: 1,
  },
  footer: {
    ...font('regular', 12, colors.grey),
    textAlign: 'center',
    marginTop: 20,
  },
});
