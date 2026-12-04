import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  Image,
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
import { formatPickupWindow, formatPrice } from '../utils/format';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SLIDER_WIDTH = SCREEN_WIDTH - 48;
const THUMB_SIZE = 54;
const SWIPE_THRESHOLD = SLIDER_WIDTH - THUMB_SIZE - 10;

export const OrderDetailsModal: React.FC = () => {
  const { activeOrder, isModalVisible, closeModal, redeemOrder, refresh } = useActiveOrder();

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
        Alert.alert('Mapy', activeOrder.store.address);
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
              <Text style={styles.headerTitle}>Aktywne zamówienie</Text>
              <Text style={styles.headerSubtitle}>
                Pokaż kod pracownikowi przy odbiorze
              </Text>
            </View>
            <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
              <Ionicons name="close" size={20} color="#6B7280" />
            </TouchableOpacity>
          </View>

          {isSuccess ? (
            /* Екран успішного отримання (Celebration State) */
            <View style={styles.successContainer}>
              <View style={styles.successIconCircle}>
                <Ionicons name="checkmark-done" size={44} color="#006253" />
              </View>
              <Text style={styles.successTitle}>Smacznego! 🎉</Text>
              <Text style={styles.successDesc}>
                Właśnie uratowałeś paczkę pysznego jedzenia przed zmarnowaniem. Dziękujemy!
              </Text>
              <TouchableOpacity
                onPress={handleClose}
                style={styles.successCloseBtn}
              >
                <Text style={styles.successCloseText}>Super, zamknij</Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* Основний екран з деталями та кодом */
            <View style={styles.content}>
              {/* Картка закладу та адреси */}
              <View style={styles.storeCard}>
                {activeOrder.store.logoUrl ? (
                  <Image
                    source={{ uri: activeOrder.store.logoUrl }}
                    style={styles.storeLogo}
                  />
                ) : (
                  <View style={[styles.storeLogo, { backgroundColor: '#E6F0ED' }]} />
                )}
                <View style={styles.storeInfo}>
                  <Text style={styles.storeName}>{activeOrder.store.name}</Text>
                  <Text style={styles.storeAddress} numberOfLines={1}>
                    {activeOrder.store.address}
                  </Text>
                  <TouchableOpacity
                    onPress={handleOpenMap}
                    style={styles.mapButton}
                  >
                    <Ionicons name="map-outline" size={13} color="#006253" />
                    <Text style={styles.mapButtonText}>Wyznacz trasę</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Вікно видачі */}
              <View style={styles.pickupWindowRow}>
                <View style={styles.pickupTimeBox}>
                  <Ionicons name="time" size={16} color="#006253" />
                  <View style={{ marginLeft: 8 }}>
                    <Text style={styles.pickupLabel}>Okno odbioru:</Text>
                    <Text style={styles.pickupValue}>
                      {formatPickupWindow(activeOrder.pickupStartTime, activeOrder.pickupEndTime)}
                    </Text>
                  </View>
                </View>
                <View style={styles.readyBadge}>
                  <View style={styles.pulseDot} />
                  <Text style={styles.readyBadgeText}>
                    {activeOrder.status === 'RESERVED'
                      ? 'Oczekuje na płatność'
                      : activeOrder.pickupState === 'READY_NOW'
                      ? 'Odbierz teraz'
                      : activeOrder.pickupState === 'OVERDUE'
                      ? 'Czas odbioru minął'
                      : 'Jeszcze nie czas odbioru'}
                  </Text>
                </View>
              </View>

              {/* Великий цифровий код видачі (Ticket Card) */}
              <View style={styles.ticketCard}>
                <Text style={styles.ticketLabel}>KOD ODBIORU W SKLEPIE</Text>
                <View style={styles.codeContainer}>
                  <Text style={styles.codeText}>{activeOrder.pickupCode}</Text>
                </View>
                <Text style={styles.ticketHint}>
                  Kasjer potwierdzi ten numer przed wydaniem paczki
                </Text>

                <View style={styles.ticketDashes} />

                <View style={styles.bagDetailsRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bagTitle}>{activeOrder.bag.title}</Text>
                    <Text style={styles.bagQty}>Ilość: {activeOrder.quantity} szt.</Text>
                  </View>
                  <Text style={styles.bagPrice}>{formatPrice(activeOrder.totalPrice)}</Text>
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
                      {isRedeeming
                        ? 'Potwierdzanie...'
                        : 'Przesuń przy odbiorze w sklepie >>>'}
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
                      <Ionicons name="arrow-forward" size={24} color="#006253" />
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
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 20,
  },
  dragHandleWrapper: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  dragHandle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E5E7EB',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#111827',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingTop: 12,
  },
  storeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  storeLogo: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  storeInfo: {
    marginLeft: 12,
    flex: 1,
  },
  storeName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },
  storeAddress: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 1,
  },
  mapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  mapButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#006253',
  },
  pickupWindowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#E6F0ED',
    borderRadius: 14,
    padding: 10,
    marginTop: 12,
  },
  pickupTimeBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pickupLabel: {
    fontSize: 10,
    color: '#004D3C',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  pickupValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#006253',
  },
  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 5,
  },
  pulseDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  readyBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#006253',
  },
  ticketCard: {
    backgroundColor: '#006253',
    borderRadius: 20,
    padding: 16,
    marginTop: 14,
    alignItems: 'center',
    shadowColor: '#006253',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
  ticketLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#A7F3D0',
    letterSpacing: 1.2,
  },
  codeContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 14,
    marginVertical: 10,
    borderWidth: 2,
    borderColor: '#D1FAE5',
  },
  codeText: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 4,
    color: '#006253',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  ticketHint: {
    fontSize: 11,
    color: '#E6F0ED',
    textAlign: 'center',
  },
  ticketDashes: {
    width: '100%',
    height: 1,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    marginVertical: 12,
  },
  bagDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  bagTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  bagQty: {
    fontSize: 11,
    color: '#D1FAE5',
    marginTop: 2,
  },
  bagPrice: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FDE68A',
  },
  sliderContainer: {
    marginTop: 18,
    alignItems: 'center',
  },
  sliderTrack: {
    width: SLIDER_WIDTH,
    height: THUMB_SIZE + 6,
    backgroundColor: '#E5E7EB',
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
    backgroundColor: '#006253',
    borderRadius: (THUMB_SIZE + 6) / 2,
  },
  sliderHintText: {
    position: 'absolute',
    alignSelf: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5563',
    letterSpacing: 0.2,
  },
  sliderThumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  successContainer: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  successIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#111827',
  },
  successDesc: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    paddingHorizontal: 20,
    marginTop: 8,
    lineHeight: 19,
  },
  successCloseBtn: {
    marginTop: 24,
    backgroundColor: '#006253',
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 16,
  },
  successCloseText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
