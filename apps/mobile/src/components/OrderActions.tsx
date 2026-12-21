import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert, StyleSheet } from 'react-native';
import { useActiveOrder } from '../context/ActiveOrderContext';
import { ActiveOrder } from '../types';
import { useT } from '../i18n';
import { useFormat } from '../utils/format';
import { colors, layout, type } from '../theme';

interface Props {
  order: ActiveOrder;
  /** Викликається після успішного скасування */
  onCancelled?: () => void;
}

/**
 * Кнопки дій над замовленням залежно від статусу:
 * RESERVED — «Pay (simulation)» і «Cancel»; PAID — тільки «Cancel»
 * (видача робиться свайпом в окремому компоненті); інші статуси — просто текст.
 */
export const OrderActions: React.FC<Props> = ({ order, onCancelled }) => {
  const { payOrder, cancelOrder } = useActiveOrder();
  const [busy, setBusy] = useState(false);
  const t = useT();
  const fmt = useFormat();

  const handlePay = async () => {
    setBusy(true);
    await payOrder(order.id);
    setBusy(false);
  };

  const confirmCancel = () => {
    Alert.alert(t('actions.cancelTitle'), t('actions.cancelBody'), [
      { text: t('actions.no'), style: 'cancel' },
      {
        text: t('actions.yesCancel'),
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          const ok = await cancelOrder(order.id);
          setBusy(false);
          if (ok) onCancelled?.();
        },
      },
    ]);
  };

  if (order.status !== 'RESERVED' && order.status !== 'PAID') {
    return (
      <Text style={styles.statusText}>{t('actions.status', { status: fmt.status(order.status) })}</Text>
    );
  }

  return (
    <View style={styles.row}>
      {order.status === 'RESERVED' && (
        <TouchableOpacity style={styles.payBtn} onPress={handlePay} disabled={busy}>
          {busy ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.payText} numberOfLines={1}>{t('actions.pay')}</Text>
          )}
        </TouchableOpacity>
      )}
      <TouchableOpacity style={styles.cancelBtn} onPress={confirmCancel} disabled={busy}>
        <Text style={styles.cancelText} numberOfLines={1}>{t('actions.cancel')}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  payBtn: {
    flex: 2,
    height: 48,
    borderRadius: layout.pillRadius,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payText: type.buttonLabel,
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: layout.pillRadius,
    backgroundColor: colors.white,
    borderWidth: layout.pillBorder,
    borderColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { ...type.bodyMedium, color: colors.danger },
  statusText: { ...type.secondary, textAlign: 'center' },
});
