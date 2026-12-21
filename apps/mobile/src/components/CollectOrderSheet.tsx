import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Easing,
  LayoutChangeEvent,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, fontSize, type, layout, cardStyle } from '../theme';
import { StoreAvatar } from './StoreAvatar';
import { CollectConfirmation } from './CollectConfirmation';
import { useT } from '../i18n';
import type { ActiveOrder, OrderStatusResult } from '../types';
import { api } from '../services/api';
import { useFormat } from '../utils/format';

export interface CollectOrderSheetProps {
  /** Live order from context. The sheet snapshots it on mount; afterwards only order.status is watched. */
  order: ActiveOrder;
  /** API said COLLECTED. Called synchronously right after the response, while the dark overlay is still up. */
  onCollected: (result: OrderStatusResult) => void;
  /** collect failed or timed out. Called once per failure. */
  onCollectFailed: () => void;
  /** The closing animation has FINISHED; parent unmounts the sheet now. */
  onClosed: () => void;
}

const KNOB = 56;
const THRESHOLD = 0.85;
const LOWER_MIN_HEIGHT = 195; // нижній блок однаковий до і після підтвердження: верх листа не стрибає
const OVERLAY_DELAY = 150; // ms від відпускання до темного шару (на відео - ще до кінця пігулки)
const MIN_OVERLAY = 350; // ms мінімум показувати темний шар
const COLLECT_TIMEOUT = 15000; // fetch сам не має таймауту

const NATIVE = Platform.OS !== 'web';

type Phase = 'opening' | 'idle' | 'completing' | 'processing' | 'confirmed' | 'closing';

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      (e) => {
        clearTimeout(id);
        reject(e);
      }
    );
  });
}

export function CollectOrderSheet({ order, onCollected, onCollectFailed, onClosed }: CollectOrderSheetProps) {
  const insets = useSafeAreaInsets();
  const t = useT();
  const fmt = useFormat();
  const win = useWindowDimensions();

  // Знімок: увесь текст листа береться звідси, тож перехід active -> history його не чіпає.
  const [snap] = useState(order);
  const canSwipe = snap.status !== 'RESERVED';

  // ---- фаза: у state (для рендеру) і в ref (для обробників жестів) ----
  const [phase, setPhaseState] = useState<Phase>('opening');
  const phaseRef = useRef<Phase>('opening');
  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ---- анімовані значення ----
  const sheetY = useRef(new Animated.Value(win.height)).current; // єдине значення для відкриття/закриття/перетягування
  const x = useRef(new Animated.Value(0)).current; // свайп; керує width, тому ЗАВЖДИ без native driver
  const done = useRef(new Animated.Value(0)).current; // 0 -> 1: шеврон змінюється на галочку

  const [h, setH] = useState(0); // висота листа після першого onLayout
  const hRef = useRef(0);
  const opened = useRef(false);
  const [maxX, setMaxX] = useState(0);

  // ---- життєвий цикл ----
  const alive = useRef(true);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const wait = (ms: number) =>
    new Promise<void>((resolve) => {
      timers.current.push(setTimeout(resolve, ms));
    });

  useEffect(() => {
    alive.current = true; // StrictMode монтує двічі
    return () => {
      alive.current = false;
      timers.current.forEach(clearTimeout);
      timers.current = [];
      sheetY.stopAnimation();
      x.stopAnimation();
      done.stopAnimation();
    };
  }, [sheetY, x, done]);

  // Колбеки з пропсів: завжди свіжі, а замикання жестів не застарівають.
  const cb = useRef({ onCollected, onCollectFailed, onClosed });
  cb.current = { onCollected, onCollectFailed, onClosed };

  // ---- відкриття ----
  const onSheetLayout = (e: LayoutChangeEvent) => {
    const height = e.nativeEvent.layout.height;
    hRef.current = height;
    setH(height);
    if (opened.current) return; // лише перший layout запускає анімацію
    opened.current = true;
    sheetY.setValue(height);
    Animated.timing(sheetY, {
      toValue: 0,
      duration: 450,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE,
    }).start(({ finished }) => {
      if (finished && alive.current && phaseRef.current === 'opening') setPhase('idle');
    });
  };

  // ---- закриття ----
  const close = () => {
    const p = phaseRef.current;
    if (p !== 'idle' && p !== 'confirmed' && p !== 'opening') return;
    setPhase('closing');
    sheetY.stopAnimation();
    Animated.timing(sheetY, {
      toValue: hRef.current || win.height,
      duration: 250,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: NATIVE,
    }).start(() => {
      // навіть якщо анімацію перервано: інакше лист назавжди застряг би у 'closing'
      if (alive.current) cb.current.onClosed();
    });
  };

  // ---- свайп "Swipe to collect" ----
  const springBack = () => {
    if (phaseRef.current !== 'idle') return;
    Animated.spring(x, { toValue: 0, useNativeDriver: false }).start();
  };

  const complete = async () => {
    if (phaseRef.current !== 'idle') return; // синхронний замок: другого collect не буде
    setPhase('completing');
    setError(null);
    const end = Math.max(live.current.maxX, 0);
    Animated.parallel([
      Animated.timing(x, { toValue: end, duration: 230, useNativeDriver: false }),
      Animated.timing(done, { toValue: 1, duration: 230, useNativeDriver: NATIVE }),
    ]).start();

    // Запит іде одразу, але екран позаду перемикаємо вже під темним шаром (як на відео)
    const request = withTimeout(api.collectOrder(snap.id), COLLECT_TIMEOUT, t('collect.failed'));
    request.catch(() => {}); // без unhandled rejection, поки чекаємо нижче

    await wait(OVERLAY_DELAY);
    if (!alive.current) return;
    setPhase('processing');
    const shown = wait(MIN_OVERLAY); // темний шар видно однаково довго і при успіху, і при помилці
    try {
      const result = await request;
      if (alive.current) cb.current.onCollected(result);
      await shown;
      if (!alive.current) return;
      setConfirmed(true);
      setPhase('confirmed');
    } catch (e) {
      cb.current.onCollectFailed();
      await shown;
      if (!alive.current) return;
      setError(e instanceof Error ? e.message : t('collect.failed'));
      done.setValue(0);
      setPhase('idle');
      springBack();
    }
  };

  // Усе, що потрібне PanResponder-ам, береться через ref: вони створюються один раз.
  const live = useRef({ close, complete, maxX });
  live.current = { close, complete, maxX };

  const swipePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => phaseRef.current === 'idle' && canSwipeRef.current,
      onMoveShouldSetPanResponder: () => phaseRef.current === 'idle' && canSwipeRef.current,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => x.setValue(clamp(g.dx, 0, live.current.maxX)),
      onPanResponderRelease: (_, g) => {
        const m = live.current.maxX;
        if (m > 0 && g.dx >= m * THRESHOLD) live.current.complete();
        else springBack();
      },
      onPanResponderTerminate: springBack,
    })
  ).current;
  const canSwipeRef = useRef(canSwipe);
  canSwipeRef.current = canSwipe;

  // ---- свайп вниз по верху листа (заголовок + картка закладу) ----
  const canDragDown = () => phaseRef.current === 'idle' || phaseRef.current === 'confirmed';
  const dragBack = () => {
    if (!canDragDown()) return;
    Animated.timing(sheetY, { toValue: 0, duration: 200, useNativeDriver: NATIVE }).start();
  };
  const downPan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => canDragDown() && g.dy > 6 && g.dy > Math.abs(g.dx) * 1.5,
      onPanResponderMove: (_, g) => {
        if (canDragDown()) sheetY.setValue(Math.max(0, g.dy)); // setValue перервав би анімацію закриття
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 100 || g.vy > 0.8) live.current.close();
        else dragBack();
      },
      onPanResponderTerminate: dragBack,
    })
  ).current;

  // ---- Android back (на web немає) ----
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      live.current.close(); // у completing/processing close() нічого не робить
      return true;
    });
    return () => sub.remove();
  }, []);

  // ---- замовлення змінилося ззовні (відповідь загубилась, refresh показав правду) ----
  useEffect(() => {
    if ((order.status === 'COLLECTED' || order.status === 'CANCELLED') && phaseRef.current === 'idle') {
      close();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.status, phase]);

  const onTrackLayout = (e: LayoutChangeEvent) => {
    setMaxX(Math.max(0, e.nativeEvent.layout.width - KNOB));
  };

  const backdrop = sheetY.interpolate({
    inputRange: [0, Math.max(h, 1)],
    outputRange: [0.07, 0],
    extrapolate: 'clamp',
  });
  const chevronOpacity = done.interpolate({ inputRange: [0, 0.55], outputRange: [1, 0], extrapolate: 'clamp' });
  const chevronScale = done.interpolate({ inputRange: [0, 0.55], outputRange: [1, 0.3], extrapolate: 'clamp' });
  const checkOpacity = done.interpolate({ inputRange: [0.45, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const checkScale = done.interpolate({ inputRange: [0.45, 1], outputRange: [0.3, 1], extrapolate: 'clamp' });

  const address = /polska|poland/i.test(snap.store.address)
    ? snap.store.address
    : `${snap.store.address}, ${t('collect.country')}`;

  return (
    <View style={styles.root}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: backdrop }]} />
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessible={false} />

      <Animated.View
        accessibilityViewIsModal
        onLayout={onSheetLayout}
        style={[
          styles.sheet,
          { paddingBottom: Math.max(insets.bottom, 16) + 8, opacity: h > 0 ? 1 : 0 },
          { transform: [{ translateY: sheetY }] },
        ]}
      >
        <View {...downPan.panHandlers}>
          <Text style={[type.sheetTitle, styles.title]}>{t('collect.title')}</Text>
          <View style={styles.card}>
            <View style={styles.center}>
              <StoreAvatar name={snap.store.name} logoUrl={snap.store.logoUrl} size={layout.avatarLg} />
              <Text style={[type.cardTitle, styles.centerText, styles.storeName]}>{snap.store.name}</Text>
              <Text style={[type.cardBody, styles.centerText]}>{address}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.itemRow}>
              <Text style={[type.body17, styles.itemTitle]}>
                {snap.quantity}x {snap.bag.title}
              </Text>
              <View style={styles.priceCol}>
                <Text style={type.price}>{fmt.price(snap.bag.discountedPrice)}</Text>
                <Text style={type.caption}>{t('collect.perBag')}</Text>
              </View>
            </View>
          </View>
        </View>

        <Pressable
          style={styles.closeBtn}
          onPress={close}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('common.cancel')}
        >
          <Ionicons name="close" size={24} color={colors.black} />
        </Pressable>

        <View style={styles.lower}>
          {confirmed ? (
            <CollectConfirmation />
          ) : (
            <>
              <View style={styles.warning}>
                <Ionicons name="alert-circle-outline" size={22} color={colors.black} />
                <Text style={type.body17}>{t('collect.staffWarning')}</Text>
              </View>

              <View style={styles.track} onLayout={onTrackLayout}>
                <Text style={[type.swipeLabel, styles.trackLabel]} numberOfLines={1}>
                  {canSwipe ? t('collect.swipe') : t('collect.payFirst')}
                </Text>
                <Animated.View
                  style={[styles.fill, { width: Animated.add(x, KNOB) }]}
                  accessible={canSwipe}
                  accessibilityRole="button"
                  accessibilityLabel={t('collect.swipe')}
                  accessibilityActions={[{ name: 'activate' }]}
                  onAccessibilityAction={() => live.current.complete()}
                  {...swipePan.panHandlers}
                >
                  <View style={styles.knob}>
                    <Animated.View
                      style={[styles.icon, { opacity: chevronOpacity, transform: [{ scale: chevronScale }] }]}
                    >
                      <Ionicons name="chevron-forward" size={28} color={colors.white} />
                    </Animated.View>
                    <Animated.View
                      style={[styles.icon, { opacity: checkOpacity, transform: [{ scale: checkScale }] }]}
                    >
                      <Ionicons name="checkmark" size={28} color={colors.white} />
                    </Animated.View>
                  </View>
                </Animated.View>
              </View>

              {error && <Text style={styles.error}>{error}</Text>}

              <Text style={[type.orderNumber, styles.orderNumber]}>
                {t('collect.orderNo')} {snap.pickupCode}
              </Text>
            </>
          )}
        </View>
      </Animated.View>

      {phase === 'processing' && (
        <View style={styles.overlay}>
          <View style={[styles.spinner, { bottom: Math.max(h - 56, 0) }]}>
            <ActivityIndicator size="large" color={colors.white} />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // userSelect: на web перетягування мишею виділяло текст і скасовувало жест
  root: { ...StyleSheet.absoluteFill, zIndex: 100, elevation: 100, userSelect: 'none' },
  backdrop: { backgroundColor: '#000' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.white,
    borderTopLeftRadius: layout.sheetRadius,
    borderTopRightRadius: layout.sheetRadius,
    paddingHorizontal: layout.screenPadding,
    paddingTop: 12,
  },
  closeBtn: { position: 'absolute', top: 12, right: 16, zIndex: 2 },
  title: { textAlign: 'center', marginTop: 4, marginBottom: 16, paddingHorizontal: 32 },
  card: { ...cardStyle, padding: layout.cardPadding },
  center: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
  storeName: { marginTop: 10 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.divider, marginVertical: 14 },
  // назва і ціна по центру картки, як і заклад над ними; довга назва переноситься
  itemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  itemTitle: { flexShrink: 1 },
  priceCol: { alignItems: 'center' },
  lower: { minHeight: LOWER_MIN_HEIGHT },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 40,
    marginBottom: 16,
  },
  // без overflow:hidden: заливка виступає на -2pt і перекрила б рамку
  track: {
    height: KNOB,
    borderRadius: KNOB / 2,
    borderWidth: 2,
    borderColor: colors.teal,
    backgroundColor: colors.white,
    justifyContent: 'center',
  },
  // підпис під заливкою: заливка просто закриває його, без зміни opacity
  trackLabel: { position: 'absolute', left: KNOB - 2, right: 4, textAlign: 'center' },
  fill: {
    position: 'absolute',
    left: -2,
    top: -2,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: colors.teal,
  },
  // правий край заливки = кнопка; іконки сидять у квадраті KNOB на цьому краї
  knob: { position: 'absolute', right: 0, top: 0, width: KNOB, height: KNOB },
  icon: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  error: { ...font('regular', fontSize.secondary, colors.danger), textAlign: 'center', marginTop: 10 },
  orderNumber: { textAlign: 'center', marginTop: 12 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.28)' },
  spinner: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});
