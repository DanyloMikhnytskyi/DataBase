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

const CATEGORY_CHIPS: { label: string; value: StoreCategory | 'ALL' }[] = [
  { label: 'Wszystkie', value: 'ALL' },
  { label: '🥐 Piekarnia', value: 'BAKERY' },
  { label: '🍕 Dania', value: 'RESTAURANT' },
  { label: '🛒 Zakupy', value: 'SUPERMARKET' },
  { label: '☕ Kawiarnia', value: 'CAFE' },
];

export default function DiscoverScreen() {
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
            <Ionicons name="location" size={16} color="#006253" />
          </View>
          <View style={styles.locationTextWrap}>
            <Text style={styles.locationLabel}>Twoja lokalizacja</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.locationCurrent}>Wrocław, Rynek</Text>
              <Ionicons name="chevron-down" size={14} color="#111827" style={{ marginLeft: 3 }} />
            </View>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.notifyButton} activeOpacity={0.8}>
          <Ionicons name="notifications-outline" size={20} color="#111827" />
          <View style={styles.notifyDot} />
        </TouchableOpacity>
      </View>

      {/* Пошуковий рядок */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color="#9CA3AF" style={{ marginRight: 8 }} />
        <TextInput
          placeholder="Szukaj rogalików, sushi, pizzy, kawiarni..."
          placeholderTextColor="#9CA3AF"
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={styles.searchInput}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color="#9CA3AF" />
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
            tintColor="#006253"
          />
        }
      >
        {isLoading && <ActivityIndicator size="small" color="#006253" style={{ marginTop: 12 }} />}
        {error && (
          <Text style={{ color: '#DC2626', fontSize: 12, marginHorizontal: 20, marginTop: 8 }}>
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
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Промо-банер еко-місії Too Good To Go */}
        <View style={styles.promoBanner}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.promoTag}>🌱 RATUJ JEDZENIE KAŻDEGO DNIA</Text>
            <Text style={styles.promoTitle}>Zniżka 50-70% na świeże jedzenie z wieczora</Text>
            <Text style={styles.promoDesc}>
              Odbieraj pyszne paczki z ulubionych piekarni i restauracji Wrocławia.
            </Text>
          </View>
          <Text style={{ fontSize: 38 }}>🥐</Text>
        </View>

        {/* Секція 1: "Uratuj, zanim będzie za późno" ⏰ */}
        <View style={styles.sectionHeader}>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.sectionTitle}>Uratuj, zanim będzie za późno</Text>
              <Text style={{ fontSize: 16 }}>⏰</Text>
            </View>
            <Text style={styles.sectionSubtitle}>
              Zostały ostatnie paczki — kończą się najszybciej
            </Text>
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
            <Text style={styles.emptyText}>Wszystkie pilne paczki są już rozebrane!</Text>
          )}
        </ScrollView>

        {/* Секція 2: "Nowe paczki niespodzianki" ✨ */}
        <View style={styles.sectionHeader}>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.sectionTitle}>Nowe paczki niespodzianki</Text>
              <Text style={{ fontSize: 16 }}>✨</Text>
            </View>
            <Text style={styles.sectionSubtitle}>
              Dopiero co dodane przez partnerów w Twojej okolicy
            </Text>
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
              <Text style={styles.sectionTitle}>Polecane w pobliżu</Text>
              <Text style={{ fontSize: 16 }}>📍</Text>
            </View>
            <Text style={styles.sectionSubtitle}>
              Lokale w zasięgu spaceru (do 15 min)
            </Text>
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
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'android' ? 24 : 0,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  locationSelector: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E6F0ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  locationTextWrap: {
    justifyContent: 'center',
  },
  locationLabel: {
    fontSize: 11,
    color: '#6B7280',
    fontWeight: '500',
  },
  locationCurrent: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },
  notifyButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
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
    backgroundColor: '#EB6D53',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    marginHorizontal: 20,
    marginTop: 4,
    marginBottom: 8,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#111827',
  },
  scrollContent: {
    paddingTop: 4,
  },
  categoriesBar: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  categoryChipActive: {
    backgroundColor: '#006253',
    borderColor: '#006253',
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5563',
  },
  categoryChipTextActive: {
    color: '#FFFFFF',
  },
  promoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#006253',
    marginHorizontal: 20,
    marginVertical: 14,
    padding: 16,
    borderRadius: 20,
  },
  promoTag: {
    fontSize: 10,
    fontWeight: '900',
    color: '#A7F3D0',
    letterSpacing: 1,
  },
  promoTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 4,
  },
  promoDesc: {
    fontSize: 11,
    color: '#E6F0ED',
    marginTop: 2,
    lineHeight: 16,
  },
  sectionHeader: {
    paddingHorizontal: 20,
    marginTop: 18,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#111827',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  carouselContainer: {
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  emptyText: {
    fontSize: 13,
    color: '#9CA3AF',
    fontStyle: 'italic',
    paddingVertical: 12,
  },
});
