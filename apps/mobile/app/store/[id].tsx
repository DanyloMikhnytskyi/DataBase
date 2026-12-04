import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  SafeAreaView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useActiveOrder } from '../../src/context/ActiveOrderContext';
import { SurpriseBag } from '../../src/types';
import { formatPrice } from '../../src/utils/format';

export default function StoreDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { stores, reserveBag, openModal } = useActiveOrder();

  const [reserving, setReserving] = useState(false);

  const store = stores.find((s) => s.id === id);

  if (!store) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text style={styles.notFoundText}>Nie znaleziono lokalu</Text>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>Wróć</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const bag = store.surpriseBags[0];
  const isAvailable = (store.totalBagsAvailable || 0) > 0;

  const handleReserve = async () => {
    if (!bag) return;
    setReserving(true);
    try {
      // Резервуємо через API; контекст перезавантажує замовлення та заклади
      await reserveBag(store.id, bag.id);

      Alert.alert(
        'Zarezerwowano! 🎉',
        `Paczka niespodzianka jest dla Ciebie zarezerwowana. Opłać ją w oknie zamówienia, aby odebrać ją w lokalu.`,
        [
          {
            text: 'Pokaż kod odbioru',
            onPress: () => {
              router.back();
              setTimeout(() => openModal(), 300);
            },
          },
          {
            text: 'Gotowe',
            onPress: () => router.back(),
            style: 'cancel',
          },
        ]
      );
    } catch (err: any) {
      Alert.alert('Błąd', err.message || 'Nie udało się zarezerwować paczki');
    } finally {
      setReserving(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Обкладинка магазину */}
        <View style={styles.coverWrapper}>
          {store.coverUrl && (
            <Image source={{ uri: store.coverUrl }} style={styles.coverImage} resizeMode="cover" />
          )}
          <View style={styles.ratingBadge}>
            <Ionicons name="star" size={14} color="#F59E0B" />
            <Text style={styles.ratingText}>{store.rating.toFixed(1)}</Text>
          </View>
        </View>

        {/* Контент та опис */}
        <View style={styles.content}>
          <Text style={styles.storeName}>{store.name}</Text>
          <Text style={styles.storeDesc}>{store.description}</Text>

          <View style={styles.addressRow}>
            <Ionicons name="location" size={18} color="#006253" />
            <Text style={styles.addressText}>{store.address}</Text>
          </View>

          {/* Картка Сюрприз-пакету */}
          <View style={styles.bagCard}>
            <View style={styles.bagHeaderRow}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.bagTitle}>{bag?.title || 'Paczka niespodzianka'}</Text>
                <Text style={styles.bagDesc}>
                  {bag?.description ||
                    'Zawartość paczki to niespodzianka! Otrzymasz świeże i dobre jedzenie, które zostało pod koniec zmiany.'}
                </Text>
              </View>
              <View
                style={[
                  styles.stockBadge,
                  !isAvailable && { backgroundColor: '#6B7280' },
                ]}
              >
                <Text style={styles.stockBadgeText}>
                  {isAvailable ? `${store.totalBagsAvailable} dostępne` : 'Wyprzedane'}
                </Text>
              </View>
            </View>

            <View style={styles.pickupWindowBox}>
              <Ionicons name="time" size={16} color="#006253" />
              <View style={{ marginLeft: 8 }}>
                <Text style={styles.pickupWindowLabel}>Czas odbioru w sklepie:</Text>
                <Text style={styles.pickupWindowTime}>Dzisiaj, 20:00 - 21:00</Text>
              </View>
            </View>

            <View style={styles.priceRow}>
              <View>
                <Text style={styles.originalPrice}>Cena regularna: {formatPrice(bag?.originalPrice)}</Text>
                <Text style={styles.discountNotice}>Oszczędzasz ~65%</Text>
              </View>
              <Text style={styles.discountedPrice}>{formatPrice(bag?.discountedPrice)}</Text>
            </View>
          </View>

          {/* Підказка Too Good To Go */}
          <View style={styles.tipCard}>
            <Text style={{ fontSize: 24, marginRight: 10 }}>💡</Text>
            <Text style={styles.tipText}>
              Pamiętaj: ratujesz jedzenie przed wyrzuceniem! Dokładna zawartość paczki zależy od tego, co zostanie w sklepie wieczorem.
            </Text>
          </View>
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Нижня закріплена кнопка резервування */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          activeOpacity={0.88}
          disabled={!isAvailable || reserving}
          onPress={handleReserve}
          style={[
            styles.reserveButton,
            !isAvailable && { backgroundColor: '#9CA3AF' },
          ]}
        >
          {reserving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.reserveButtonText}>
              {isAvailable
                ? `Zarezerwuj za ${formatPrice(bag?.discountedPrice)}`
                : 'Wyprzedane na dziś'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#FFFFFF',
  },
  notFoundText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  backButton: {
    marginTop: 14,
    backgroundColor: '#006253',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  backButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  scroll: {
    paddingBottom: 20,
  },
  coverWrapper: {
    height: 220,
    backgroundColor: '#E5E7EB',
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  ratingBadge: {
    position: 'absolute',
    top: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    gap: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#111827',
  },
  content: {
    padding: 20,
  },
  storeName: {
    fontSize: 24,
    fontWeight: '900',
    color: '#111827',
  },
  storeDesc: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 6,
    lineHeight: 19,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    padding: 12,
    borderRadius: 14,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  addressText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
    marginLeft: 8,
    flex: 1,
  },
  bagCard: {
    backgroundColor: '#E6F0ED',
    borderRadius: 22,
    padding: 16,
    marginTop: 18,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
  },
  bagHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  bagTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
  },
  bagDesc: {
    fontSize: 12,
    color: '#4B5563',
    marginTop: 4,
    lineHeight: 17,
  },
  stockBadge: {
    backgroundColor: '#006253',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  stockBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  pickupWindowBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 10,
    borderRadius: 12,
    marginTop: 12,
  },
  pickupWindowLabel: {
    fontSize: 10,
    color: '#6B7280',
    fontWeight: '600',
  },
  pickupWindowTime: {
    fontSize: 12,
    fontWeight: '800',
    color: '#006253',
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#C6E3D8',
  },
  originalPrice: {
    fontSize: 12,
    color: '#6B7280',
    textDecorationLine: 'line-through',
  },
  discountNotice: {
    fontSize: 11,
    fontWeight: '700',
    color: '#006253',
    marginTop: 1,
  },
  discountedPrice: {
    fontSize: 24,
    fontWeight: '900',
    color: '#006253',
  },
  tipCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFBEB',
    padding: 14,
    borderRadius: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#FEF3C7',
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    color: '#92400E',
    lineHeight: 17,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 14,
    paddingBottom: Platform.OS === 'ios' ? 28 : 14,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 8,
  },
  reserveButton: {
    height: 52,
    borderRadius: 16,
    backgroundColor: '#006253',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reserveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
