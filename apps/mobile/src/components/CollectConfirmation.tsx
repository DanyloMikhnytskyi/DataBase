import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, fontSize } from '../theme';
import { useT } from '../i18n';

/**
 * Блок «Collection confirmed» з анімацією кружечка:
 * кільце малюється за годинниковою стрілкою -> з центру росте суцільне коло ->
 * невеликий "відскок" -> галочка проявляється зліва направо -> тонке кільце-хвиля.
 * Через ~2 с один повтор: коло пульсує, хвиля біжить ще раз.
 * Тільки Animated (без svg), все на native driver (на web - JS).
 */

const C = '#224D44'; // колір кола
const BOX = 40; // діаметр суцільного кола
const S = 36; // зовнішній діаметр кільця
const CHECK = 24; // розмір галочки
const NATIVE = Platform.OS !== 'web';

/**
 * Половинка кільця. Кільце малюється з двох половинок (права: 0-180 градусів,
 * ліва: 180-360), кожна - це повне рівне кільце, видиме тільки у своєму "вікні"
 * і повернуте навколо центру. При -180 градусів половинка повністю поза вікном,
 * при 0 - на місці. Так виходить дуга за годинниковою стрілкою без svg.
 */
function Half({ side, progress }: { side: 'left' | 'right'; progress: Animated.Value }) {
  const right = side === 'right';
  const rotate = progress.interpolate({
    inputRange: right ? [0, 0.5] : [0.5, 1],
    outputRange: ['-180deg', '0deg'],
    extrapolate: 'clamp',
  });
  const win = { position: 'absolute', top: 0, left: right ? S / 2 : 0, width: S / 2, height: S, overflow: 'hidden' } as const;
  const full = { position: 'absolute', top: 0, left: right ? -S / 2 : 0, width: S, height: S } as const;
  return (
    <View style={win}>
      <Animated.View style={[full, { transform: [{ rotate }] }]}>
        <View style={win}>
          <View style={[full, { borderRadius: S / 2, borderWidth: 2, borderColor: C }]} />
        </View>
      </Animated.View>
    </View>
  );
}

/** Анімація з абсолютним стартом: чекає `at` мс від початку, потім виконує `anim`. */
const at = (ms: number, anim: Animated.CompositeAnimation) =>
  Animated.sequence([Animated.delay(ms), anim]);

const to = (v: Animated.Value, toValue: number, duration: number, easing = Easing.linear) =>
  Animated.timing(v, { toValue, duration, easing, useNativeDriver: NATIVE });

export function CollectConfirmation() {
  const t = useT();

  const ring = useRef(new Animated.Value(0)).current; // 0..1 прогрес кільця
  const dot = useRef(new Animated.Value(0)).current; // масштаб суцільного кола
  const pulse = useRef(new Animated.Value(1)).current; // масштаб усього кружечка (повтор)
  const check = useRef(new Animated.Value(0)).current; // 0..1 прогрес галочки
  const ripple = useRef(new Animated.Value(0)).current; // 0..1 прогрес хвилі

  useEffect(() => {
    const out = Easing.out(Easing.cubic);
    const anim = Animated.parallel([
      // 0-350: кільце
      to(ring, 1, 350),
      // 350-480: коло росте до кільця (0.9 * 40 = 36); далі відскок 1.08 -> 0.9 -> 1
      Animated.sequence([
        Animated.delay(350),
        to(dot, 0.9, 130, out),
        to(dot, 1.08, 60),
        to(dot, 0.9, 60),
        to(dot, 1, 50),
      ]),
      // 700-950: галочка зліва направо
      at(700, to(check, 1, 250, out)),
      // хвиля: 650-1050, потім повтор о 2050
      Animated.sequence([
        Animated.delay(650),
        to(ripple, 1, 400, out),
        Animated.delay(1000),
        Animated.timing(ripple, { toValue: 0, duration: 0, useNativeDriver: NATIVE }),
        to(ripple, 1, 400, out),
      ]),
      // повтор о 2050: пульс кола 1 -> 1.08 -> 1
      Animated.sequence([Animated.delay(2050), to(pulse, 1.08, 150, out), to(pulse, 1, 150)]),
    ]);
    anim.start();
    return () => anim.stop();
  }, [ring, dot, pulse, check, ripple]);

  const rippleScale = ripple.interpolate({ inputRange: [0, 1], outputRange: [1, 1.4] });
  // при 0 хвиля невидима (до 650 мс і після скидання), одразу зі стартом з'являється
  const rippleOpacity = ripple.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 1, 0] });
  const checkX = check.interpolate({ inputRange: [0, 1], outputRange: [-CHECK, 0] });
  const checkInnerX = check.interpolate({ inputRange: [0, 1], outputRange: [CHECK, 0] });

  return (
    <View style={styles.root}>
      <View style={styles.box}>
        <Animated.View
          pointerEvents="none"
          style={[styles.ripple, { opacity: rippleOpacity, transform: [{ scale: rippleScale }] }]}
        />
        <Animated.View style={[styles.fill, { transform: [{ scale: pulse }] }]}>
          <View style={styles.ring}>
            <Half side="right" progress={ring} />
            <Half side="left" progress={ring} />
          </View>
          <Animated.View style={[styles.dot, { transform: [{ scale: dot }] }]} />
          <View style={styles.checkBox}>
            <Animated.View style={[styles.checkClip, { transform: [{ translateX: checkX }] }]}>
              <Animated.View style={{ transform: [{ translateX: checkInnerX }] }}>
                <Ionicons name="checkmark" size={CHECK} color={colors.white} />
              </Animated.View>
            </Animated.View>
          </View>
        </Animated.View>
      </View>
      <Text style={styles.title}>{t('collect.confirmed')}</Text>
      <Text style={styles.body}>{t('collect.showStaff')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: 42 },
  box: { width: BOX, height: BOX, alignSelf: 'center' },
  fill: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', top: (BOX - S) / 2, left: (BOX - S) / 2, width: S, height: S },
  dot: { position: 'absolute', width: BOX, height: BOX, borderRadius: BOX / 2, backgroundColor: C },
  checkBox: { position: 'absolute', top: (BOX - CHECK) / 2, left: (BOX - CHECK) / 2, width: CHECK, height: CHECK },
  checkClip: { width: CHECK, height: CHECK, overflow: 'hidden' },
  ripple: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: BOX,
    height: BOX,
    borderRadius: BOX / 2,
    borderWidth: 1.5,
    borderColor: C,
  },
  title: { ...font('bold', fontSize.body, colors.teal), textAlign: 'center', marginTop: 24 },
  // текст ліворуч, блок відступає ~45pt від країв (як на референсі)
  body: { ...font('regular', fontSize.body), marginTop: 8, paddingHorizontal: 45 },
});
