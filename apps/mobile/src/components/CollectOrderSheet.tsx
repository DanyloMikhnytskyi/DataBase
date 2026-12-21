import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  LayoutChangeEvent,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, type } from '../theme';
import type { ActiveOrder } from '../types';
import { api } from '../services/api';
import { formatPrice } from '../utils/format';
import { useActiveOrder } from '../context/ActiveOrderContext';

export interface CollectOrderSheetProps {
  visible: boolean;
  order: ActiveOrder | null;
  onClose: () => void;
}

const KNOB = 56;
const THRESHOLD = 0.85;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
}

function Avatar({ name, uri, size }: { name: string; uri: string | null; size: number }) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (uri) return <Image source={{ uri }} style={[styles.avatarImg, box]} />;
  return (
    <View style={[styles.avatarFallback, box]}>
      <Text style={font('bold', size / 2.8, colors.white)}>{initials(name)}</Text>
    </View>
  );
}

export function CollectOrderSheet({ visible, order, onClose }: CollectOrderSheetProps) {
  const insets = useSafeAreaInsets();
  const { refresh } = useActiveOrder();

  const [snap, setSnap] = useState<ActiveOrder | null>(null);
  const [collected, setCollected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const x = useRef(new Animated.Value(0)).current;
  const maxX = useRef(0);
  const busy = useRef(false);
  const orderId = useRef<string | null>(null);
  const canSwipe = useRef(false);
  const [trackReady, setTrackReady] = useState(false);

  // При відкритті копіюємо замовлення в локальний стан і скидаємо екран.
  useEffect(() => {
    if (visible) {
      setSnap(order);
      setCollected(false);
      setLoading(false);
      setError(null);
      busy.current = false;
      x.setValue(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  orderId.current = snap?.id ?? null;
  canSwipe.current = !!snap && snap.status !== 'RESERVED';

  const collect = useCallback(async () => {
    if (!orderId.current) return;
    busy.current = true;
    setLoading(true);
    setError(null);
    try {
      await api.collectOrder(orderId.current);
      setCollected(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nie udało się odebrać zamówienia');
      Animated.spring(x, { toValue: 0, useNativeDriver: false }).start();
    } finally {
      setLoading(false);
      busy.current = false;
    }
  }, [x]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => canSwipe.current && !busy.current,
        onMoveShouldSetPanResponder: () => canSwipe.current && !busy.current,
        onPanResponderGrant: () => setError(null),
        onPanResponderMove: (_, g) => {
          x.setValue(Math.max(0, Math.min(g.dx, maxX.current)));
        },
        onPanResponderRelease: (_, g) => {
          const pos = Math.max(0, Math.min(g.dx, maxX.current));
          if (maxX.current > 0 && pos >= maxX.current * THRESHOLD) {
            Animated.timing(x, {
              toValue: maxX.current,
              duration: 120,
              useNativeDriver: false,
            }).start();
            collect();
          } else {
            Animated.spring(x, { toValue: 0, useNativeDriver: false }).start();
          }
        },
        onPanResponderTerminate: () => {
          if (!busy.current) Animated.spring(x, { toValue: 0, useNativeDriver: false }).start();
        },
      }),
    [x, collect]
  );

  const onTrackLayout = (e: LayoutChangeEvent) => {
    maxX.current = Math.max(0, e.nativeEvent.layout.width - KNOB);
    setTrackReady(true);
  };

  const close = async () => {
    // Поки запит collect у польоті, не закриваємо: інакше профіль не оновиться
    if (busy.current) return;
    if (collected) {
      try {
        await refresh();
      } catch {
        // оновлення не критичне для закриття
      }
    }
    onClose();
  };

  const labelOpacity = trackReady
    ? x.interpolate({
        inputRange: [0, Math.max(maxX.current * 0.6, 1)],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      })
    : 1;

  const address =
    snap && /polska/i.test(snap.store.address) ? snap.store.address : `${snap?.store.address}, Polska`;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View style={styles.root}>
        <Pressable style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={close} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          <Pressable style={styles.closeBtn} onPress={close} hitSlop={12}>
            <Ionicons name="close" size={24} color={colors.black} />
          </Pressable>
          <Text style={[type.sheetTitle, styles.title]}>Zamówienie do odebrania</Text>

          {snap && !collected && (
            <>
              <View style={styles.card}>
                <View style={styles.center}>
                  <Avatar name={snap.store.name} uri={snap.store.logoUrl} size={56} />
                  <Text style={[type.cardTitle, styles.centerText, styles.storeName]}>
                    {snap.store.name}
                  </Text>
                  <Text style={[type.cardBody, styles.centerText]}>{address}</Text>
                </View>
                <View style={styles.divider} />
                <View style={styles.itemRow}>
                  <Text style={[type.body17, styles.itemTitle]}>
                    {snap.quantity}x {snap.bag.title}
                  </Text>
                  <View style={styles.priceCol}>
                    <Text style={type.price}>{formatPrice(snap.bag.discountedPrice)}</Text>
                    <Text style={font('regular', 12)}>za paczkę</Text>
                  </View>
                </View>
              </View>

              <View style={styles.warning}>
                <Ionicons name="alert-circle-outline" size={22} color={colors.black} />
                <Text style={type.body17}>Przesuń tylko w obecności personelu</Text>
              </View>

              <View style={styles.track} onLayout={onTrackLayout}>
                <Animated.Text
                  style={[type.swipeLabel, styles.trackLabel, { opacity: labelOpacity }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {snap.status === 'RESERVED' ? 'Najpierw opłać zamówienie' : 'Przesuń, aby odebrać'}
                </Animated.Text>
                <Animated.View
                  style={[styles.knob, { transform: [{ translateX: x }] }]}
                  {...panResponder.panHandlers}
                >
                  {loading ? (
                    <ActivityIndicator color={colors.white} />
                  ) : (
                    <Ionicons name="chevron-forward" size={28} color={colors.white} />
                  )}
                </Animated.View>
              </View>

              {error && <Text style={styles.error}>{error}</Text>}

              <Text style={[type.orderNumber, styles.orderNumber]}>
                NR ZAMÓWIENIA {snap.pickupCode}
              </Text>
            </>
          )}

          {snap && collected && (
            <>
              <View style={styles.confirmedRow}>
                <View style={styles.qtyCircle}>
                  <Text style={font('bold', 15, colors.white)}>{snap.quantity}x</Text>
                </View>
                <View style={styles.confirmedInfo}>
                  <Text style={type.cardTitle}>{snap.bag.title}</Text>
                  <Text style={font('regular', 15, colors.grey)}>{snap.store.name}</Text>
                  <View style={styles.chip}>
                    <Text style={font('bold', 13, colors.white)}>{snap.pickupCode}</Text>
                  </View>
                </View>
              </View>
              <View style={[styles.divider, styles.confirmedDivider]} />
              <View style={styles.center}>
                <View style={styles.checkCircle}>
                  <Ionicons name="checkmark" size={36} color={colors.white} />
                </View>
                <Text style={[font('medium', 17), styles.confirmedTitle]}>Odbiór potwierdzony</Text>
                <Text style={[font('regular', 15, colors.grey), styles.centerText]}>
                  Pokaż to personelowi sklepu, aby odebrać posiłek!
                </Text>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: colors.backdrop },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 12,
    paddingTop: 16,
  },
  closeBtn: { position: 'absolute', top: 16, right: 16, zIndex: 2 },
  title: { textAlign: 'center', marginTop: 4, marginBottom: 20, paddingHorizontal: 32 },
  card: {
    borderWidth: 1,
    borderColor: colors.sheetCardBorder,
    borderRadius: 12,
    padding: 16,
  },
  center: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
  storeName: { marginTop: 10 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.divider, marginVertical: 14 },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  itemTitle: { flex: 1 },
  priceCol: { alignItems: 'flex-end' },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 40,
    marginBottom: 16,
  },
  track: {
    height: KNOB,
    marginHorizontal: 12,
    borderRadius: KNOB / 2,
    borderWidth: 2,
    borderColor: colors.teal,
    backgroundColor: colors.white,
    justifyContent: 'center',
  },
  // Підпис центрується в зоні праворуч від кнопки (knob стоїть на left: -2)
  trackLabel: { position: 'absolute', left: KNOB - 2, right: 4, textAlign: 'center' },
  knob: {
    position: 'absolute',
    left: -2,
    top: -2,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: { ...font('regular', 13, '#C62828'), textAlign: 'center', marginTop: 10 },
  orderNumber: { textAlign: 'center', marginTop: 12 },
  avatarImg: { backgroundColor: colors.tile },
  avatarFallback: { backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  confirmedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 },
  qtyCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmedInfo: { flex: 1, alignItems: 'flex-start', gap: 2 },
  chip: {
    backgroundColor: colors.teal,
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    marginTop: 4,
  },
  confirmedDivider: { marginVertical: 20 },
  checkCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmedTitle: { marginTop: 14, marginBottom: 6 },
});
