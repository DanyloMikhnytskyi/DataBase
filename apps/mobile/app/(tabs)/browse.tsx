import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Switch,
  SafeAreaView,
  Platform,
  Dimensions,
  ActivityIndicator,
  DimensionValue,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useActiveOrder } from '../../src/context/ActiveOrderContext';
import { SurpriseBagCard } from '../../src/components/SurpriseBagCard';
import { Store, StoreCategory } from '../../src/types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const BROWSE_CATEGORIES: { label: string; value: StoreCategory | 'ALL' }[] = [
  { label: 'Wszystkie', value: 'ALL' },
  { label: '🥐 Piekarnia', value: 'BAKERY' },
  { label: '🍕 Dania', value: 'RESTAURANT' },
  { label: '🛒 Zakupy', value: 'SUPERMARKET' },
  { label: '☕ Kawiarnia', value: 'CAFE' },
];

export default function BrowseScreen() {
  const { stores, isLoading, error } = useActiveOrder();

  const [viewMode, setViewMode] = useState<'LIST' | 'MAP'>('LIST');
  const [selectedCategory, setSelectedCategory] = useState<StoreCategory | 'ALL'>('ALL');
  const [hideSoldOut, setHideSoldOut] = useState(false);
  const [selectedMapStoreId, setSelectedMapStoreId] = useState<string | null>(null);
  // Беремо актуальний заклад зі списку (дані оновлюються після резервування)
  const selectedMapStore: Store | null =
    stores.find((s) => s.id === selectedMapStoreId) || stores[0] || null;

  // Фільтрація
  const filteredStores = stores.filter((store) => {
    const matchesCat =
      selectedCategory === 'ALL' || store.category === selectedCategory;
    const matchesSoldOut = !hideSoldOut || (store.totalBagsAvailable || 0) > 0;
    return matchesCat && matchesSoldOut;
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Верхня панель із Segmented Control (Список / Карта) */}
      <View style={styles.header}>
        <View style={styles.segmentedControl}>
          <TouchableOpacity
            style={[
              styles.segmentButton,
              viewMode === 'LIST' && styles.segmentButtonActive,
            ]}
            onPress={() => setViewMode('LIST')}
          >
            <Ionicons
              name="list"
              size={16}
              color={viewMode === 'LIST' ? '#FFFFFF' : '#4B5563'}
              style={{ marginRight: 6 }}
            />
            <Text
              style={[
                styles.segmentText,
                viewMode === 'LIST' && styles.segmentTextActive,
              ]}
            >
              Lista ({filteredStores.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentButton,
              viewMode === 'MAP' && styles.segmentButtonActive,
            ]}
            onPress={() => setViewMode('MAP')}
          >
            <Ionicons
              name="map"
              size={16}
              color={viewMode === 'MAP' ? '#FFFFFF' : '#4B5563'}
              style={{ marginRight: 6 }}
            />
            <Text
              style={[
                styles.segmentText,
                viewMode === 'MAP' && styles.segmentTextActive,
              ]}
            >
              Mapa
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {isLoading && <ActivityIndicator size="small" color="#006253" style={{ marginTop: 8 }} />}
      {error && (
        <Text style={{ color: '#DC2626', fontSize: 12, marginHorizontal: 20, marginTop: 6 }}>
          {error}
        </Text>
      )}

      {/* Панель фільтрів категорій */}
      <View style={styles.filterSection}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {BROWSE_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.value;
            return (
              <TouchableOpacity
                key={cat.value}
                onPress={() => setSelectedCategory(cat.value)}
                style={[
                  styles.filterPill,
                  isSelected && styles.filterPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    isSelected && styles.filterPillTextActive,
                  ]}
                >
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Перемикач "Сховати розпродані" */}
        <View style={styles.toggleRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="eye-off-outline" size={16} color="#006253" />
            <Text style={styles.toggleLabel}>Tylko dostępne (ukryj wyprzedane)</Text>
          </View>
          <Switch
            value={hideSoldOut}
            onValueChange={setHideSoldOut}
            trackColor={{ false: '#E5E7EB', true: '#006253' }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>

      {/* Відображення контенту в залежності від обраного режиму */}
      {viewMode === 'LIST' ? (
        /* Режим списку */
        <ScrollView
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        >
          {filteredStores.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={{ fontSize: 44 }}>🔍</Text>
              <Text style={styles.emptyTitle}>Nic nie znaleziono</Text>
              <Text style={styles.emptySubtitle}>
                Spróbuj wyłączyć filtr wyprzedanych lub wybierz inną kategorię.
              </Text>
            </View>
          ) : (
            filteredStores.map((store) => (
              <SurpriseBagCard key={store.id} store={store} variant="list" />
            ))
          )}
          <View style={{ height: 100 }} />
        </ScrollView>
      ) : (
        /* Режим інтерактивної карти */
        <View style={styles.mapContainer}>
          {/* Стилізоване полотно карти */}
          <View style={styles.mockMapBackground}>
            {/* Сітка та контури вулиць */}
            <View style={styles.streetGridHorizontal1} />
            <View style={styles.streetGridHorizontal2} />
            <View style={styles.streetGridVertical1} />
            <View style={styles.streetGridVertical2} />

            {/* Назви вулиць Києва */}
            <Text style={[styles.streetLabel, { top: '22%', left: '15%' }]}>
              ul. Świdnicka
            </Text>
            <Text style={[styles.streetLabel, { top: '55%', left: '40%' }]}>
              ul. Kuźnicza
            </Text>
            <Text style={[styles.streetLabel, { top: '78%', left: '20%' }]}>
              ul. Ofiar Oświęcimskich
            </Text>

            {/* Пін користувача (You Are Here) */}
            <View style={styles.userLocationPin}>
              <View style={styles.userLocationPulse} />
              <View style={styles.userLocationDot} />
            </View>

            {/* Маркери магазинів на карті */}
            {filteredStores.map((store, index) => {
              const isSelected = selectedMapStore?.id === store.id;
              // Фіксовані позиції пінів на карті Києва
              const positions: { top: DimensionValue; left: DimensionValue }[] = [
                { top: '30%', left: '35%' },
                { top: '25%', left: '70%' },
                { top: '60%', left: '55%' },
                { top: '50%', left: '20%' },
                { top: '15%', left: '45%' },
                { top: '75%', left: '65%' },
                { top: '80%', left: '30%' },
              ];
              const pos = positions[index % positions.length];
              const bagsCount = store.totalBagsAvailable || 0;

              return (
                <TouchableOpacity
                  key={store.id}
                  activeOpacity={0.85}
                  onPress={() => setSelectedMapStoreId(store.id)}
                  style={[
                    styles.mapPin,
                    pos,
                    isSelected && styles.mapPinActive,
                  ]}
                >
                  <View style={styles.pinContent}>
                    <Text style={styles.pinEmoji}>
                      {store.category === 'BAKERY'
                        ? '🥐'
                        : store.category === 'RESTAURANT'
                        ? '🍕'
                        : store.category === 'CAFE'
                        ? '☕'
                        : '🛒'}
                    </Text>
                    <View
                      style={[
                        styles.pinBadge,
                        bagsCount === 0 && { backgroundColor: '#6B7280' },
                      ]}
                    >
                      <Text style={styles.pinBadgeText}>{bagsCount}</Text>
                    </View>
                  </View>
                  <View
                    style={[
                      styles.pinArrow,
                      isSelected && { borderTopColor: '#006253' },
                    ]}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Плаваюча картка вибраного на карті закладу */}
          {selectedMapStore && (
            <View style={styles.mapCardPreview}>
              <SurpriseBagCard store={selectedMapStore} variant="list" />
            </View>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'android' ? 24 : 0,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 14,
    padding: 4,
  },
  segmentButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 11,
  },
  segmentButtonActive: {
    backgroundColor: '#006253',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4B5563',
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  filterSection: {
    backgroundColor: '#FFFFFF',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  filterScroll: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filterPillActive: {
    backgroundColor: '#E6F0ED',
    borderColor: '#006253',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
  },
  filterPillTextActive: {
    color: '#006253',
    fontWeight: '800',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  toggleLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  listContainer: {
    padding: 20,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  mapContainer: {
    flex: 1,
    position: 'relative',
  },
  mockMapBackground: {
    flex: 1,
    backgroundColor: '#EBF2ED',
    position: 'relative',
    overflow: 'hidden',
  },
  streetGridHorizontal1: {
    position: 'absolute',
    top: '35%',
    left: 0,
    right: 0,
    height: 14,
    backgroundColor: '#FFFFFF',
  },
  streetGridHorizontal2: {
    position: 'absolute',
    top: '68%',
    left: 0,
    right: 0,
    height: 18,
    backgroundColor: '#FFFFFF',
  },
  streetGridVertical1: {
    position: 'absolute',
    left: '30%',
    top: 0,
    bottom: 0,
    width: 16,
    backgroundColor: '#FFFFFF',
  },
  streetGridVertical2: {
    position: 'absolute',
    left: '70%',
    top: 0,
    bottom: 0,
    width: 14,
    backgroundColor: '#FFFFFF',
  },
  streetLabel: {
    position: 'absolute',
    fontSize: 10,
    fontWeight: '700',
    color: '#9CA3AF',
    backgroundColor: 'rgba(255,255,255,0.7)',
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  userLocationPin: {
    position: 'absolute',
    top: '45%',
    left: '42%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userLocationPulse: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(59, 130, 246, 0.25)',
  },
  userLocationDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#2563EB',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  mapPin: {
    position: 'absolute',
    alignItems: 'center',
  },
  mapPinActive: {
    transform: [{ scale: 1.15 }],
    zIndex: 10,
  },
  pinContent: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#006253',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 6,
  },
  pinEmoji: {
    fontSize: 14,
    marginRight: 4,
  },
  pinBadge: {
    backgroundColor: '#006253',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 8,
  },
  pinBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  pinArrow: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#006253',
  },
  mapCardPreview: {
    position: 'absolute',
    bottom: 24,
    left: 20,
    right: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 10,
  },
});
