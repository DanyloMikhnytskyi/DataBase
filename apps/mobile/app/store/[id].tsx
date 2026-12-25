import React, { useState } from 'react';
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
import { StoreAvatar } from '../../src/components/StoreAvatar';
import { useT } from '../../src/i18n';
import { useFormat } from '../../src/utils/format';
import { resolveAssetUrl } from '../../src/services/api';
import { cardStyle, colors, font, fontSize, layout, pillOutline, tileStyle, type } from '../../src/theme';

export default function StoreDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { stores, reserveBag, openModal } = useActiveOrder();
  const t = useT();
  const fmt = useFormat();

  const [reserving, setReserving] = useState(false);

  const store = stores.find((s) => s.id === id);

  if (!store) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text style={type.sectionTitle}>{t('store.notFound')}</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={type.buttonLabel}>{t('store.back')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const bag = store.surpriseBags[0];
  const isAvailable = (store.totalBagsAvailable || 0) > 0;
  const coverUri = resolveAssetUrl(store.coverUrl);
  const savePercent =
    bag && bag.originalPrice > 0
      ? Math.round((1 - bag.discountedPrice / bag.originalPrice) * 100)
      : null;

  const handleReserve = async () => {
    if (!bag) return;
    setReserving(true);
    try {
      // Резервуємо через API; контекст перезавантажує замовлення та заклади
      await reserveBag(store.id, bag.id);

      Alert.alert(t('store.reservedTitle'), t('store.reservedBody'), [
        {
          text: t('store.showCode'),
          onPress: () => {
            router.back();
            setTimeout(() => openModal(), 300);
          },
        },
        {
          text: t('store.done'),
          onPress: () => router.back(),
          style: 'cancel',
        },
      ]);
    } catch (err: any) {
      Alert.alert(t('common.error'), err.message || t('store.reserveError'));
    } finally {
      setReserving(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Обкладинка магазину */}
        <View style={styles.coverWrapper}>
          {coverUri && <Image source={{ uri: coverUri }} style={styles.coverImage} resizeMode="cover" />}
          <View style={styles.ratingBadge}>
            <Ionicons name="star" size={14} color="#F59E0B" />
            <Text style={type.caption12}>{store.rating.toFixed(1)}</Text>
          </View>
        </View>

        {/* Контент та опис */}
        <View style={styles.content}>
          <View style={styles.headerRow}>
            <StoreAvatar name={store.name} logoUrl={store.logoUrl} size={layout.avatarLg} />
            <Text style={[type.sheetTitle, styles.storeName]} numberOfLines={2}>
              {store.name}
            </Text>
          </View>
          {!!store.description && <Text style={styles.storeDesc}>{store.description}</Text>}

          <View style={styles.addressRow}>
            <Ionicons name="location" size={18} color={colors.teal} />
            <Text style={styles.addressText}>{store.address}</Text>
          </View>

          {/* Картка Сюрприз-пакету */}
          <View style={styles.bagCard}>
            <View style={styles.bagHeaderRow}>
              <View style={styles.bagHeaderText}>
                <Text style={type.cardTitle}>{bag?.title || t('store.defaultBagTitle')}</Text>
                <Text style={styles.bagDesc}>{bag?.description || t('store.defaultBagDesc')}</Text>
              </View>
              <View style={[pillOutline, !isAvailable && styles.pillMuted]}>
                <Text style={[type.badge, !isAvailable && { color: colors.grey }]}>
                  {isAvailable ? t('store.left', { count: store.totalBagsAvailable ?? 0 }) : t('store.soldOut')}
                </Text>
              </View>
            </View>

            {bag && (
              <View style={styles.pickupWindowBox}>
                <Ionicons name="time" size={16} color={colors.teal} />
                <View style={styles.pickupTextBox}>
                  <Text style={type.caption}>{t('store.pickupTime')}</Text>
                  <Text style={type.bodyMedium}>
                    {fmt.pickupWindow(bag.pickupStartTime, bag.pickupEndTime)}
                  </Text>
                </View>
              </View>
            )}

            {bag && (
              <View style={styles.priceRow}>
                <View style={styles.priceLeft}>
                  <Text style={type.priceStrike}>{t('store.regularPrice', { price: fmt.price(bag.originalPrice) })}</Text>
                  {savePercent !== null && savePercent > 0 && (
                    <Text style={styles.discountNotice}>{t('store.save', { percent: savePercent })}</Text>
                  )}
                </View>
                <Text style={styles.discountedPrice}>{fmt.price(bag.discountedPrice)}</Text>
              </View>
            )}
          </View>

          {/* Підказка Too Good To Go */}
          <View style={styles.tipCard}>
            <Text style={styles.tipText}>{t('store.tip')}</Text>
          </View>
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Нижня закріплена кнопка резервування */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          activeOpacity={0.88}
          disabled={!isAvailable || reserving || !bag}
          onPress={handleReserve}
          style={[styles.reserveButton, (!isAvailable || !bag) && { backgroundColor: colors.grey }]}
        >
          {reserving ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={type.buttonLabel} numberOfLines={1}>
              {isAvailable && bag
                ? t('store.reserve', { price: fmt.price(bag.discountedPrice) })
                : t('store.soldOutToday')}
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
    backgroundColor: colors.pageBg,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: layout.screenPadding,
    backgroundColor: colors.pageBg,
  },
  backButton: {
    marginTop: 14,
    backgroundColor: colors.teal,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: layout.pillRadius,
  },
  scroll: {
    paddingBottom: 20,
  },
  coverWrapper: {
    height: 220,
    backgroundColor: colors.tile,
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  ratingBadge: {
    position: 'absolute',
    top: 14,
    right: layout.screenPadding,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: layout.pillRadius,
    gap: 4,
  },
  content: {
    padding: layout.screenPadding,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  storeName: {
    flex: 1,
  },
  storeDesc: {
    ...type.secondary,
    marginTop: 10,
    lineHeight: 19,
  },
  addressRow: {
    ...tileStyle,
    flexDirection: 'row',
    alignItems: 'center',
    padding: layout.cardPadding,
    marginTop: 14,
  },
  addressText: {
    ...type.secondaryDark,
    marginLeft: 8,
    flex: 1,
  },
  bagCard: {
    ...cardStyle,
    padding: layout.cardPadding,
    marginTop: 18,
  },
  bagHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  bagHeaderText: {
    flex: 1,
  },
  bagDesc: {
    ...type.secondary,
    marginTop: 4,
    lineHeight: 18,
  },
  pillMuted: {
    borderColor: colors.grey,
  },
  pickupWindowBox: {
    ...tileStyle,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginTop: 12,
    borderRadius: layout.cardRadius,
  },
  pickupTextBox: {
    marginLeft: 8,
    flex: 1,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    gap: 8,
  },
  priceLeft: {
    flex: 1,
  },
  discountNotice: {
    ...font('medium', fontSize.caption, colors.teal),
    marginTop: 2,
  },
  discountedPrice: {
    ...font('bold', fontSize.sheetTitle, colors.teal),
  },
  tipCard: {
    ...tileStyle,
    padding: layout.cardPadding,
    marginTop: 16,
    borderRadius: layout.cardRadius,
  },
  tipText: {
    ...type.secondary,
    lineHeight: 18,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.white,
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 14,
    paddingBottom: Platform.OS === 'ios' ? 28 : 14,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  reserveButton: {
    height: 52,
    borderRadius: layout.pillRadius,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
