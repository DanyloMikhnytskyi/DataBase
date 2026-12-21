import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Share,
  Linking,
  Platform,
  StyleSheet,
} from 'react-native';
import { Stack, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useActiveOrder } from '../../src/context/ActiveOrderContext';
import { OrderActions } from '../../src/components/OrderActions';
import { CollectOrderSheet } from '../../src/components/CollectOrderSheet';
import { StoreAvatar } from '../../src/components/StoreAvatar';
import { useT } from '../../src/i18n';
import { useFormat } from '../../src/utils/format';
import type { ActiveOrder, OrderStatusResult } from '../../src/types';
import { cardStyle, colors, font, layout, type } from '../../src/theme';

const STAR_GREEN = '#359973';

export default function OrderScreen() {
  const { id, collect } = useLocalSearchParams<{ id: string; collect?: string }>();
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { activeOrders, orderHistory, stores, error, isLoading, refresh } = useActiveOrder();
  const t = useT();
  const fmt = useFormat();

  const [sheetOpen, setSheetOpen] = useState(false);
  // Локальне «видано»: екран позаду шторки стає COLLECTED одразу після відповіді API,
  // не чекаючи на refresh()
  const [flipped, setFlipped] = useState<{ id: string; collectedAt: string } | null>(null);

  // Історія містить усі статуси, тому при переході active -> history замовлення не зникає
  const found: ActiveOrder | null =
    activeOrders.find((o) => o.id === id) ?? orderHistory.find((o) => o.id === id) ?? null;
  const order: ActiveOrder | null =
    found && flipped?.id === found.id && found.status !== 'COLLECTED'
      ? { ...found, status: 'COLLECTED', collectedAt: flipped.collectedAt }
      : found;

  // Автовідкриття шторки після переходу з профілю (?collect=1)
  const autoOpened = useRef(false);
  const canAutoOpen = collect === '1' && order?.status === 'PAID';
  useEffect(() => {
    if (!canAutoOpen || autoOpened.current) return;
    const open = () => {
      if (autoOpened.current) return;
      autoOpened.current = true;
      setSheetOpen(true);
      router.setParams({ collect: undefined }); // перезавантаження не має відкривати шторку знову
    };
    // native-stack надсилає transitionEnd на iOS/Android; на web — ні, тому запасний таймер
    const off = (navigation as any).addListener('transitionEnd', (e: any) => {
      if (!e.data?.closing) open();
    });
    const timer = setTimeout(open, Platform.OS === 'web' ? 100 : 700);
    return () => {
      off();
      clearTimeout(timer);
    };
  }, [canAutoOpen, navigation, router]);

  // Неоплачене замовлення: прибираємо параметр, щоб шторка не вискочила сама одразу після оплати
  const dropCollectParam = collect === '1' && !!order && order.status !== 'PAID';
  useEffect(() => {
    if (dropCollectParam) router.setParams({ collect: undefined });
  }, [dropCollectParam, router]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/profile');
  };

  const onCollected = (result: OrderStatusResult) => {
    if (!order) return;
    setFlipped({ id: order.id, collectedAt: result.collectedAt ?? new Date().toISOString() });
    void refresh();
  };
  const onCollectFailed = () => {
    void refresh();
  };
  const onClosed = () => {
    setSheetOpen(false);
    // перший refresh міг не вдатися: контекст ще не знає, що замовлення видано
    if (flipped && found?.status !== 'COLLECTED') void refresh();
  };

  // До першого завантаження (контекст ще порожній) показуємо спінер, а не «не знайдено»
  const notLoadedYet = !found && stores.length === 0 && !error;
  if (isLoading || notLoadedYet) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.teal} />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.centerContainer}>
        <Text style={type.sheetTitle}>{t('order.notFound')}</Text>
        <Text style={styles.notFoundHint}>{t('order.notFoundHint')}</Text>
        <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={styles.homeBtn}>
          <Text style={type.buttonLabel}>{t('order.home')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {/* Свайп «назад» на iOS конкурує зі свайпом кнопки у шторці */}
      <Stack.Screen options={{ gestureEnabled: !sheetOpen }} />

      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={goBack}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="arrow-back" size={24} color={colors.black} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('nav.yourOrder')}</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {order.status === 'COLLECTED' ? (
          <CollectedBody order={order} />
        ) : (
          <PendingBody order={order} onTapToCollect={() => setSheetOpen(true)} />
        )}
      </ScrollView>

      {/* Завжди останній child кореня: тоді шторка накриває і шапку, і вміст */}
      {sheetOpen && (
        <CollectOrderSheet
          order={order}
          onCollected={onCollected}
          onCollectFailed={onCollectFailed}
          onClosed={onClosed}
        />
      )}
    </View>
  );
}

/** Два стовпці: ліва підпис+значення, права вирівняна вправо. */
function InfoRow({
  leftLabel,
  leftValue,
  rightLabel,
  rightValue,
}: {
  leftLabel: string;
  leftValue: string;
  rightLabel: string;
  rightValue: string;
}) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoLeft}>
        <Text style={styles.infoLabel}>{leftLabel}</Text>
        <Text style={styles.infoValue} numberOfLines={1}>
          {leftValue}
        </Text>
      </View>
      <View style={styles.infoRight}>
        <Text style={styles.infoLabel}>{rightLabel}</Text>
        <Text style={styles.infoValue} numberOfLines={1}>
          {rightValue}
        </Text>
      </View>
    </View>
  );
}

/** Замовлення до відбору (PAID / RESERVED), а також скасоване (без кнопок). */
function PendingBody({ order, onTapToCollect }: { order: ActiveOrder; onTapToCollect: () => void }) {
  const t = useT();
  const fmt = useFormat();
  const [reminderNote, setReminderNote] = useState(false);
  const [friendHint, setFriendHint] = useState(false);

  const openMap = () => {
    const lat = order.store.latitude || 51.11;
    const lng = order.store.longitude || 17.032;
    const label = encodeURIComponent(order.store.name);
    const url = Platform.select({
      ios: `maps:0,0?q=${label}@${lat},${lng}`,
      android: `geo:0,0?q=${lat},${lng}(${label})`,
      default: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    });
    if (url) Linking.openURL(url).catch(() => {});
  };

  // «Ask a friend»: системне меню «Поділитися»; без нього (web) показуємо код текстом
  const askFriend = async () => {
    setFriendHint(false);
    try {
      await Share.share({
        message: t('order.shareMessage', { store: order.store.name, code: order.pickupCode }),
      });
    } catch {
      setFriendHint(true);
    }
  };

  const isPaid = order.status === 'PAID';
  const isReserved = order.status === 'RESERVED';

  return (
    <View>
      <View style={styles.storeBlock}>
        <StoreAvatar name={order.store.name} logoUrl={order.store.logoUrl} size={48} />
        <Text style={styles.storeName} numberOfLines={1}>
          {order.store.name}
        </Text>
        <Text style={styles.storeAddress} numberOfLines={1}>
          {order.store.address}
        </Text>
      </View>

      <View style={styles.pillsRow}>
        <TouchableOpacity
          style={styles.greyPill}
          activeOpacity={0.7}
          onPress={() => setReminderNote(true)}
          accessibilityRole="button"
        >
          <Ionicons name="add" size={20} color={colors.black} />
          <Text style={styles.greyPillText} numberOfLines={1}>
            {t('order.setReminder')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.greyPill} activeOpacity={0.7} onPress={openMap} accessibilityRole="button">
          <Ionicons name="location-outline" size={20} color={colors.black} />
          <Text style={styles.greyPillText} numberOfLines={1}>
            {t('order.findStore')}
          </Text>
        </TouchableOpacity>
      </View>
      {reminderNote && <Text style={styles.inlineNote}>{t('order.reminderUnavailable')}</Text>}

      <View style={styles.orderCard}>
        {order.status === 'CANCELLED' ? (
          <View style={styles.cancelledBadge}>
            <Text style={type.badge}>{fmt.status(order.status)}</Text>
          </View>
        ) : (
          <View style={styles.tabs}>
            <View style={[styles.tab, styles.tabActive]}>
              <Text style={styles.tabActiveText}>{t('order.imCollecting')}</Text>
            </View>
            <TouchableOpacity style={styles.tab} onPress={askFriend} activeOpacity={0.7} accessibilityRole="button">
              <Text style={styles.tabText}>{t('order.askFriend')}</Text>
            </TouchableOpacity>
          </View>
        )}
        {friendHint && (
          <Text style={styles.inlineNote}>{t('order.askFriendHint', { code: order.pickupCode })}</Text>
        )}

        <InfoRow
          leftLabel={t('order.date')}
          leftValue={fmt.dateLong(order.pickupStartTime)}
          rightLabel={t('order.collectionTime')}
          rightValue={fmt.timeRange(order.pickupStartTime, order.pickupEndTime)}
        />
        <InfoRow
          leftLabel={t('order.surpriseBag')}
          leftValue={`${order.quantity}x ${order.bag.title}`}
          rightLabel={t('order.total')}
          rightValue={fmt.price(order.totalPrice)}
        />

        <Text style={styles.infoLabel}>{t('order.packaging')}</Text>
        <Text style={styles.infoText}>{t('order.packagingText')}</Text>

        {!!order.bag.description && (
          <View style={{ marginTop: 18 }}>
            <Text style={styles.infoLabel}>{t('order.collectionInfo')}</Text>
            <Text style={styles.infoText}>{order.bag.description}</Text>
          </View>
        )}

        {isPaid && (
          <TouchableOpacity
            style={styles.collectButton}
            activeOpacity={0.85}
            onPress={onTapToCollect}
            accessibilityRole="button"
          >
            <Text style={styles.collectButtonText}>{t('order.tapToCollect')}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Неоплачене: «Pay» / «Cancel» лишаються доступними під карткою */}
      {isReserved && (
        <View style={styles.actionsBox}>
          <OrderActions order={order} />
        </View>
      )}
    </View>
  );
}

/** Видане замовлення: зелена рамка з плашкою «Collected», зірки, «Need help?». */
function CollectedBody({ order }: { order: ActiveOrder }) {
  const t = useT();
  const fmt = useFormat();
  const [rating, setRating] = useState(5); // лише локально, у БД відгуки не пишемо тут
  const [helpNote, setHelpNote] = useState(false);

  return (
    <View>
      <View style={styles.collectedOuter}>
        <View style={styles.collectedBand}>
          <Ionicons name="checkmark-circle" size={22} color={colors.white} />
          <Text style={styles.collectedBandText}>{t('order.collectedBand')}</Text>
        </View>

        <View style={styles.collectedInner}>
          <View style={styles.collectedStore}>
            <StoreAvatar name={order.store.name} logoUrl={order.store.logoUrl} size={40} />
            <View style={styles.collectedStoreText}>
              <Text style={styles.collectedName} numberOfLines={1}>
                {order.store.name}
              </Text>
              <Text style={styles.collectedAddress} numberOfLines={1}>
                {order.store.address}
              </Text>
            </View>
          </View>

          <InfoRow
            leftLabel={t('order.collectedBand')}
            leftValue={fmt.dateLong(order.collectedAt ?? order.createdAt)}
            rightLabel={t('order.orderId')}
            rightValue={order.pickupCode}
          />
          <InfoRow
            leftLabel={t('order.surpriseBag')}
            leftValue={`${order.quantity}x ${order.bag.title}`}
            rightLabel={t('order.total')}
            rightValue={fmt.price(order.totalPrice)}
          />

          {order.payment && (
            <View>
              <Text style={styles.infoLabel}>{t('order.paymentMethod')}</Text>
              <Text style={styles.infoValue}>{t(`order.pay.${order.payment.method}`)}</Text>
            </View>
          )}

          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((n) => (
              <TouchableOpacity
                key={n}
                style={styles.starButton}
                onPress={() => setRating(n)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={t('order.rate', { count: n })}
              >
                <Ionicons name={n <= rating ? 'star' : 'star-outline'} size={28} color={STAR_GREEN} />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      <TouchableOpacity style={styles.help} onPress={() => setHelpNote(true)} activeOpacity={0.7} accessibilityRole="button">
        <MaterialCommunityIcons name="face-agent" size={36} color={colors.black} />
        <Text style={styles.helpText}>{t('order.needHelp')}</Text>
      </TouchableOpacity>
      {helpNote && <Text style={[styles.inlineNote, { textAlign: 'center' }]}>{t('order.helpHint')}</Text>}
    </View>
  );
}

const HEADER_BG = '#F4F4F4';
const BACK_BG = '#EAEAEA';
const PILL_BG = '#E5E5E7';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.pageBg },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: layout.screenPadding,
    backgroundColor: colors.pageBg,
  },
  notFoundHint: { ...type.secondary, marginTop: 4, textAlign: 'center' },
  homeBtn: {
    height: 48,
    paddingHorizontal: 24,
    marginTop: 16,
    borderRadius: layout.pillRadius,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 18,
    backgroundColor: HEADER_BG,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: BACK_BG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { ...font('bold', 20), marginLeft: 16 },
  scroll: { paddingTop: 28, paddingBottom: 60 },

  // Заклад
  storeBlock: { alignItems: 'center', paddingHorizontal: 16 },
  storeName: { ...font('bold', 18), marginTop: 12, maxWidth: '100%' },
  storeAddress: { ...type.secondary, marginTop: 4, maxWidth: '100%' },
  pillsRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, marginTop: 18 },
  greyPill: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    backgroundColor: PILL_BG,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  greyPillText: { ...font('medium', 14), flexShrink: 1 },
  inlineNote: { ...type.secondary, marginTop: 10, marginHorizontal: 16 },

  // Картка замовлення
  orderCard: { ...cardStyle, marginHorizontal: 16, marginTop: 24, padding: 20 },
  cancelledBadge: {
    alignSelf: 'flex-start',
    borderWidth: layout.pillBorder,
    borderColor: colors.teal,
    borderRadius: layout.pillRadius,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 20,
  },
  tabs: { flexDirection: 'row', marginBottom: 24 },
  tab: { flex: 1, alignItems: 'center', paddingBottom: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: colors.teal },
  tabActiveText: font('bold', 16, colors.teal),
  tabText: font('regular', 16, colors.grey),

  infoRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18, gap: 12 },
  infoLeft: { flex: 1 },
  infoRight: { alignItems: 'flex-end', flexShrink: 1 },
  infoLabel: { ...font('medium', 12, colors.grey), textTransform: 'uppercase', letterSpacing: 0.3 },
  infoValue: { ...font('regular', 16), marginTop: 4 },
  infoText: { ...font('regular', 16), lineHeight: 22, marginTop: 4 },

  collectButton: {
    height: 50,
    borderRadius: layout.pillRadius,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  collectButtonText: font('medium', 16, colors.white),
  actionsBox: { marginHorizontal: 16, marginTop: 16 },

  // Видане замовлення
  collectedOuter: {
    marginHorizontal: 16,
    backgroundColor: colors.teal,
    borderRadius: 20,
    paddingHorizontal: 4,
    paddingBottom: 4,
  },
  collectedBand: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  collectedBandText: font('bold', 15, colors.white),
  collectedInner: { backgroundColor: colors.white, borderRadius: 16, padding: 24 },
  collectedStore: { flexDirection: 'row', alignItems: 'center', marginBottom: 28 },
  collectedStoreText: { flex: 1, marginLeft: 16 },
  collectedName: font('bold', 18),
  collectedAddress: { ...font('regular', 13), marginTop: 4 },
  stars: { flexDirection: 'row', justifyContent: 'center', marginTop: 28 },
  starButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  help: { alignItems: 'center', marginTop: 28 },
  helpText: { ...font('regular', 15), marginTop: 6 },
});
