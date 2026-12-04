import React from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Store } from '../types';
import { useActiveOrder } from '../context/ActiveOrderContext';
import { formatPrice } from '../utils/format';

interface SurpriseBagCardProps {
  store: Store;
  variant?: 'carousel' | 'list';
  style?: ViewStyle;
}

export const SurpriseBagCard: React.FC<SurpriseBagCardProps> = ({
  store,
  variant = 'carousel',
  style,
}) => {
  const router = useRouter();
  const { toggleFavorite } = useActiveOrder();

  const mainBag = store.surpriseBags[0];
  const bagsLeft = store.totalBagsAvailable ?? 0;
  const isAvailable = bagsLeft > 0;
  const isUrgent = bagsLeft > 0 && bagsLeft <= 2;

  const isCarousel = variant === 'carousel';

  const handlePress = () => {
    router.push(`/store/${store.id}`);
  };

  const handleFavoritePress = (e: any) => {
    e.stopPropagation?.();
    toggleFavorite(store.id);
  };

  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={handlePress}
      style={[
        styles.card,
        isCarousel ? styles.cardCarousel : styles.cardList,
        style,
      ]}
    >
      {/* Верхня частина з фотографією */}
      <View style={[styles.imageContainer, isCarousel ? styles.imageCarousel : styles.imageList]}>
        {store.coverUrl ? (
          <Image
            source={{ uri: store.coverUrl }}
            style={styles.image}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.image, styles.placeholderImage]} />
        )}

        {/* Затемнення зверху для читабельності кнопок */}
        <View style={styles.topGradient} />

        {/* Бейдж кількості або статусу "Розпродано" */}
        <View
          style={[
            styles.badgeQuantity,
            !isAvailable
              ? styles.badgeSoldOut
              : isUrgent
              ? styles.badgeUrgent
              : styles.badgeAvailable,
          ]}
        >
          <Ionicons
            name={isAvailable ? 'bag-handle' : 'close-circle'}
            size={12}
            color="#FFFFFF"
            style={{ marginRight: 4 }}
          />
          <Text style={styles.badgeText}>
            {isAvailable ? `Zostało ${bagsLeft} szt.` : 'Wyprzedane'}
          </Text>
        </View>

        {/* Кнопка "Улюблене" */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleFavoritePress}
          style={styles.favoriteButton}
        >
          <Ionicons
            name={store.isFavorite ? 'heart' : 'heart-outline'}
            size={18}
            color={store.isFavorite ? '#EB6D53' : '#FFFFFF'}
          />
        </TouchableOpacity>

        {/* Дистанція */}
        {store.distanceKm !== undefined && store.distanceKm !== null && (
          <View style={styles.distanceBadge}>
            <Ionicons name="navigate" size={10} color="#FFFFFF" />
            <Text style={styles.distanceText}>{store.distanceKm} km</Text>
          </View>
        )}

        {/* Круглий логотип магазину */}
        {store.logoUrl && (
          <View style={styles.logoWrapper}>
            <Image
              source={{ uri: store.logoUrl }}
              style={styles.logoImage}
              resizeMode="cover"
            />
          </View>
        )}
      </View>

      {/* Текстовий контент картки */}
      <View style={styles.content}>
        <View style={styles.headerRow}>
          <Text style={styles.storeName} numberOfLines={1}>
            {store.name}
          </Text>
          <View style={styles.ratingBadge}>
            <Ionicons name="star" size={11} color="#F59E0B" />
            <Text style={styles.ratingText}>{store.rating.toFixed(1)}</Text>
          </View>
        </View>

        <Text style={styles.bagTitle} numberOfLines={1}>
          {mainBag?.title || 'Paczka niespodzianka'}
        </Text>

        {/* Час видачі */}
        <View style={styles.pickupRow}>
          <Ionicons name="time-outline" size={13} color="#006253" />
          <Text style={styles.pickupTime} numberOfLines={1}>
            Dzisiaj 20:00 - 21:00
          </Text>
        </View>

        {/* Ціни: стара перекреслена та нова зі знижкою */}
        <View style={styles.priceFooter}>
          <View style={styles.priceGroup}>
            <Text style={styles.originalPrice}>
              {formatPrice(mainBag?.originalPrice || 320)}
            </Text>
            <Text style={styles.discountedPrice}>
              {formatPrice(mainBag?.discountedPrice || 110)}
            </Text>
          </View>

          {mainBag && (
            <View style={styles.discountPill}>
              <Text style={styles.discountPillText}>
                -{Math.round(
                  ((mainBag.originalPrice - mainBag.discountedPrice) /
                    mainBag.originalPrice) *
                    100
                )}
                %
              </Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#F0F2F1',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
  },
  cardCarousel: {
    width: 260,
    marginRight: 14,
  },
  cardList: {
    width: '100%',
    marginBottom: 16,
  },
  imageContainer: {
    position: 'relative',
    backgroundColor: '#E5E7EB',
  },
  imageCarousel: {
    height: 140,
  },
  imageList: {
    height: 160,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholderImage: {
    backgroundColor: '#D1D5DB',
  },
  topGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 48,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  badgeQuantity: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeAvailable: {
    backgroundColor: '#006253',
  },
  badgeUrgent: {
    backgroundColor: '#EB6D53',
  },
  badgeSoldOut: {
    backgroundColor: 'rgba(55, 65, 81, 0.9)',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  favoriteButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  distanceBadge: {
    position: 'absolute',
    bottom: 8,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 3,
  },
  distanceText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
  },
  logoWrapper: {
    position: 'absolute',
    bottom: -18,
    left: 14,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  content: {
    padding: 14,
    paddingTop: 22,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  storeName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
    flex: 1,
    marginRight: 6,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 3,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  bagTitle: {
    fontSize: 12,
    color: '#4B5563',
    marginTop: 2,
  },
  pickupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E6F0ED',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 8,
    gap: 4,
  },
  pickupTime: {
    fontSize: 11,
    fontWeight: '600',
    color: '#006253',
    flex: 1,
  },
  priceFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  priceGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  originalPrice: {
    fontSize: 12,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
    fontWeight: '500',
  },
  discountedPrice: {
    fontSize: 18,
    fontWeight: '900',
    color: '#006253',
  },
  discountPill: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  discountPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#EB6D53',
  },
});
