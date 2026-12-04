import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Share,
  StyleSheet,
  SafeAreaView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useActiveOrder } from '../../src/context/ActiveOrderContext';
import { OrderActions } from '../../src/components/OrderActions';
import { formatPickupWindow, formatPrice, STATUS_LABELS } from '../../src/utils/format';

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { activeOrders, isLoading } = useActiveOrder();

  // Окремого запиту «замовлення за id» немає — шукаємо серед активних
  const currentOrder = activeOrders.find((o) => o.id === id) || null;

  const handleShare = async () => {
    if (!currentOrder) return;
    try {
      await Share.share({
        message: `Mój kod odbioru paczki niespodzianki w "${currentOrder.store.name}": ${currentOrder.pickupCode}`,
      });
    } catch (e) {
      console.log(e);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#006253" />
      </View>
    );
  }

  if (!currentOrder) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.statusTitle}>Nie znaleziono zamówienia</Text>
        <Text style={styles.statusSub}>Zostało już zrealizowane, anulowane lub nie należy do Ciebie</Text>
        <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={[styles.homeBtn, { marginTop: 16, flex: 0, paddingHorizontal: 24 }]}>
          <Text style={styles.homeBtnText}>Strona główna</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Статус підтвердження */}
        <View style={styles.statusBox}>
          <View style={styles.checkCircle}>
            <Ionicons name="checkmark-circle" size={42} color="#006253" />
          </View>
          <Text style={styles.statusTitle}>
            {currentOrder.status === 'RESERVED' ? 'Zamówienie zarezerwowane' : 'Zamówienie: ' + (STATUS_LABELS[currentOrder.status] || '').toLowerCase()}
          </Text>
          <Text style={styles.statusSub}>
            Pokaż ten kod pracownikowi lokalu przy odbiorze
          </Text>
        </View>

        {/* Цифровий квиток із кодом видачі */}
        <View style={styles.ticketCard}>
          <Text style={styles.ticketSub}>TWÓJ CYFROWY KOD ODBIORU</Text>
          <View style={styles.codeBadge}>
            <Text style={styles.codeText}>{currentOrder.pickupCode}</Text>
          </View>
          <Text style={styles.ticketHint}>
            Pracownik sprawdzi ten numer w systemie kasowym
          </Text>
        </View>

        {/* Деталі закладу */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>MIEJSCE I CZAS ODBIORU</Text>
          <Text style={styles.storeName}>{currentOrder.store.name}</Text>
          <Text style={styles.storeAddress}>{currentOrder.store.address}</Text>

          <View style={styles.pickupTimeRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="time" size={18} color="#006253" />
              <View style={{ marginLeft: 8 }}>
                <Text style={styles.pickupLabel}>Okno odbioru:</Text>
                <Text style={styles.pickupTime}>
                  {formatPickupWindow(currentOrder.pickupStartTime, currentOrder.pickupEndTime)}
                </Text>
              </View>
            </View>
            <View style={styles.readyBadge}>
              <Text style={styles.readyBadgeText}>{STATUS_LABELS[currentOrder.status]}</Text>
            </View>
          </View>
        </View>

        {/* Склад замовлення */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>SZCZEGÓŁY ZAMÓWIENIA</Text>
          <View style={styles.bagRow}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.bagTitle}>{currentOrder.bag.title}</Text>
              <Text style={styles.bagQty}>Ilość: {currentOrder.quantity} szt.</Text>
            </View>
            <Text style={styles.bagPrice}>{formatPrice(currentOrder.totalPrice)}</Text>
          </View>
        </View>

        <View style={{ marginTop: 14 }}>
          <OrderActions order={currentOrder} onCancelled={() => router.replace('/(tabs)')} />
        </View>

        {/* Кнопки дій */}
        <View style={styles.actionsRow}>
          <TouchableOpacity onPress={handleShare} style={styles.shareBtn}>
            <Ionicons name="share-social-outline" size={18} color="#374151" />
            <Text style={styles.shareBtnText}>Udostępnij kod</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={styles.homeBtn}>
            <Ionicons name="home-outline" size={18} color="#FFFFFF" />
            <Text style={styles.homeBtnText}>Strona główna</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F9FAFB',
  },
  scroll: {
    padding: 20,
    paddingBottom: 40,
  },
  statusBox: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  checkCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#111827',
  },
  statusSub: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
    textAlign: 'center',
  },
  ticketCard: {
    backgroundColor: '#006253',
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    marginVertical: 10,
    shadowColor: '#006253',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
  ticketSub: {
    fontSize: 11,
    fontWeight: '800',
    color: '#A7F3D0',
    letterSpacing: 1.2,
  },
  codeBadge: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 26,
    paddingVertical: 10,
    borderRadius: 16,
    marginVertical: 12,
    borderWidth: 2,
    borderColor: '#D1FAE5',
  },
  codeText: {
    fontSize: 32,
    fontWeight: '900',
    color: '#006253',
    letterSpacing: 4,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  ticketHint: {
    fontSize: 11,
    color: '#D1FAE5',
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: '#F0F2F1',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#9CA3AF',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  storeName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
  },
  storeAddress: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  pickupTimeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  pickupLabel: {
    fontSize: 10,
    color: '#6B7280',
  },
  pickupTime: {
    fontSize: 12,
    fontWeight: '800',
    color: '#006253',
  },
  readyBadge: {
    backgroundColor: '#E6F0ED',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  readyBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#006253',
  },
  bagRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  bagTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  bagQty: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  bagPrice: {
    fontSize: 18,
    fontWeight: '900',
    color: '#006253',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  shareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 6,
  },
  shareBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
  },
  homeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: 14,
    backgroundColor: '#006253',
    gap: 6,
  },
  homeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
