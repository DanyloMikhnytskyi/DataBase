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
import { useT } from '../i18n';
import { useFormat } from '../utils/format';
import { StoreAvatar } from './StoreAvatar';
import { cardStyle, colors, layout, type, font, fontSize } from '../theme';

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
  const t = useT();
  const fmt = useFormat();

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
            color={colors.white}
            style={{ marginRight: 4 }}
          />
          <Text style={styles.badgeText}>
            {isAvailable ? t('bag.left', { n: bagsLeft }) : t('bag.soldOut')}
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
            color={store.isFavorite ? colors.danger : colors.white}
          />
        </TouchableOpacity>

        {/* Дистанція */}
        {store.distanceKm !== undefined && store.distanceKm !== null && (
          <View style={styles.distanceBadge}>
            <Ionicons name="navigate" size={10} color={colors.white} />
            <Text style={styles.distanceText}>{store.distanceKm} km</Text>
          </View>
        )}

        {/* Круглий логотип магазину */}
        <View style={styles.logoWrapper}>
          <StoreAvatar name={store.name} logoUrl={store.logoUrl} size={layout.avatarSm} />
        </View>
      </View>

      {/* Текстовий контент картки */}
      <View style={styles.content}>
        <View style={styles.headerRow}>
          <Text style={styles.storeName} numberOfLines={1}>
            {store.name}
          </Text>
          <View style={styles.ratingBadge}>
            <Ionicons name="star" size={11} color={colors.teal} />
            <Text style={styles.ratingText}>{store.rating.toFixed(1)}</Text>
          </View>
        </View>

        <Text style={styles.bagTitle} numberOfLines={1}>
          {mainBag?.title || t('bag.defaultTitle')}
        </Text>

        {/* Час видачі */}
        {mainBag && (
          <View style={styles.pickupRow}>
            <Ionicons name="time-outline" size={13} color={colors.teal} />
            <Text style={styles.pickupTime} numberOfLines={1}>
              {t('bag.collect', {
                window: fmt.pickupWindow(mainBag.pickupStartTime, mainBag.pickupEndTime),
              })}
            </Text>
          </View>
        )}

        {/* Ціни: показуємо лише якщо є пакет */}
        {mainBag && (
          <>
            {/* Пунктирна лінія (iOS не малює dashed з одного боку, тому обгортка) */}
            <View style={styles.dashedWrap}>
              <View style={styles.dashedLine} />
            </View>
            <View style={styles.priceFooter}>
              <View>
                <View style={styles.priceGroup}>
                  <Text style={type.priceStrike}>{fmt.price(mainBag.originalPrice)}</Text>
                  <Text style={styles.discountedPrice}>{fmt.price(mainBag.discountedPrice)}</Text>
                </View>
                <Text style={type.caption}>{t('bag.perBag')}</Text>
              </View>
              {mainBag.originalPrice > 0 && (
                <View style={styles.discountPill}>
                  <Text style={styles.discountPillText}>
                    -{Math.round(((mainBag.originalPrice - mainBag.discountedPrice) / mainBag.originalPrice) * 100)}%
                  </Text>
                </View>
              )}
            </View>
          </>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    ...cardStyle,
    overflow: 'hidden',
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
    backgroundColor: colors.tile,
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
    backgroundColor: colors.divider,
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
    borderRadius: layout.pillRadius,
  },
  badgeAvailable: {
    backgroundColor: colors.teal,
  },
  badgeUrgent: {
    backgroundColor: colors.danger,
  },
  badgeSoldOut: {
    backgroundColor: 'rgba(55, 65, 81, 0.9)',
  },
  badgeText: {
    ...font('bold', fontSize.caption, colors.white),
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
    ...font('medium', fontSize.caption, colors.white),
  },
  logoWrapper: {
    position: 'absolute',
    bottom: -20,
    left: layout.cardPadding,
  },
  content: {
    padding: layout.cardPadding,
    paddingTop: 28,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  storeName: {
    ...type.cardTitle,
    flex: 1,
    marginRight: 6,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.tile,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: layout.pillRadius,
    gap: 3,
  },
  ratingText: {
    ...font('bold', fontSize.caption),
  },
  bagTitle: {
    ...type.secondary,
    marginTop: 2,
  },
  pickupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 4,
  },
  pickupTime: {
    ...font('medium', fontSize.secondary, colors.teal),
    flex: 1,
  },
  dashedWrap: {
    height: 1,
    overflow: 'hidden',
    marginTop: 12,
  },
  dashedLine: {
    height: 2,
    borderWidth: 1,
    borderColor: colors.divider,
    borderStyle: 'dashed',
  },
  priceFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  priceGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  discountedPrice: {
    ...font('bold', fontSize.section, colors.teal),
  },
  discountPill: {
    backgroundColor: colors.tile,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: layout.pillRadius,
  },
  discountPillText: {
    ...font('bold', fontSize.caption, colors.teal),
  },
});
