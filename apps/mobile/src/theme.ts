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
  teal: '#005E5C', // числа, посилання, кнопки, свайп
  black: '#111111',
  grey: '#6B6B6B', // другорядний текст
  white: '#FFFFFF',
  pageBg: '#F4F4F4', // фон сторінки профілю
  tile: '#EDEDED', // плитки статистики
  gearBg: '#E8E8E8', // кругла кнопка-шестерня
  cardBorder: '#E6E6E6', // рамка карток замовлень
  sheetCardBorder: '#E3E3E3', // рамка картки в нижньому аркуші
  divider: '#E6E6E6',
  backdrop: 'rgba(0,0,0,0.4)', // затемнення під модальним аркушем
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

/** Готові текстові стилі зі специфікації (розміри в pt). */
export const type = {
  greeting: font('bold', 32), // «Cześć, Stanislav!»
  statNumber: font('medium', 18, colors.teal),
  statLabel: font('regular', 16, colors.grey),
  sectionTitle: font('bold', 17), // «Twoje zamówienia»
  link: { ...font('medium', 17, colors.teal), textDecorationLine: 'underline' } as TextStyle,
  badge: font('bold', 15, colors.teal), // «Oczekuje na odbiór»
  cardTitle: font('bold', 17), // назва закладу
  cardBody: font('regular', 16), // «Odbiór 21/12, 13:00 - 22:30»
  buttonLabel: font('medium', 15, colors.white),
  sheetTitle: font('bold', 22),
  body17: font('regular', 17),
  price: font('bold', 17),
  caption12: font('regular', 12, colors.grey),
  swipeLabel: font('bold', 22, colors.teal),
  orderNumber: {
    ...font('regular', 12, colors.grey),
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  } as TextStyle,
} satisfies Record<string, TextStyle>;

/** Відступи й радіуси, що повторюються в кількох компонентах. */
export const layout = {
  screenPadding: 16,
  cardRadius: 16,
  tileRadius: 20,
  sheetRadius: 20,
  pillRadius: 999,
} as const;

/** М'яка тінь для білих карток. */
export const cardShadow = {
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
} as const;
