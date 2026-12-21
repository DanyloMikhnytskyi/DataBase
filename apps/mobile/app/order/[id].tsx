import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Share,
  StyleSheet,
  SafeAreaView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useActiveOrder } from '../../src/context/ActiveOrderContext';
import { OrderActions } from '../../src/components/OrderActions';
import { StoreAvatar } from '../../src/components/StoreAvatar';
import { useT } from '../../src/i18n';
import { useFormat } from '../../src/utils/format';
import { cardStyle, colors, font, fontSize, layout, pillOutline, type } from '../../src/theme';

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { activeOrders, isLoading } = useActiveOrder();
  const t = useT();
  const fmt = useFormat();

  // Окремого запиту «замовлення за id» немає — шукаємо серед активних
  const currentOrder = activeOrders.find((o) => o.id === id) || null;

  const handleShare = async () => {
    if (!currentOrder) return;
    try {
      await Share.share({
        message: t('order.shareMessage', { store: currentOrder.store.name, code: currentOrder.pickupCode }),
      });
    } catch (e) {
      console.log(e);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.teal} />
      </View>
    );
  }

  if (!currentOrder) {
    return (
      <View style={styles.centerContainer}>
        <Text style={type.sheetTitle}>{t('order.notFound')}</Text>
        <Text style={styles.statusSub}>{t('order.notFoundHint')}</Text>
        <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={[styles.homeBtn, styles.homeBtnSingle]}>
          <Text style={styles.homeBtnText}>{t('order.home')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Статус підтвердження */}
        <View style={styles.statusBox}>
          <View style={styles.checkCircle}>
            <Ionicons name="checkmark-circle" size={42} color={colors.teal} />
          </View>
          <Text style={[type.sheetTitle, styles.centerText]}>
            {currentOrder.status === 'RESERVED'
              ? t('order.reservedTitle')
              : t('order.statusTitle', { status: fmt.status(currentOrder.status).toLowerCase() })}
          </Text>
          <Text style={styles.statusSub}>{t('order.showCode')}</Text>
        </View>

        {/* Цифровий квиток із кодом видачі */}
        <View style={styles.ticketCard}>
          <Text style={styles.ticketSub}>{t('order.digitalCode')}</Text>
          <View style={styles.codeBadge}>
            <Text style={styles.codeText}>{currentOrder.pickupCode}</Text>
          </View>
          <Text style={styles.ticketHint}>{t('order.codeHint')}</Text>
        </View>

        {/* Деталі закладу */}
        <View style={styles.card}>
          <Text style={type.orderNumber}>{t('order.placeAndTime')}</Text>
          <View style={styles.storeRow}>
            <StoreAvatar name={currentOrder.store.name} logoUrl={currentOrder.store.logoUrl} size={layout.avatarMd} />
            <View style={styles.storeInfo}>
              <Text style={type.cardTitle}>{currentOrder.store.name}</Text>
              <Text style={styles.storeAddress}>{currentOrder.store.address}</Text>
            </View>
          </View>

          <View style={styles.pickupTimeRow}>
            <View style={styles.pickupTimeLeft}>
              <Ionicons name="time" size={18} color={colors.teal} />
              <View style={styles.pickupTextBox}>
                <Text style={type.caption}>{t('order.pickupWindow')}</Text>
                <Text style={type.bodyMedium}>
                  {fmt.pickupWindow(currentOrder.pickupStartTime, currentOrder.pickupEndTime)}
                </Text>
              </View>
            </View>
            <View style={pillOutline}>
              <Text style={type.badge}>{fmt.status(currentOrder.status)}</Text>
            </View>
          </View>
        </View>

        {/* Склад замовлення */}
        <View style={styles.card}>
          <Text style={type.orderNumber}>{t('order.details')}</Text>
          <View style={styles.bagRow}>
            <View style={styles.bagInfo}>
              <Text style={type.cardTitle}>{currentOrder.bag.title}</Text>
              <Text style={styles.bagQty}>{t('order.quantity', { count: currentOrder.quantity })}</Text>
            </View>
            <Text style={styles.bagPrice}>{fmt.price(currentOrder.totalPrice)}</Text>
          </View>
        </View>

        <View style={{ marginTop: 14 }}>
          <OrderActions order={currentOrder} onCancelled={() => router.replace('/(tabs)')} />
        </View>

        {/* Кнопки дій */}
        <View style={styles.actionsRow}>
          <TouchableOpacity onPress={handleShare} style={styles.shareBtn}>
            <Ionicons name="share-social-outline" size={18} color={colors.black} />
            <Text style={styles.shareBtnText} numberOfLines={1}>{t('order.share')}</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={styles.homeBtn}>
            <Ionicons name="home-outline" size={18} color={colors.white} />
            <Text style={styles.homeBtnText} numberOfLines={1}>{t('order.home')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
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
  scroll: {
    padding: layout.screenPadding,
    paddingBottom: 40,
  },
  statusBox: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  checkCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.tile,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  centerText: {
    textAlign: 'center',
  },
  statusSub: {
    ...type.secondary,
    marginTop: 4,
    textAlign: 'center',
  },
  ticketCard: {
    backgroundColor: colors.teal,
    borderRadius: layout.tileRadius,
    padding: layout.screenPadding,
    alignItems: 'center',
    marginVertical: 10,
  },
  ticketSub: {
    ...font('bold', fontSize.caption, colors.white),
    letterSpacing: 1.2,
  },
  codeBadge: {
    backgroundColor: colors.white,
    paddingHorizontal: 26,
    paddingVertical: 10,
    borderRadius: layout.cardRadius,
    marginVertical: 12,
  },
  codeText: {
    // великий код видачі: свідомо поза шкалою fontSize
    fontSize: 28,
    color: colors.teal,
    letterSpacing: 4,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontWeight: '700',
  },
  ticketHint: {
    ...font('regular', fontSize.caption, colors.white),
    textAlign: 'center',
  },
  card: {
    ...cardStyle,
    padding: layout.cardPadding,
    marginVertical: 6,
  },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 10,
  },
  storeInfo: {
    flex: 1,
  },
  storeAddress: {
    ...type.secondary,
    marginTop: 2,
  },
  pickupTimeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    gap: 8,
  },
  pickupTimeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  pickupTextBox: {
    marginLeft: 8,
    flex: 1,
  },
  bagRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    gap: 8,
  },
  bagInfo: {
    flex: 1,
  },
  bagQty: {
    ...type.secondary,
    marginTop: 2,
  },
  bagPrice: {
    ...font('bold', fontSize.section, colors.teal),
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  shareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: layout.pillRadius,
    backgroundColor: colors.white,
    borderWidth: layout.pillBorder,
    borderColor: colors.cardBorder,
    gap: 6,
  },
  shareBtnText: {
    ...type.bodyMedium,
    flexShrink: 1,
  },
  homeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: layout.pillRadius,
    backgroundColor: colors.teal,
    gap: 6,
  },
  homeBtnSingle: {
    flex: 0,
    marginTop: 16,
    paddingHorizontal: 24,
  },
  homeBtnText: {
    ...type.buttonLabel,
    flexShrink: 1,
  },
});
