import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  SafeAreaView,
  Platform,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useActiveOrder } from '../../src/context/ActiveOrderContext';
import { SurpriseBagCard } from '../../src/components/SurpriseBagCard';
import { StoreCategory } from '../../src/types';
import { useT } from '../../src/i18n';
import { colors, font, fontSize, layout, pillOutline, type } from '../../src/theme';

const CATEGORY_CHIPS = [
  { key: 'discover.cat.all', value: 'ALL' },
  { key: 'discover.cat.BAKERY', value: 'BAKERY' },
  { key: 'discover.cat.RESTAURANT', value: 'RESTAURANT' },
  { key: 'discover.cat.SUPERMARKET', value: 'SUPERMARKET' },
  { key: 'discover.cat.CAFE', value: 'CAFE' },
] as const;

export default function DiscoverScreen() {
  const t = useT();
  const { stores, isLoading, error, refresh } = useActiveOrder();
  const [selectedCategory, setSelectedCategory] = useState<StoreCategory | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  // Фільтрація за категорією та пошуком
  const filteredStores = stores.filter((store) => {
    const matchesCat =
      selectedCategory === 'ALL' || store.category === selectedCategory;
    const matchesSearch =
      store.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      store.surpriseBags.some((b) =>
        b.title.toLowerCase().includes(searchQuery.toLowerCase())
      );
    return matchesCat && matchesSearch;
  });

  // Карусель 1: "Uratuj, zanim będzie za późno" (залишилось 1-2 шт.)
  const urgentStores = filteredStores.filter(
    (s) => (s.totalBagsAvailable || 0) > 0 && (s.totalBagsAvailable || 0) <= 2
  );

  // Карусель 2: "Nowe paczki niespodzianki"
  const newStores = filteredStores.filter((s) => s.rating >= 4.8);

  // Карусель 3: "Polecane w pobliżu" (< 1.2 км)
  const nearbyStores = [...filteredStores].sort(
    (a, b) => (a.distanceKm || 0) - (b.distanceKm || 0)
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      {/* Верхня панель: вибір локації та сповіщення */}
      <View style={styles.topHeader}>
        <TouchableOpacity style={styles.locationSelector} activeOpacity={0.8}>
          <View style={styles.locationIconWrap}>
            <Ionicons name="location" size={16} color={colors.teal} />
          </View>
          <View style={styles.locationTextWrap}>
            <Text style={styles.locationLabel}>{t('discover.location')}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.locationCurrent}>Wrocław, Rynek</Text>
              <Ionicons name="chevron-down" size={14} color={colors.black} style={{ marginLeft: 3 }} />
            </View>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.notifyButton} activeOpacity={0.8}>
          <Ionicons name="notifications-outline" size={20} color={colors.black} />
          <View style={styles.notifyDot} />
        </TouchableOpacity>
      </View>

      {/* Пошуковий рядок */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color={colors.grey} style={{ marginRight: 8 }} />
        <TextInput
          placeholder={t('discover.search')}
          placeholderTextColor={colors.grey}
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={styles.searchInput}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color={colors.grey} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.teal}
          />
        }
      >
        {isLoading && <ActivityIndicator size="small" color={colors.teal} style={{ marginTop: 12 }} />}
        {error && (
          <Text style={[type.secondary, { color: colors.danger, marginHorizontal: layout.screenPadding, marginTop: 8 }]}>
            {error}
          </Text>
        )}

        {/* Горизонтальні чіпси категорій */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesBar}
        >
          {CATEGORY_CHIPS.map((cat) => {
            const isSelected = selectedCategory === cat.value;
            return (
              <TouchableOpacity
                key={cat.value}
                onPress={() => setSelectedCategory(cat.value)}
                style={[
                  styles.categoryChip,
                  isSelected && styles.categoryChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.categoryChipText,
                    isSelected && styles.categoryChipTextActive,
                  ]}
                >
                  {t(cat.key)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Промо-банер еко-місії Too Good To Go */}
        <View style={styles.promoBanner}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.promoTag}>{t('discover.promoTag')}</Text>
            <Text style={styles.promoTitle}>{t('discover.promoTitle')}</Text>
            <Text style={styles.promoDesc}>{t('discover.promoDesc')}</Text>
          </View>
          {/* емодзі-ілюстрація банера */}
          <Text style={{ fontSize: 38 }}>🥐</Text>
        </View>

        {/* Секція 1: "Uratuj, zanim będzie za późno" ⏰ */}
        <View style={styles.sectionHeader}>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.sectionTitle}>{t('discover.urgentTitle')}</Text>
              <Text style={type.sectionTitle}>⏰</Text>
            </View>
            <Text style={styles.sectionSubtitle}>{t('discover.urgentSub')}</Text>
          </View>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.carouselContainer}
        >
          {urgentStores.length > 0 ? (
            urgentStores.map((store) => (
              <SurpriseBagCard key={store.id} store={store} variant="carousel" />
            ))
          ) : (
            <Text style={styles.emptyText}>{t('discover.urgentEmpty')}</Text>
          )}
        </ScrollView>

        {/* Секція 2: "Nowe paczki niespodzianki" ✨ */}
        <View style={styles.sectionHeader}>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.sectionTitle}>{t('discover.newTitle')}</Text>
              <Text style={type.sectionTitle}>✨</Text>
            </View>
            <Text style={styles.sectionSubtitle}>{t('discover.newSub')}</Text>
          </View>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.carouselContainer}
        >
          {newStores.map((store) => (
            <SurpriseBagCard key={store.id} store={store} variant="carousel" />
          ))}
        </ScrollView>

        {/* Секція 3: "Polecane w pobliżu" 📍 */}
        <View style={styles.sectionHeader}>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.sectionTitle}>{t('discover.nearbyTitle')}</Text>
              <Text style={type.sectionTitle}>📍</Text>
            </View>
            <Text style={styles.sectionSubtitle}>{t('discover.nearbySub')}</Text>
          </View>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.carouselContainer}
        >
          {nearbyStores.map((store) => (
            <SurpriseBagCard key={store.id} store={store} variant="carousel" />
          ))}
        </ScrollView>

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
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 10,
    backgroundColor: colors.pageBg,
  },
  locationSelector: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.tile,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  locationTextWrap: {
    justifyContent: 'center',
  },
  locationLabel: {
    ...type.caption,
  },
  locationCurrent: {
    ...type.bodyBold,
  },
  notifyButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.tile,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifyDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.danger,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.tile,
    marginHorizontal: layout.screenPadding,
    marginTop: 4,
    marginBottom: 8,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: layout.pillRadius,
  },
  searchInput: {
    flex: 1,
    ...type.body,
  },
  scrollContent: {
    paddingTop: 4,
  },
  categoriesBar: {
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 8,
    gap: 8,
  },
  categoryChip: {
    ...pillOutline,
    borderColor: colors.tile,
    backgroundColor: colors.tile,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  categoryChipActive: {
    borderColor: colors.teal,
    backgroundColor: colors.white,
  },
  categoryChipText: {
    ...font('medium', fontSize.secondary),
  },
  categoryChipTextActive: {
    ...font('bold', fontSize.secondary, colors.teal),
  },
  promoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.teal,
    marginHorizontal: layout.screenPadding,
    marginVertical: 14,
    padding: layout.cardPadding,
    borderRadius: layout.tileRadius,
  },
  promoTag: {
    ...font('bold', fontSize.caption, colors.white),
    letterSpacing: 1,
  },
  promoTitle: {
    ...font('bold', fontSize.section, colors.white),
    marginTop: 4,
  },
  promoDesc: {
    ...font('regular', fontSize.secondary, colors.white),
    marginTop: 2,
  },
  sectionHeader: {
    paddingHorizontal: layout.screenPadding,
    marginTop: layout.sectionGap,
    marginBottom: 10,
  },
  sectionTitle: {
    ...type.sectionTitle,
  },
  sectionSubtitle: {
    ...type.secondary,
    marginTop: 2,
  },
  carouselContainer: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: 8,
  },
  emptyText: {
    ...type.secondary,
    paddingVertical: 12,
  },
});
