import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  SafeAreaView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { formatDate, formatPrice, STATUS_LABELS } from '../../src/utils/format';
import { useActiveOrder } from '../../src/context/ActiveOrderContext';

export default function ProfileScreen() {
  const { openModal, activeOrder, orderHistory } = useActiveOrder();
  const { user, logout } = useAuth();

  const displayName = user?.name || 'Użytkownik';
  const initials = displayName
    .split(' ')
    .map((w) => w.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();

  // Статистика рахується з історії замовлень
  const collected = orderHistory.filter((o) => o.status === 'COLLECTED');
  const savedTotal = collected.reduce((sum, o) => sum + o.savedAmount, 0);
  const savedBags = collected.reduce((sum, o) => sum + o.quantity, 0);

  const hasActiveOrder =
    activeOrder && (activeOrder.status === 'RESERVED' || activeOrder.status === 'PAID');

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Шапка профілю */}
        <View style={styles.userCard}>
          <View style={styles.avatarWrap}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.userInfo}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.userName}>{displayName}</Text>
              <Ionicons name="checkmark-circle" size={16} color="#006253" style={{ marginLeft: 4 }} />
            </View>
            <Text style={styles.userEmail}>{user?.email}</Text>
          </View>
        </View>

        {/* Якщо є активне замовлення — швидкий банер */}
        {hasActiveOrder && (
          <TouchableOpacity
            style={styles.activeOrderBanner}
            activeOpacity={0.85}
            onPress={openModal}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <View style={styles.activeDot} />
              <View style={{ marginLeft: 10 }}>
                <Text style={styles.activeBannerTitle}>
                  Aktywne zamówienie: {activeOrder.store.name}
                </Text>
                <Text style={styles.activeBannerSub}>
                  Kod odbioru {activeOrder.pickupCode} • Dotknij, aby zobaczyć
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#006253" />
          </TouchableOpacity>
        )}

        {/* Секція статистики впливу (Eco Impact) */}
        <View style={styles.sectionWrap}>
          <Text style={styles.sectionHeaderTitle}>TWÓJ WKŁAD W OCHRONĘ ŚRODOWISKA</Text>
          <View style={styles.impactCard}>
            <Text style={styles.impactIntro}>
              Razem chronimy planetę przed marnowaniem jedzenia! 🌍
            </Text>

            <View style={styles.impactMetricsRow}>
              <View style={styles.metricItem}>
                <Text style={styles.metricEmoji}>🧺</Text>
                <Text style={styles.metricNumber}>{savedBags}</Text>
                <Text style={styles.metricLabel}>Uratowanych posiłków</Text>
              </View>

              <View style={styles.metricDivider} />

              <View style={styles.metricItem}>
                <Text style={styles.metricEmoji}>💰</Text>
                <Text style={styles.metricNumber}>{formatPrice(Math.round(savedTotal))}</Text>
                <Text style={styles.metricLabel}>Zaoszczędzono</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Секція історії замовлень */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionHeaderTitle}>HISTORIA URATOWANYCH PACZEK</Text>
            <Text style={styles.historyCount}>{orderHistory.length} zamówień</Text>
          </View>

          <View style={styles.historyList}>
            {orderHistory.length === 0 && (
              <Text style={{ color: '#6B7280', fontSize: 12, padding: 12 }}>
                Nie złożyłeś jeszcze żadnych zamówień
              </Text>
            )}
            {orderHistory.map((item) => (
              <View key={item.id} style={styles.historyItem}>
                {item.store.logoUrl ? (
                  <Image source={{ uri: item.store.logoUrl }} style={styles.historyLogo} />
                ) : (
                  <View style={[styles.historyLogo, { backgroundColor: '#E6F0ED' }]} />
                )}
                <View style={styles.historyDetails}>
                  <Text style={styles.historyStoreName}>{item.store.name}</Text>
                  <Text style={styles.historyBagTitle}>{item.bag.title}</Text>
                  <Text style={styles.historyDate}>{formatDate(item.createdAt)}</Text>
                  <Text style={styles.historyDate}>Zaoszczędzono {formatPrice(Math.round(item.savedAmount))}</Text>
                </View>
                <View style={styles.historyPriceWrap}>
                  <Text style={styles.historyPrice}>{formatPrice(item.totalPrice)}</Text>
                  <View style={styles.collectedBadge}>
                    <Text style={styles.collectedBadgeText}>
                      {STATUS_LABELS[item.status] || item.status}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Налаштування додатку */}
        <View style={styles.sectionWrap}>
          <Text style={styles.sectionHeaderTitle}>USTAWIENIA I POMOC</Text>
          <View style={styles.settingsMenu}>
            <TouchableOpacity style={styles.menuRow}>
              <View style={styles.menuIconWrap}>
                <Ionicons name="notifications-outline" size={20} color="#006253" />
              </View>
              <Text style={styles.menuText}>Powiadomienia o nowych paczkach</Text>
              <Ionicons name="chevron-forward" size={16} color="#9CA3AF" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuRow}>
              <View style={styles.menuIconWrap}>
                <Ionicons name="location-outline" size={20} color="#006253" />
              </View>
              <Text style={styles.menuText}>Moje zapisane adresy</Text>
              <Ionicons name="chevron-forward" size={16} color="#9CA3AF" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuRow}>
              <View style={styles.menuIconWrap}>
                <Ionicons name="card-outline" size={20} color="#006253" />
              </View>
              <Text style={styles.menuText}>Metody płatności (Apple Pay / karty)</Text>
              <Ionicons name="chevron-forward" size={16} color="#9CA3AF" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuRow}>
              <View style={styles.menuIconWrap}>
                <Ionicons name="storefront-outline" size={20} color="#006253" />
              </View>
              <Text style={[styles.menuText, { color: '#006253', fontWeight: '700' }]}>
                Zostań partnerem Too Good To Go
              </Text>
              <Ionicons name="chevron-forward" size={16} color="#006253" />
            </TouchableOpacity>

            <TouchableOpacity style={[styles.menuRow, { borderBottomWidth: 0 }]}>
              <View style={styles.menuIconWrap}>
                <Ionicons name="help-buoy-outline" size={20} color="#006253" />
              </View>
              <Text style={styles.menuText}>Pomoc i FAQ</Text>
              <Ionicons name="chevron-forward" size={16} color="#9CA3AF" />
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
          onPress={logout}
          style={{
            marginHorizontal: 20,
            height: 48,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: '#FCA5A5',
            backgroundColor: '#FFFFFF',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#DC2626', fontWeight: '800', fontSize: 14 }}>Wyloguj się</Text>
        </TouchableOpacity>

        <View style={styles.appFooter}>
          <Text style={styles.footerVersion}>Too Good To Go Wrocław Clone v1.0.0</Text>
          <Text style={styles.footerSub}>Zrobione z miłości do planety i pysznego jedzenia 🌱</Text>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    paddingTop: Platform.OS === 'android' ? 24 : 0,
  },
  scroll: {
    paddingTop: 12,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginBottom: 14,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#F0F2F1',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  avatarWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#006253',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  userInfo: {
    marginLeft: 14,
    flex: 1,
  },
  userName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
  },
  userEmail: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 1,
  },
  ecoBadge: {
    backgroundColor: '#E6F0ED',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 6,
  },
  ecoBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#006253',
  },
  activeOrderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#D1FAE5',
    marginHorizontal: 20,
    marginBottom: 14,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#10B981',
  },
  activeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#006253',
  },
  activeBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#004D3C',
  },
  activeBannerSub: {
    fontSize: 11,
    color: '#065F46',
    marginTop: 1,
  },
  sectionWrap: {
    marginHorizontal: 20,
    marginBottom: 18,
  },
  sectionHeaderTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#6B7280',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    marginHorizontal: 4,
  },
  historyCount: {
    fontSize: 11,
    fontWeight: '600',
    color: '#006253',
  },
  impactCard: {
    backgroundColor: '#006253',
    borderRadius: 22,
    padding: 18,
    shadowColor: '#006253',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  impactIntro: {
    fontSize: 13,
    fontWeight: '700',
    color: '#D1FAE5',
    marginBottom: 16,
    textAlign: 'center',
  },
  impactMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 6,
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
  },
  metricEmoji: {
    fontSize: 18,
    marginBottom: 2,
  },
  metricNumber: {
    fontSize: 17,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  metricLabel: {
    fontSize: 10,
    color: '#A7F3D0',
    fontWeight: '600',
    marginTop: 2,
    textAlign: 'center',
  },
  metricDivider: {
    width: 1,
    height: 36,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  historyList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#F0F2F1',
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  historyLogo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  historyDetails: {
    flex: 1,
    marginLeft: 12,
    paddingRight: 6,
  },
  historyStoreName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
  },
  historyBagTitle: {
    fontSize: 11,
    color: '#4B5563',
    marginTop: 1,
  },
  historyDate: {
    fontSize: 10,
    color: '#9CA3AF',
    marginTop: 3,
  },
  historyPriceWrap: {
    alignItems: 'flex-end',
  },
  historyPrice: {
    fontSize: 15,
    fontWeight: '900',
    color: '#111827',
  },
  collectedBadge: {
    backgroundColor: '#E6F0ED',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  collectedBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#006253',
  },
  settingsMenu: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#F0F2F1',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  menuIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E6F0ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
  },
  appFooter: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  footerVersion: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9CA3AF',
  },
  footerSub: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 2,
  },
});
