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

export default function FavoritesScreen() {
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
          <Text style={styles.title}>Ulubione lokale</Text>
          <Text style={styles.subtitle}>
            {availableCount > 0
              ? `${availableCount} z ${favoriteStores.length} lokali ma gotowe paczki!`
              : 'Dowiaduj się pierwszy, gdy pojawią się paczki'}
          </Text>
        </View>

        <View style={styles.heartBadge}>
          <Ionicons name="heart" size={18} color="#EB6D53" />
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
              Wszystkie ({favoriteStores.length})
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
              Dostępne ({availableCount})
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
              <Ionicons name="heart-dislike-outline" size={42} color="#9CA3AF" />
            </View>
            <Text style={styles.emptyTitle}>
              {favoriteStores.length === 0
                ? 'Nie masz jeszcze ulubionych lokali'
                : 'Obecnie brak paczek w ulubionych lokalach'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {favoriteStores.length === 0
                ? 'Dotykaj serduszka na kartach piekarni lub restauracji, aby śledzić ich paczki niespodzianki.'
                : 'Lokale zwykle dodają wieczorne paczki po 16:00. Sprawdź później!'}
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
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'android' ? 24 : 0,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: '#111827',
  },
  subtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  heartBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    gap: 4,
  },
  heartCount: {
    fontSize: 13,
    fontWeight: '800',
    color: '#EB6D53',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  pillButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
  },
  pillButtonActive: {
    backgroundColor: '#006253',
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5563',
  },
  pillTextActive: {
    color: '#FFFFFF',
  },
  availableDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginRight: 6,
  },
  scrollList: {
    padding: 20,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyHeartCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 19,
  },
});
