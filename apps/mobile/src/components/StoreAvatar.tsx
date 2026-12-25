import React, { useState } from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, font, layout } from '../theme';
import { resolveAssetUrl } from '../services/api';

export type StoreAvatarProps = { name: string; logoUrl?: string | null; size?: number; style?: StyleProp<ViewStyle> };

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

/** Логотип закладу на все коло; якщо картинки немає або вона не завантажилась, показуємо ініціали. */
export function StoreAvatar({ name, logoUrl, size = layout.avatarMd, style }: StoreAvatarProps) {
  const [failed, setFailed] = useState(false);
  const uri = resolveAssetUrl(logoUrl);
  const inner = size - 2;
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }, style]}>
      {uri && !failed ? (
        <Image
          source={{ uri }}
          resizeMode="cover" // логотип заповнює все коло, як в оригіналі
          onError={() => setFailed(true)}
          style={{ width: inner, height: inner, borderRadius: inner / 2 }}
        />
      ) : (
        <Text style={font('bold', Math.round(size / 2.8), colors.teal)}>{initials(name)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.avatarBorder,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
