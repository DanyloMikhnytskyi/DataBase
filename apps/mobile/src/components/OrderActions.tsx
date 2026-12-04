import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert, StyleSheet } from 'react-native';
import { useActiveOrder } from '../context/ActiveOrderContext';
import { ActiveOrder } from '../types';
import { STATUS_LABELS } from '../utils/format';

interface Props {
  order: ActiveOrder;
  /** Викликається після успішного скасування */
  onCancelled?: () => void;
}

/**
 * Кнопки дій над замовленням залежно від статусу:
 * RESERVED — «Zapłać (symulacja)» і «Anuluj»; PAID — тільки «Anuluj»
 * (видача робиться свайпом в окремому компоненті); інші статуси — просто текст.
 */
export const OrderActions: React.FC<Props> = ({ order, onCancelled }) => {
  const { payOrder, cancelOrder } = useActiveOrder();
  const [busy, setBusy] = useState(false);

  const handlePay = async () => {
    setBusy(true);
    await payOrder(order.id);
    setBusy(false);
  };

  const confirmCancel = () => {
    Alert.alert('Anulować zamówienie?', 'Paczka znów będzie dostępna dla innych.', [
      { text: 'Nie', style: 'cancel' },
      {
        text: 'Tak, anuluj',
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
      <Text style={styles.statusText}>Status: {STATUS_LABELS[order.status] || order.status}</Text>
    );
  }

  return (
    <View style={styles.row}>
      {order.status === 'RESERVED' && (
        <TouchableOpacity style={styles.payBtn} onPress={handlePay} disabled={busy}>
          {busy ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.payText}>Zapłać (symulacja)</Text>
          )}
        </TouchableOpacity>
      )}
      <TouchableOpacity style={styles.cancelBtn} onPress={confirmCancel} disabled={busy}>
        <Text style={styles.cancelText}>Anuluj</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  payBtn: {
    flex: 2,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#006253',
    alignItems: 'center',
    justifyContent: 'center',
  },
  payText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { color: '#DC2626', fontSize: 13, fontWeight: '700' },
  statusText: { fontSize: 13, fontWeight: '700', color: '#6B7280', textAlign: 'center' },
});
