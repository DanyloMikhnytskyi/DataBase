import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Image,
  Share,
} from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useFormat } from '../../src/utils/format';
import { useLang, useT, LANGS, type Lang } from '../../src/i18n';
import { StoreAvatar } from '../../src/components/StoreAvatar';
import { useActiveOrder } from '../../src/context/ActiveOrderContext';
import { useCollect } from '../../src/context/CollectContext';
import { colors, fonts, font, type, layout, cardStyle, cardShadow, tileStyle, pillOutline } from '../../src/theme';
import type { OrderHistoryItem } from '../../src/types';

// Форма множини: 1 -> one, 2-4 -> few, 5+ -> many (але 12-14 -> many). В англійській усі три однакові.
function pluralForm(n: number): 'one' | 'few' | 'many' {
  if (n === 1) return 'one';
  const lastDigit = n % 10;
  const lastTwo = n % 100;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)) return 'few';
  return 'many';
}

export default function ProfileScreen() {
  const { activeOrders, orderHistory } = useActiveOrder();
  const { user, logout } = useAuth();
  const t = useT();
  const fmt = useFormat();
  const [showAll, setShowAll] = useState(false);
  const router = useRouter();
  const { openCollect } = useCollect();

  // Захист від подвійного тапу: замок знімається, коли профіль знову в фокусі
  const navigating = useRef(false);
  useFocusEffect(
    useCallback(() => {
      navigating.current = false;
    }, [])
  );
  const openOrder = (orderId: string) => {
    if (navigating.current) return;
    navigating.current = true;
    router.push({ pathname: '/order/[id]', params: { id: orderId } });
  };

  // Кнопка-шестерня прокручує екран до розділу налаштувань
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [settingsY, setSettingsY] = useState(0);

  const firstName = (user?.name || t('profile.defaultName')).split(' ')[0];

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
  // На екрані профілю показуємо лише замовлення до відбору; минулі — тільки після «See all»
  const visiblePast = showAll ? pastOrders : [];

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
            {t('profile.hi', { name: firstName })}
          </Text>
          <TouchableOpacity
            style={styles.gearButton}
            activeOpacity={0.7}
            accessibilityLabel={t('profile.settingsLabel')}
            onPress={() => scrollRef.current?.scrollTo({ y: settingsY, animated: true })}
          >
            <Ionicons name="settings-outline" size={24} color={colors.black} />
          </TouchableOpacity>
        </View>

        {/* Три плитки статистики */}
        <View style={styles.statsRow}>
          <StatTile value={String(ordersCount)} label={t(`profile.orders.${pluralForm(ordersCount)}`)} />
          <StatTile value={String(storesCount)} label={t(`profile.stores.${pluralForm(storesCount)}`)} />
          <StatTile value={fmt.price(savedTotal)} label={t('profile.saved')} />
        </View>

        {/* Замовлення */}
        <View style={styles.sectionTitleRow}>
          <Text style={type.sectionTitle}>{t('profile.yourOrders')}</Text>
          {pastOrders.length > 0 && (
            <TouchableOpacity onPress={() => setShowAll((v) => !v)} hitSlop={8}>
              <Text style={type.link}>{showAll ? t('profile.showLess') : t('profile.seeAll')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {pendingOrder && (
          <View style={[styles.orderCard, styles.pendingCard]}>
            <View style={styles.badge}>
              <Text style={type.badge}>{t('profile.pending')}</Text>
            </View>
            <View style={styles.cardRow}>
              <StoreAvatar name={pendingOrder.store.name} logoUrl={pendingOrder.store.logoUrl} size={layout.avatarMd} />
              <View style={styles.orderInfo}>
                <Text style={type.cardTitle} numberOfLines={1}>
                  {pendingOrder.store.name}
                </Text>
                <Text style={[type.cardBody, styles.orderLine]}>
                  {t('profile.collectWindow', {
                    window: fmt.slashWindow(pendingOrder.pickupStartTime, pendingOrder.pickupEndTime),
                  })}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.collectButton}
              activeOpacity={0.85}
              onPress={() =>
                // оплачене — шторка поверх профілю; неоплачене — екран замовлення з кнопкою оплати
                pendingOrder.status === 'PAID' ? openCollect(pendingOrder) : openOrder(pendingOrder.id)
              }
            >
              <Text style={type.buttonLabel}>{t('profile.tapToCollect')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {!pendingOrder && pastOrders.length === 0 && (
          <View style={styles.orderCard}>
            <Text style={styles.emptyText}>{t('profile.noOrders')}</Text>
          </View>
        )}
        {visiblePast.map((item) => (
          <OrderCard key={item.id} item={item} onPress={() => openOrder(item.id)} />
        ))}

        {/* Банер «запроси друга» */}
        <VoucherBanner />

        {/* Налаштування і допомога */}
        <View
          style={styles.settingsSection}
          onLayout={(e) => setSettingsY(e.nativeEvent.layout.y)}
        >
          <Text style={type.sectionTitle}>{t('profile.settingsTitle')}</Text>
          <View style={styles.settingsMenu}>
            <LanguageRow />
            <MenuRow icon="notifications-outline" text={t('profile.menu.notifications')} />
            <MenuRow icon="location-outline" text={t('profile.menu.addresses')} />
            <MenuRow icon="card-outline" text={t('profile.menu.payments')} />
            <MenuRow icon="help-buoy-outline" text={t('profile.menu.help')} />
            <MenuRow icon="log-out-outline" text={t('profile.menu.logout')} danger last onPress={logout} />
          </View>
        </View>

        <Text style={styles.footer}>{user?.email}</Text>

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// Фото для банера (локальний файл; лише для навчального демо, не для публікації)
const VOUCHER_PHOTO = require('../../assets/voucher.jpg');

/** Банер «Unlock a voucher»: запрошення друга через системне меню «Поділитися». */
function VoucherBanner() {
  const t = useT();
  const invite = async () => {
    try {
      await Share.share({ message: t('profile.voucher.share') });
    } catch {
      // web без navigator.share або користувач закрив меню — нічого не робимо
    }
  };
  return (
    <TouchableOpacity
      style={styles.voucherCard}
      activeOpacity={0.9}
      onPress={invite}
      accessibilityRole="button"
      accessibilityLabel={t('profile.voucher.title')}
    >
      <Image source={VOUCHER_PHOTO} style={styles.voucherPhoto} resizeMode="cover" />
      {/* М'який перехід від «неба» до фото */}
      <View style={styles.voucherFade} pointerEvents="none" />
      <View style={styles.voucherContent}>
        <View style={styles.voucherPill}>
          <Text style={styles.voucherPillText}>{t('profile.voucher.pill')}</Text>
        </View>
        <Text style={styles.voucherTitle}>{t('profile.voucher.title')}</Text>
        <Text style={styles.voucherBody}>{t('profile.voucher.body')}</Text>
      </View>
      <TouchableOpacity
        style={styles.voucherArrow}
        activeOpacity={0.8}
        onPress={invite}
        accessibilityLabel={t('profile.voucher.pill')}
      >
        <Ionicons name="arrow-forward" size={22} color={colors.black} />
      </TouchableOpacity>
    </TouchableOpacity>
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

function OrderCard({ item, onPress }: { item: OrderHistoryItem; onPress: () => void }) {
  const fmt = useFormat();
  return (
    <TouchableOpacity style={styles.orderCard} activeOpacity={0.8} onPress={onPress} accessibilityRole="button">
      <View style={styles.cardRow}>
        <StoreAvatar name={item.store.name} logoUrl={item.store.logoUrl} size={layout.avatarMd} />
        <View style={styles.orderInfo}>
          <Text style={type.cardTitle} numberOfLines={1}>
            {item.store.name}
          </Text>
          <Text style={[type.cardBody, styles.orderLine, { color: colors.grey }]}>
            {fmt.status(item.status)} {fmt.date(item.collectedAt ?? item.createdAt)}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

/** Рядок мови: показує поточну мову, а під ним два варіанти (працює і на web, без Alert). */
function LanguageRow() {
  const { lang, setLang, t } = useLang();
  return (
    <View style={styles.langRow}>
      <View style={styles.langHeader}>
        <View style={styles.menuIconWrap}>
          <Ionicons name="language-outline" size={20} color={colors.teal} />
        </View>
        <Text style={styles.menuText}>{t('settings.language')}</Text>
        <Text style={type.secondary}>{t(`lang.${lang}`)}</Text>
      </View>
      <View style={styles.langOptions}>
        {LANGS.map((l: Lang) => (
          <TouchableOpacity
            key={l}
            style={[styles.langOption, l === lang && styles.langOptionActive]}
            onPress={() => setLang(l)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityState={{ selected: l === lang }}
          >
            <Text style={[type.bodyMedium, l === lang && { color: colors.white }]}>{t(`lang.${l}`)}</Text>
          </TouchableOpacity>
        ))}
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
  const color = danger ? colors.danger : colors.teal;
  return (
    <TouchableOpacity
      style={[styles.menuRow, last && { borderBottomWidth: 0 }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.menuIconWrap, danger && { backgroundColor: colors.tile }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text numberOfLines={1} style={[styles.menuText, danger && { color: colors.danger, fontFamily: fonts.bold }]}>
        {text}
      </Text>
      {!danger && <Ionicons name="chevron-forward" size={16} color={colors.grey} />}
    </TouchableOpacity>
  );
}

const VOUCHER_GREEN = '#0E3B2E';
const VOUCHER_SKY = '#DBE9F0';
const VOUCHER_SKY_LIGHT = '#E4EFF1';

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
    ...tileStyle,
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
    ...cardStyle,
    padding: layout.cardPadding,
    marginBottom: 14,
  },
  pendingCard: {
    marginTop: 14, // місце під бейдж, що виступає над карткою
  },
  badge: {
    ...pillOutline,
    position: 'absolute',
    top: -14,
    left: 16,
    backgroundColor: colors.white,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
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
  emptyText: type.secondary,
  voucherCard: {
    width: '100%',
    aspectRatio: 1077 / 1256, // пропорції картки з референсу
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: VOUCHER_SKY,
    backgroundImage: `linear-gradient(180deg, ${VOUCHER_SKY} 0%, ${VOUCHER_SKY_LIGHT} 33%)`,
    ...cardShadow,
    marginTop: 4,
    marginBottom: 14,
  },
  voucherPhoto: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%', // інакше web бере ширину файлу і картинка виходить за картку
    height: '66.8%', // фото 1075×838 заповнює нижні 2/3 картки без обрізання
  },
  voucherFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '33%',
    height: 40,
    backgroundImage: `linear-gradient(180deg, ${VOUCHER_SKY_LIGHT} 0%, rgba(228,239,241,0) 100%)`,
  },
  voucherContent: {
    padding: 20,
  },
  voucherPill: {
    alignSelf: 'flex-start',
    borderWidth: 1.5,
    borderColor: VOUCHER_GREEN,
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  voucherPillText: {
    ...font('medium', 13, VOUCHER_GREEN),
    textTransform: 'uppercase',
  },
  voucherTitle: {
    ...font('bold', 30, VOUCHER_GREEN),
    textTransform: 'uppercase',
    letterSpacing: -0.5,
    lineHeight: 32,
    marginTop: 14,
  },
  voucherBody: {
    ...font('regular', 15, VOUCHER_GREEN),
    lineHeight: 21,
    marginTop: 6,
  },
  voucherArrow: {
    position: 'absolute',
    right: 15,
    bottom: 15,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#79E6A8',
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  langRow: {
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  langHeader: { flexDirection: 'row', alignItems: 'center' },
  langOptions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  langOption: {
    flex: 1,
    height: 40,
    borderRadius: layout.pillRadius,
    backgroundColor: colors.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langOptionActive: { backgroundColor: colors.teal },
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
    ...type.bodyMedium,
    flex: 1,
  },
  footer: {
    ...type.caption,
    textAlign: 'center',
    marginTop: 20,
  },
});
