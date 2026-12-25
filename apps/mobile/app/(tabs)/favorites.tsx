import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useActiveOrder } from '../../src/context/ActiveOrderContext';
import { SurpriseBagCard } from '../../src/components/SurpriseBagCard';
import { useT } from '../../src/i18n';
import { colors, font, fontSize, layout, pillOutline, type } from '../../src/theme';

export default function FavoritesScreen() {
  const t = useT();
  const { stores } = useActiveOrder();
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  // Фільтруємо улюблені
  const favoriteStores = stores.filter((s) => s.isFavorite);
  const displayedStores = onlyAvailable
    ? favoriteStores.filter((s) => (s.totalBagsAvailable || 0) > 0)
    : favoriteStores;

  const availableCount = favoriteStores.filter(
    (s) => (s.totalBagsAvailable || 0) > 0
  ).length;

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Заголовок екрану */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>{t('fav.title')}</Text>
          <Text style={styles.subtitle}>
            {availableCount > 0
              ? t('fav.subtitle', { n: availableCount, total: favoriteStores.length })
              : t('fav.subtitleEmpty')}
          </Text>
        </View>

        <View style={styles.heartBadge}>
          <Ionicons name="heart" size={18} color={colors.danger} />
          <Text style={styles.heartCount}>{favoriteStores.length}</Text>
        </View>
      </View>

      {/* Швидкий фільтр доступності */}
      {favoriteStores.length > 0 && (
        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[
              styles.pillButton,
              !onlyAvailable && styles.pillButtonActive,
            ]}
            onPress={() => setOnlyAvailable(false)}
          >
            <Text
              style={[
                styles.pillText,
                !onlyAvailable && styles.pillTextActive,
              ]}
            >
              {t('fav.all', { n: favoriteStores.length })}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.pillButton,
              onlyAvailable && styles.pillButtonActive,
            ]}
            onPress={() => setOnlyAvailable(true)}
          >
            <View style={styles.availableDot} />
            <Text
              style={[
                styles.pillText,
                onlyAvailable && styles.pillTextActive,
              ]}
            >
              {t('fav.available', { n: availableCount })}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Список збережених карток */}
      <ScrollView
        contentContainerStyle={styles.scrollList}
        showsVerticalScrollIndicator={false}
      >
        {displayedStores.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyHeartCircle}>
              <Ionicons name="heart-dislike-outline" size={42} color={colors.grey} />
            </View>
            <Text style={styles.emptyTitle}>
              {favoriteStores.length === 0 ? t('fav.emptyNone') : t('fav.emptyNoBags')}
            </Text>
            <Text style={styles.emptySubtitle}>
              {favoriteStores.length === 0 ? t('fav.emptyNoneSub') : t('fav.emptyNoBagsSub')}
            </Text>
          </View>
        ) : (
          displayedStores.map((store) => (
            <SurpriseBagCard key={store.id} store={store} variant="list" />
          ))
        )}
        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.pageBg,
    paddingTop: Platform.OS === 'android' ? 24 : 0,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 14,
  },
  title: {
    ...type.screenTitle,
  },
  subtitle: {
    ...type.secondary,
    marginTop: 2,
  },
  heartBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.tile,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: layout.pillRadius,
    gap: 4,
  },
  heartCount: {
    ...font('bold', fontSize.secondary, colors.danger),
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 10,
    gap: 10,
  },
  pillButton: {
    ...pillOutline,
    flexDirection: 'row',
    alignItems: 'center',
    borderColor: colors.tile,
    backgroundColor: colors.tile,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  pillButtonActive: {
    borderColor: colors.teal,
    backgroundColor: colors.white,
  },
  pillText: {
    ...font('medium', fontSize.secondary),
  },
  pillTextActive: {
    ...font('bold', fontSize.secondary, colors.teal),
  },
  availableDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.teal,
    marginRight: 6,
  },
  scrollList: {
    padding: layout.screenPadding,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: layout.screenPadding,
  },
  emptyHeartCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.tile,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    ...type.sectionTitle,
    textAlign: 'center',
  },
  emptySubtitle: {
    ...type.secondary,
    textAlign: 'center',
    marginTop: 8,
  },
});
