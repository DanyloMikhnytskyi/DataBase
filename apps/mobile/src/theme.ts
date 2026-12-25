/**
 * Спільні дизайн-токени мобільного застосунку (кольори, шрифти, типографіка).
 *
 * Шрифт DM Sans підключається пакетом @expo-google-fonts/dm-sans (v0.4.2).
 * Пакет експортує файли шрифтів під іменами DMSans_400Regular, DMSans_500Medium,
 * DMSans_700Bold. У app/_layout.tsx вони завантажуються так:
 *   useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_700Bold })
 * Ключ у цьому об'єкті і є іменем fontFamily, тому рядки нижче мають
 * збігатися з іменами експортів один в один.
 *
 * Важливо: з кастомним шрифтом НЕ задавайте fontWeight — на iOS це може
 * підмінити шрифт на системний. Товщина обирається саме через fontFamily.
 */
import type { TextStyle } from 'react-native';

export const colors = {
  teal: '#00615F',
  secondaryBg: '#F9F3F0',
  black: '#111111',
  grey: '#6B6B6B',
  white: '#FFFFFF',
  pageBg: '#FFFFFF',
  tile: '#F2F2F2',
  gearBg: '#F2F2F2',
  cardBorder: '#E6E6E6',
  sheetCardBorder: '#E6E6E6',
  avatarBorder: '#E5E5E5',
  divider: '#EDEDED',
  danger: '#C0392B',
  backdrop: 'rgba(0,0,0,0.4)',
} as const;

export const fonts = {
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  bold: 'DMSans_700Bold',
} as const;

export type FontWeightName = keyof typeof fonts;

/** Короткий помічник: font('bold', 17) -> { fontFamily, fontSize, color }. */
export function font(
  weight: FontWeightName,
  size: number,
  color: string = colors.black
): Pick<TextStyle, 'fontFamily' | 'fontSize' | 'color'> {
  return { fontFamily: fonts[weight], fontSize: size, color };
}

export const fontSize = { title: 28, sheetTitle: 20, section: 16, body: 15, secondary: 13, caption: 11 } as const;

/** Готові текстові стилі (розміри в pt). */
export const type = {
  // нова шкала
  screenTitle: font('bold', fontSize.title),
  sheetTitle: font('bold', fontSize.sheetTitle),
  sectionTitle: font('bold', fontSize.section),
  body: font('regular', fontSize.body),
  bodyMedium: font('medium', fontSize.body),
  bodyBold: font('bold', fontSize.body),
  secondary: font('regular', fontSize.secondary, colors.grey),
  secondaryDark: font('regular', fontSize.secondary),
  caption: font('regular', fontSize.caption, colors.grey),
  // старі назви, перенаправлені на нову шкалу
  greeting: font('bold', fontSize.title),
  statNumber: font('medium', fontSize.section, colors.teal),
  statLabel: font('regular', fontSize.secondary, colors.grey),
  link: { ...font('medium', fontSize.body, colors.teal), textDecorationLine: 'underline' } as TextStyle,
  badge: font('bold', fontSize.secondary, colors.teal),
  cardTitle: font('bold', fontSize.body),
  cardBody: font('regular', fontSize.secondary),
  buttonLabel: font('medium', fontSize.body, colors.white),
  body17: font('regular', fontSize.body),
  price: font('bold', fontSize.body),
  priceStrike: { ...font('regular', fontSize.secondary, colors.grey), textDecorationLine: 'line-through' } as TextStyle,
  caption12: font('regular', fontSize.caption, colors.grey),
  swipeLabel: font('bold', 18, colors.teal),
  orderNumber: { ...font('regular', fontSize.caption, colors.grey), textTransform: 'uppercase', letterSpacing: 0.5 } as TextStyle,
} satisfies Record<string, TextStyle>;

/** Відступи й радіуси, що повторюються в кількох компонентах. */
export const layout = {
  screenPadding: 20,
  cardPadding: 16,
  sectionGap: 24,
  cardRadius: 16,
  tileRadius: 20,
  sheetRadius: 20,
  pillRadius: 999,
  pillBorder: 1.5,
  hairline: 1,
  avatarSm: 40,
  avatarMd: 48,
  avatarLg: 56,
} as const;

/** М'яка тінь для білих карток. */
export const cardShadow = {
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
} as const;

/** Біла картка з рамкою */
export const cardStyle = {
  backgroundColor: colors.white,
  borderWidth: 1,
  borderColor: colors.cardBorder,
  borderRadius: layout.cardRadius,
  ...cardShadow,
} as const;

/** Сіра плитка без рамки */
export const tileStyle = { backgroundColor: colors.tile, borderRadius: layout.tileRadius } as const;

/** Бейдж з контуром */
export const pillOutline = {
  borderWidth: layout.pillBorder,
  borderColor: colors.teal,
  borderRadius: layout.pillRadius,
  paddingHorizontal: 10,
  paddingVertical: 4,
  alignSelf: 'flex-start',
} as const;
