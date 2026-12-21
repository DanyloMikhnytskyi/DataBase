import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Animated,
  PanResponder,
  Dimensions,
  Linking,
  Platform,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useActiveOrder } from '../context/ActiveOrderContext';
import { OrderActions } from './OrderActions';
import { StoreAvatar } from './StoreAvatar';
import { useT } from '../i18n';
import { useFormat } from '../utils/format';
import { cardStyle, colors, font, fontSize, layout, tileStyle, type } from '../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SLIDER_WIDTH = SCREEN_WIDTH - 2 * layout.screenPadding;
const THUMB_SIZE = 54;
const SWIPE_THRESHOLD = SLIDER_WIDTH - THUMB_SIZE - 10;

export const OrderDetailsModal: React.FC = () => {
  const { activeOrder, isModalVisible, closeModal, redeemOrder, refresh } = useActiveOrder();
  const t = useT();
  const fmt = useFormat();

  const [isSuccess, setIsSuccess] = useState(false);
  const [isRedeeming, setIsRedeeming] = useState(false);

  // Анімації слайдера
  const panX = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(SCREEN_WIDTH)).current;

  useEffect(() => {
    if (isModalVisible) {
      setIsSuccess(false);
      panX.setValue(0);
      Animated.spring(slideAnim, {
        toValue: 0,
        damping: 18,
        stiffness: 120,
        useNativeDriver: true,
      }).start();
    }
  }, [isModalVisible]);

  const handleClose = () => {
    Animated.timing(slideAnim, {
      toValue: SCREEN_WIDTH,
      duration: 220,
      useNativeDriver: true,
    }).start(() => {
      closeModal();
      // Після видачі замовлення зникає зі списку активних — оновлюємо дані
      if (isSuccess) refresh();
      setIsSuccess(false);
      panX.setValue(0);
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gestureState) => {
        if (isSuccess || isRedeeming) return;
        const newX = Math.max(0, Math.min(gestureState.dx, SWIPE_THRESHOLD));
        panX.setValue(newX);
      },
      onPanResponderRelease: async (_, gestureState) => {
        if (isSuccess || isRedeeming) return;
        if (gestureState.dx >= SWIPE_THRESHOLD * 0.82) {
          // Успішний свайп
          Animated.spring(panX, {
            toValue: SWIPE_THRESHOLD,
            damping: 15,
            stiffness: 150,
            useNativeDriver: false,
          }).start();

          setIsRedeeming(true);
          const ok = await redeemOrder();
          setIsRedeeming(false);
          if (ok) {
            setIsSuccess(true);
          } else {
            // Помилка (напр. поза вікном видачі) — повертаємо повзунок на початок
            Animated.spring(panX, {
              toValue: 0,
              damping: 15,
              stiffness: 150,
              useNativeDriver: false,
            }).start();
          }
        } else {
          // Повернення слайдера на початок
          Animated.spring(panX, {
            toValue: 0,
            damping: 15,
            stiffness: 150,
            useNativeDriver: false,
          }).start();
        }
      },
    })
  ).current;

  if (!activeOrder) return null;

  const handleOpenMap = () => {
    const lat = activeOrder.store.latitude || 51.1100;
    const lng = activeOrder.store.longitude || 17.0320;
    const label = encodeURIComponent(activeOrder.store.name);
    const url = Platform.select({
      ios: `maps:0,0?q=${label}@${lat},${lng}`,
      android: `geo:0,0?q=${lat},${lng}(${label})`,
      default: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    });
    if (url) {
      Linking.openURL(url).catch(() => {
        Alert.alert(t('modal.mapsTitle'), activeOrder.store.address);
      });
    }
  };

  return (
    <Modal
      visible={isModalVisible}
      transparent
      animationType="none"
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        {/* Клікабельний фон для закриття */}
        <TouchableOpacity
          activeOpacity={1}
          style={styles.backdrop}
          onPress={handleClose}
        />

        {/* Нижня шторка (Bottom Sheet) */}
        <Animated.View
          style={[
            styles.sheetContainer,
            { transform: [{ translateY: slideAnim }] },
          ]}
        >
          {/* Індикатор перетягування (Drag Handle) */}
          <View style={styles.dragHandleWrapper}>
            <View style={styles.dragHandle} />
          </View>

          {/* Заголовок модального вікна */}
          <View style={styles.header}>
            <View>
              <Text style={type.sheetTitle}>{t('modal.title')}</Text>
              <Text style={styles.headerSubtitle}>{t('modal.subtitle')}</Text>
            </View>
            <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
              <Ionicons name="close" size={20} color={colors.grey} />
            </TouchableOpacity>
          </View>

          {isSuccess ? (
            /* Екран успішного отримання (Celebration State) */
            <View style={styles.successContainer}>
              <View style={styles.successIconCircle}>
                <Ionicons name="checkmark-done" size={44} color={colors.teal} />
              </View>
              <Text style={type.sheetTitle}>{t('modal.successTitle')}</Text>
              <Text style={styles.successDesc}>{t('modal.successBody')}</Text>
              <TouchableOpacity
                onPress={handleClose}
                style={styles.successCloseBtn}
              >
                <Text style={type.buttonLabel}>{t('modal.successClose')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* Основний екран з деталями та кодом */
            <View style={styles.content}>
              {/* Картка закладу та адреси */}
              <View style={styles.storeCard}>
                <StoreAvatar name={activeOrder.store.name} logoUrl={activeOrder.store.logoUrl} size={layout.avatarMd} />
                <View style={styles.storeInfo}>
                  <Text style={type.cardTitle}>{activeOrder.store.name}</Text>
                  <Text style={styles.storeAddress} numberOfLines={1}>
                    {activeOrder.store.address}
                  </Text>
                  <TouchableOpacity
                    onPress={handleOpenMap}
                    style={styles.mapButton}
                  >
                    <Ionicons name="map-outline" size={13} color={colors.teal} />
                    <Text style={styles.mapButtonText}>{t('modal.route')}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Вікно видачі */}
              <View style={styles.pickupWindowRow}>
                <View style={styles.pickupTimeBox}>
                  <Ionicons name="time" size={16} color={colors.teal} />
                  <View style={{ marginLeft: 8 }}>
                    <Text style={styles.pickupLabel}>{t('modal.pickupWindow')}</Text>
                    <Text style={styles.pickupValue}>
                      {fmt.pickupWindow(activeOrder.pickupStartTime, activeOrder.pickupEndTime)}
                    </Text>
                  </View>
                </View>
                <View style={styles.readyBadge}>
                  <View style={styles.pulseDot} />
                  <Text style={styles.readyBadgeText} numberOfLines={1}>
                    {activeOrder.status === 'RESERVED'
                      ? t('modal.awaitingPayment')
                      : activeOrder.pickupState === 'READY_NOW'
                      ? t('modal.readyNow')
                      : activeOrder.pickupState === 'OVERDUE'
                      ? t('modal.overdue')
                      : t('modal.notYet')}
                  </Text>
                </View>
              </View>

              {/* Великий цифровий код видачі (Ticket Card) */}
              <View style={styles.ticketCard}>
                <Text style={styles.ticketLabel}>{t('modal.ticketLabel')}</Text>
                <View style={styles.codeContainer}>
                  <Text style={styles.codeText}>{activeOrder.pickupCode}</Text>
                </View>
                <Text style={styles.ticketHint}>{t('modal.ticketHint')}</Text>

                <View style={styles.ticketDashes} />

                <View style={styles.bagDetailsRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bagTitle}>{activeOrder.bag.title}</Text>
                    <Text style={styles.bagQty}>{t('modal.quantity', { count: activeOrder.quantity })}</Text>
                  </View>
                  <Text style={styles.bagPrice}>{fmt.price(activeOrder.totalPrice)}</Text>
                </View>
              </View>

              {activeOrder.status === 'PAID' && (
                <>
                {/* Слайдер-свайпер для отримання (Swipe to Redeem Slider) */}
                <View style={styles.sliderContainer}>
                  <View style={styles.sliderTrack}>
                    {/* Заповнення зеленим кольором під час протягування */}
                    <Animated.View
                      style={[
                        styles.sliderProgress,
                        {
                          width: Animated.add(panX, THUMB_SIZE),
                        },
                      ]}
                    />

                    {/* Підказка під повзунком */}
                    <Text style={styles.sliderHintText}>
                      {isRedeeming ? t('modal.confirming') : t('modal.swipe')}
                    </Text>

                    {/* Повзунок (Thumb) */}
                    <Animated.View
                      {...panResponder.panHandlers}
                      style={[
                        styles.sliderThumb,
                        {
                          transform: [{ translateX: panX }],
                        },
                      ]}
                    >
                      <Ionicons name="arrow-forward" size={24} color={colors.teal} />
                    </Animated.View>
                  </View>
                </View>
                </>
              )}

              <View style={{ marginTop: 14 }}>
                <OrderActions order={activeOrder} onCancelled={handleClose} />
              </View>
            </View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheetContainer: {
    backgroundColor: colors.white,
    borderTopLeftRadius: layout.sheetRadius,
    borderTopRightRadius: layout.sheetRadius,
    paddingHorizontal: layout.screenPadding,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
  },
  dragHandleWrapper: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  dragHandle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.cardBorder,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  headerSubtitle: {
    ...type.secondary,
    marginTop: 2,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingTop: 12,
  },
  storeCard: {
    ...cardStyle,
    flexDirection: 'row',
    alignItems: 'center',
    padding: layout.cardPadding,
  },
  storeInfo: {
    marginLeft: 12,
    flex: 1,
  },
  storeAddress: {
    ...type.secondary,
    marginTop: 1,
  },
  mapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  mapButtonText: {
    ...font('medium', fontSize.secondary, colors.teal),
  },
  pickupWindowRow: {
    ...tileStyle,
    borderRadius: layout.cardRadius,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    marginTop: 12,
    gap: 8,
  },
  pickupTimeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  pickupLabel: {
    ...type.caption,
    textTransform: 'uppercase',
  },
  pickupValue: {
    ...type.bodyMedium,
  },
  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: layout.pillRadius,
    gap: 5,
    flexShrink: 1,
  },
  pulseDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.teal,
  },
  readyBadgeText: {
    ...font('medium', fontSize.caption, colors.teal),
    flexShrink: 1,
  },
  ticketCard: {
    backgroundColor: colors.teal,
    borderRadius: layout.tileRadius,
    padding: layout.cardPadding,
    marginTop: 14,
    alignItems: 'center',
  },
  ticketLabel: {
    ...font('bold', fontSize.caption, colors.white),
    letterSpacing: 1.2,
  },
  codeContainer: {
    backgroundColor: colors.white,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: layout.cardRadius,
    marginVertical: 10,
  },
  codeText: {
    // великий код видачі: свідомо поза шкалою fontSize
    fontSize: 28,
    letterSpacing: 4,
    color: colors.teal,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontWeight: '700',
  },
  ticketHint: {
    ...font('regular', fontSize.caption, colors.white),
    textAlign: 'center',
  },
  ticketDashes: {
    width: '100%',
    height: 1,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    marginVertical: 12,
  },
  bagDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    gap: 8,
  },
  bagTitle: {
    ...font('bold', fontSize.secondary, colors.white),
  },
  bagQty: {
    ...font('regular', fontSize.caption, colors.white),
    marginTop: 2,
  },
  bagPrice: {
    ...font('bold', fontSize.section, colors.white),
  },
  sliderContainer: {
    marginTop: 18,
    alignItems: 'center',
  },
  sliderTrack: {
    width: SLIDER_WIDTH,
    height: THUMB_SIZE + 6,
    backgroundColor: colors.tile,
    borderRadius: (THUMB_SIZE + 6) / 2,
    justifyContent: 'center',
    padding: 3,
    position: 'relative',
    overflow: 'hidden',
  },
  sliderProgress: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: colors.teal,
    borderRadius: (THUMB_SIZE + 6) / 2,
  },
  sliderHintText: {
    position: 'absolute',
    alignSelf: 'center',
    ...font('medium', fontSize.secondary, colors.grey),
  },
  sliderThumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  successContainer: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  successIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.tile,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  successDesc: {
    ...type.secondary,
    textAlign: 'center',
    paddingHorizontal: layout.screenPadding,
    marginTop: 8,
    lineHeight: 19,
  },
  successCloseBtn: {
    marginTop: 24,
    backgroundColor: colors.teal,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: layout.pillRadius,
  },
});
