import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import Svg, { Defs, Pattern, RadialGradient, Rect, Stop, Path } from 'react-native-svg';
import { useApp } from '../../context/AppContext';
import { dailyCopy } from '../../data/dailyGameContent';
import { readDailyResults } from '../../services/dailyGameStorage';
import { availableDailyGames, dailyClock } from '../../utils/dailyGames';
import { formatNumberDigits } from '../../utils/languageData';
import { dailyGameTheme } from '../../theme/dailyGameTheme';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { useScreenActive } from '../../hooks/useScreenActive';
import { ClayBlock } from '../clay/ClayBlock';
import { ClaySparkle } from '../clay/ClaySparkle';
import { clayLip, clayTones } from '../../theme/clayTheme';

const useNative = Platform.OS !== 'web';
const PLAY_LABEL = { gu: 'રમો', hi: 'खेलो', en: 'Play' } as const;

export function DailyHomeCard() {
  const router = useRouter();
  const { language, ageGroup, activeProfileId, currentUser } = useApp();
  const scope = `${currentUser?.id ?? 'guest'}:${activeProfileId}`;
  const copy = dailyCopy[language];
  const [status, setStatus] = useState<{ scope: string; day: number; remaining: number }>();
  useFocusEffect(useCallback(() => {
    let active = true;
    let midnightTimer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      const { day, remainingSeconds } = dailyClock();
      readDailyResults(scope).then(results => {
        if (active) {
          const remaining = availableDailyGames(ageGroup).filter(game => results[day]?.[game] === undefined).length;
          setStatus({ scope, day, remaining });
        }
      }).catch(() => { if (active) setStatus(undefined); });
      if (midnightTimer) clearTimeout(midnightTimer);
      midnightTimer = setTimeout(refresh, Math.max(1000, (remainingSeconds + 2) * 1000));
    };
    refresh();
    return () => { active = false; if (midnightTimer) clearTimeout(midnightTimer); };
  }, [scope, ageGroup]));
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const isActive = useScreenActive();
  const animate = isActive && !reduceMotion;
  const big = width >= 768;
  const artSize = big ? 190 : width < 360 ? 120 : 140;

  // Shared motion: breathing glow (card halo + play button), idle art bob, sparkle twinkle.
  const breath = useRef(new Animated.Value(0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  const twinkle = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!animate) {
      breath.setValue(0.5);
      bob.setValue(0.5);
      twinkle.setValue(0.75);
      return;
    }
    const sine = Easing.inOut(Easing.sin);
    const loops = [
      Animated.loop(Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: 1000, easing: sine, useNativeDriver: useNative }),
        Animated.timing(breath, { toValue: 0, duration: 1000, easing: sine, useNativeDriver: useNative }),
      ])),
      Animated.loop(Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1400, easing: sine, useNativeDriver: useNative }),
        Animated.timing(bob, { toValue: 0, duration: 1400, easing: sine, useNativeDriver: useNative }),
      ])),
      Animated.loop(Animated.timing(twinkle, { toValue: 3, duration: 2400, easing: Easing.linear, useNativeDriver: useNative })),
    ];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [animate, breath, bob, twinkle]);

  const glowOpacity = breath.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });
  const haloOpacity = breath.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0.95] });
  const haloScale = breath.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.08] });
  const artY = bob.interpolate({ inputRange: [0, 1], outputRange: [-4, 4] });
  const artRotate = bob.interpolate({ inputRange: [0, 1], outputRange: ['-2deg', '2deg'] });
  // Three sparkles twinkle one after another (phase-shifted triangle waves of one driver).
  const sparkleAt = (phase: number) =>
    twinkle.interpolate({
      inputRange: [0, phase, phase + 0.5, phase + 1, 3],
      outputRange: [0, 0, 1, 0, 0],
      extrapolate: 'clamp',
    });
  const showRemaining = status?.scope === scope && status.day === dailyClock().day;

  return (
    <View style={styles.wrap}>
      {/* Soft coral glow pulsing behind the card (one SVG radial, no blur). */}
      <Animated.View pointerEvents="none" style={[styles.glow, { opacity: animate ? glowOpacity : 0.8 }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="dailyCardGlow" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0" stopColor="#FF8C6E" stopOpacity="0.5" />
              <Stop offset="0.7" stopColor="#FF8C6E" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#dailyCardGlow)" />
        </Svg>
      </Animated.View>

      <ClayBlock
        tone="coral"
        radius={28}
        lip={clayLip.lg}
        accessibilityLabel={copy.title}
        onPress={() => router.push('/daily')}
        style={styles.card}
        faceStyle={[styles.face, big && styles.faceBig]}
        background={
          <Svg width="100%" height="100%">
            <Defs>
              <Pattern id="dailyStripes" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
                <Rect width="13" height="26" fill="#FFFFFF" fillOpacity="0.07" />
              </Pattern>
              <RadialGradient id="dailySun" cx="80%" cy="40%" rx="45%" ry="60%">
                <Stop offset="0" stopColor="#FFEC96" stopOpacity="0.55" />
                <Stop offset="1" stopColor="#FFEC96" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#dailyStripes)" />
            <Rect width="100%" height="100%" fill="url(#dailySun)" />
          </Svg>
        }
      >
        <View style={styles.textCol}>
          {showRemaining && status ? (
            <View style={styles.chip}>
              <Svg width={14} height={14} viewBox="0 0 24 24">
                <Path d="M12 0 L14.6 9.4 L24 12 L14.6 14.6 L12 24 L9.4 14.6 L0 12 L9.4 9.4 Z" fill={clayTones.orange.c} />
              </Svg>
              <Text style={styles.chipText} numberOfLines={1}>
                {copy.remaining} · {formatNumberDigits(status.remaining, language)}
              </Text>
            </View>
          ) : null}
          <Text style={[styles.title, big && styles.titleBig]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
            {copy.title}
          </Text>
          <View style={styles.playWrap}>
            <Animated.View
              pointerEvents="none"
              style={[styles.halo, { opacity: animate ? haloOpacity : 0.7, transform: [{ scale: animate ? haloScale : 1 }] }]}
            >
              <Svg width="100%" height="100%">
                <Defs>
                  <RadialGradient id="dailyPlayHalo" cx="50%" cy="50%" rx="50%" ry="50%">
                    <Stop offset="0" stopColor="#FFE678" stopOpacity="0.95" />
                    <Stop offset="0.7" stopColor="#FFE678" stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#dailyPlayHalo)" />
              </Svg>
            </Animated.View>
            <View style={styles.playLip} />
            <View style={styles.playFace}>
              <Text style={styles.playText} numberOfLines={1}>{PLAY_LABEL[language] ?? PLAY_LABEL.en}</Text>
              <Svg width={14} height={14} viewBox="0 0 10 10">
                <Path d="M2 1L9 5 2 9Z" fill={clayTones.button.ink} />
              </Svg>
            </View>
          </View>
        </View>

        <Animated.View
          pointerEvents="none"
          style={[styles.artWrap, { width: artSize, height: artSize, transform: [{ translateY: artY }, { rotate: artRotate }] }]}
        >
          <Image source={dailyGameTheme.scale.art} style={styles.art} contentFit="contain" />
        </Animated.View>

        <ClaySparkle size={18} style={{ top: 14, right: artSize + 4 }} twinkle={sparkleAt(0)} />
        <ClaySparkle size={15} style={{ bottom: 22, right: 12 }} twinkle={sparkleAt(1)} />
        <ClaySparkle size={11} color="#FFE27A" style={{ bottom: 30, right: artSize - 10 }} twinkle={sparkleAt(2)} />
      </ClayBlock>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    marginTop: 8,
    marginBottom: 8,
  },
  glow: {
    position: 'absolute',
    left: -14,
    right: -14,
    top: -18,
    bottom: -18,
  },
  card: {
    width: '100%',
  },
  face: {
    minHeight: 150,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingLeft: 16,
    paddingRight: 8,
  },
  faceBig: {
    minHeight: 200,
    paddingLeft: 28,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
    gap: 8,
    zIndex: 1,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderBottomWidth: 3,
    borderBottomColor: '#E9AFA6',
  },
  chipText: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '800',
    color: '#C93A2B',
  },
  title: {
    fontSize: 30,
    lineHeight: 40,
    fontWeight: '900',
    color: '#FFFFFF',
    textShadowColor: '#B9362A',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 1,
  },
  titleBig: {
    fontSize: 40,
    lineHeight: 52,
  },
  playWrap: {
    minWidth: 112,
    height: 46,
    marginTop: 2,
  },
  halo: {
    position: 'absolute',
    left: -18,
    right: -18,
    top: -14,
    bottom: -16,
  },
  playLip: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 4,
    height: 42,
    borderRadius: 21,
    backgroundColor: clayTones.button.d,
  },
  playFace: {
    height: 42,
    borderRadius: 21,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: clayTones.button.c,
    borderTopWidth: 2,
    borderTopColor: 'rgba(255,255,255,0.6)',
  },
  playText: {
    fontSize: 19,
    fontWeight: '900',
    color: clayTones.button.ink,
  },
  artWrap: {
    flexShrink: 0,
    marginRight: 2,
  },
  art: {
    width: '100%',
    height: '100%',
  },
});
