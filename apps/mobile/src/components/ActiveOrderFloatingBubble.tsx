import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useActiveOrder } from '../context/ActiveOrderContext';
import { OrderDetailsModal } from './OrderDetailsModal';
import { formatTime } from '../utils/format';

export const ActiveOrderFloatingBubble: React.FC = () => {
  const { activeOrder, openModal } = useActiveOrder();

  // Пульсуюча анімація зовнішнього кільця (Pulsing Halo)
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(0.7)).current;

  // Анімація появи самого віджета
  const scaleIn = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (activeOrder && (activeOrder.status === 'RESERVED' || activeOrder.status === 'PAID')) {
      Animated.spring(scaleIn, {
        toValue: 1,
        damping: 12,
        stiffness: 150,
        useNativeDriver: true,
      }).start();

      const pulseLoop = Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(pulseAnim, {
              toValue: 1.25,
              duration: 1400,
              useNativeDriver: true,
            }),
            Animated.timing(pulseAnim, {
              toValue: 1,
              duration: 1400,
              useNativeDriver: true,
            }),
          ]),
          Animated.sequence([
            Animated.timing(opacityAnim, {
              toValue: 0.15,
              duration: 1400,
              useNativeDriver: true,
            }),
            Animated.timing(opacityAnim, {
              toValue: 0.7,
              duration: 1400,
              useNativeDriver: true,
            }),
          ]),
        ])
      );

      pulseLoop.start();
      return () => pulseLoop.stop();
    } else {
      Animated.timing(scaleIn, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [activeOrder]);

  if (!activeOrder || (activeOrder.status !== 'RESERVED' && activeOrder.status !== 'PAID')) {
    return null;
  }

  const logoUrl = activeOrder.store.logoUrl;

  return (
    <>
      <Animated.View
        style={[
          styles.container,
          {
            transform: [{ scale: scaleIn }],
          },
        ]}
      >
        {/* Пульсуючий зелений ореол навколо кружка */}
        <Animated.View
          style={[
            styles.pulseHalo,
            {
              transform: [{ scale: pulseAnim }],
              opacity: opacityAnim,
            },
          ]}
        />

        {/* Основний круглий віджет */}
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={openModal}
          style={styles.bubble}
        >
          {logoUrl ? (
            <Image
              source={{ uri: logoUrl }}
              style={styles.storeLogo}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.fallbackLogo}>
              <Ionicons name="bag" size={26} color="#006253" />
            </View>
          )}

          {/* Маленька зелена крапка активності */}
          <View style={styles.activeDot} />
        </TouchableOpacity>

        {/* Нижній бейдж з часом видачі */}
        <View style={styles.timeBadge}>
          <Ionicons name="time" size={10} color="#FFFFFF" style={{ marginRight: 2 }} />
          <Text style={styles.timeBadgeText}>{formatTime(activeOrder.pickupStartTime)}</Text>
        </View>
      </Animated.View>

      {/* Модальне вікно активного замовлення */}
      <OrderDetailsModal />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 88 : 74,
    right: 18,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
    elevation: 16,
  },
  pulseHalo: {
    position: 'absolute',
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#006253',
  },
  bubble: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FFFFFF',
    borderWidth: 3.5,
    borderColor: '#006253',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 14,
    overflow: 'hidden',
  },
  storeLogo: {
    width: 58,
    height: 58,
    borderRadius: 29,
  },
  fallbackLogo: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#E6F0ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  timeBadge: {
    position: 'absolute',
    bottom: -6,
    backgroundColor: '#006253',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 4,
  },
  timeBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
});
