import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  Platform,
  useWindowDimensions,
} from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { Image } from 'expo-image';
import * as NativeSplash from 'expo-splash-screen';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { contentPackService } from '../src/services/contentPackService';
import { checkInternetAvailable } from '../src/utils/networkCheck';
import { useReduceMotion } from '../src/hooks/useReduceMotion';

const useNativeSplashAnim = Platform.OS !== 'web';

const SPARKLES = [
  { key: 's1', top: '9%', left: '12%', size: 22, flip: false },
  { key: 's2', top: '14%', left: '80%', size: 26, flip: true },
  { key: 's3', top: '42%', left: '8%', size: 18, flip: true },
  { key: 's4', top: '36%', left: '86%', size: 20, flip: false },
] as const;

export default function SplashScreen() {
  const { width, height } = useWindowDimensions();
  // Show the whole 9:16 picture, centred a little above the middle, on any screen shape.
  const artWidth = Math.min(width, (height * 9) / 16);
  const artHeight = (artWidth * 16) / 9;
  const artTop = Math.max(0, (height - artHeight) * 0.3);
  const router = useRouter();
  const { isLoading, isAuthenticated, isGuest, language } = useApp();
  const reduceMotion = useReduceMotion();

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  const starPulseAnim = useRef(new Animated.Value(1)).current;
  const progressBarAnim = useRef(new Animated.Value(0)).current;

  const artOpacity = useRef(new Animated.Value(0)).current;
  const [artReady, setArtReady] = useState(false);
  const artReadyRef = useRef(false);
  const artShownAtRef = useRef(0);
  const markArtReady = () => {
    if (artReadyRef.current) return;
    artReadyRef.current = true;
    artShownAtRef.current = Date.now();
    setArtReady(true);
    NativeSplash.hideAsync().catch(() => {});
    Animated.timing(artOpacity, { toValue: 1, duration: 350, useNativeDriver: true }).start();
  };

  const hasNavigated = useRef(false);
  const bootCheckRef = useRef<Promise<{ packInstalled: boolean; setupSkipped: boolean }> | null>(null);
  const onlineCheckRef = useRef<Promise<boolean> | null>(null);

  useEffect(() => {
    if (!bootCheckRef.current) {
      bootCheckRef.current = Promise.all([
        Platform.OS === 'web' ? Promise.resolve(true) : contentPackService.init().catch(() => false),
        Platform.OS === 'web' ? Promise.resolve(true) : contentPackService.isSetupSkipped().catch(() => false),
      ]).then(([packInstalled, setupSkipped]) => ({ packInstalled, setupSkipped }));
    }
  }, []);

  // Only probe internet connectivity when auth has resolved to signed-out/non-guest,
  // so logged-in and guest launches never block on a startup network check.
  useEffect(() => {
    if (!isLoading && !isAuthenticated && !isGuest && !onlineCheckRef.current) {
      onlineCheckRef.current = checkInternetAvailable(1800).catch(() => false);
    }
  }, [isLoading, isAuthenticated, isGuest]);

  const latestAuthRef = useRef({ isAuthenticated, isGuest });
  latestAuthRef.current = { isAuthenticated, isGuest };
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const navigateToOnboarding = async () => {
    if (isLoading || hasNavigated.current) return;
    hasNavigated.current = true;

    const boot = await (bootCheckRef.current || Promise.resolve({ packInstalled: true, setupSkipped: true }));
    if (!isMountedRef.current) return;

    const { isAuthenticated: authed, isGuest: guest } = latestAuthRef.current;
    const needsOnlineProbe = !(authed || guest) && (Platform.OS === 'web' || boot.packInstalled || boot.setupSkipped);
    const onlinePromise = needsOnlineProbe
      ? (onlineCheckRef.current || (onlineCheckRef.current = checkInternetAvailable(1800).catch(() => false)))
      : Promise.resolve(true);

    const [online] = await Promise.all([
      onlinePromise,
      new Promise<void>((resolve) => {
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 0,
            duration: 180,
            useNativeDriver: true,
          }),
          Animated.timing(scaleAnim, {
            toValue: 1,
            duration: 180,
            useNativeDriver: true,
          }),
        ]).start(() => resolve());
      }),
    ]);
    if (!isMountedRef.current) return;
    if (Platform.OS !== 'web' && !boot.packInstalled && !boot.setupSkipped) {
      router.replace('/setup');
    } else if (authed || guest) {
      router.replace('/home');
    } else if (online) {
      router.replace('/login');
    } else {
      router.replace('/offline-warning');
    }
  };

  const mountTimeRef = useRef(Date.now());
  useEffect(() => {
    const fallback = setTimeout(markArtReady, 1200);
    return () => clearTimeout(fallback);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Visual entrance & idle floating loops (mount only; skips decorative loops when Reduce Motion is ON)
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: reduceMotion ? 120 : 380,
        useNativeDriver: useNativeSplashAnim,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 40,
        useNativeDriver: useNativeSplashAnim,
      }),
    ]).start();

    if (reduceMotion) return;

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -10,
          duration: 1800,
          useNativeDriver: useNativeSplashAnim,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1800,
          useNativeDriver: useNativeSplashAnim,
        }),
      ])
    );
    floatLoop.start();

    const starLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(starPulseAnim, {
          toValue: 1.15,
          duration: 1200,
          useNativeDriver: useNativeSplashAnim,
        }),
        Animated.timing(starPulseAnim, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: useNativeSplashAnim,
        }),
      ])
    );
    starLoop.start();

    const progressLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(progressBarAnim, {
          toValue: 1,
          duration: 950,
          useNativeDriver: useNativeSplashAnim,
        }),
        Animated.timing(progressBarAnim, {
          toValue: 0,
          duration: 950,
          useNativeDriver: useNativeSplashAnim,
        }),
      ])
    );
    progressLoop.start();

    return () => {
      floatLoop.stop();
      starLoop.stop();
      progressLoop.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduceMotion]);

  // Fast, responsive splash transition: crisp 700ms brand reveal, then instant navigation once ready
  useEffect(() => {
    if (!artReady) return;
    const minSplashDuration = 700;
    const elapsed = Date.now() - artShownAtRef.current;
    const remainingTime = Math.max(0, minSplashDuration - elapsed);

    const timer = setTimeout(() => {
      if (!isLoading) {
        navigateToOnboarding();
      }
    }, remainingTime);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, artReady]);

  return (
    <SafeAreaView style={styles.safeContainer} edges={['bottom']}>
      <View pointerEvents="none" style={styles.background}>
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="sky" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#69D1FB" />
              <Stop offset="60%" stopColor="#7FD0F5" />
              <Stop offset="100%" stopColor="#9DD1EF" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#sky)" />
        </Svg>
        <Animated.View
          style={[
            styles.illustrationWrap,
            {
              width: artWidth,
              height: artHeight,
              top: artTop,
              left: (width - artWidth) / 2,
              opacity: artOpacity,
              transform: [
                { translateY: floatAnim.interpolate({ inputRange: [-10, 0], outputRange: [-6, 0] }) },
                { scale: floatAnim.interpolate({ inputRange: [-10, 0], outputRange: [1.03, 1] }) },
                { rotate: floatAnim.interpolate({ inputRange: [-10, 0], outputRange: ['-0.5deg', '0.3deg'] }) },
              ],
            },
          ]}
        >
          <Image
            source={require('../assets/images/splash_boy_pencil.webp')}
            style={styles.illustration}
            contentFit="contain"
            priority="high"
            onLoad={markArtReady}
            onError={markArtReady}
          />
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="artBottomBlend" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="80%" stopColor="#9DD1EF" stopOpacity="0" />
                <Stop offset="100%" stopColor="#9DD1EF" stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#artBottomBlend)" />
          </Svg>
        </Animated.View>
        {SPARKLES.map((sp) => (
          <Animated.Text
            key={sp.key}
            style={[
              styles.sparkle,
              {
                top: sp.top,
                left: sp.left,
                fontSize: sp.size,
                opacity: starPulseAnim.interpolate({ inputRange: [1, 1.15], outputRange: sp.flip ? [1, 0.25] : [0.25, 1] }),
                transform: [{ scale: starPulseAnim }],
              },
            ]}
          >
            ✦
          </Animated.Text>
        ))}
      </View>
      <TouchableOpacity
        activeOpacity={1}
        onPress={navigateToOnboarding}
        style={styles.touchableArea}
      >
        <Animated.View
          style={[
            styles.contentContainer,
            {
              opacity: Animated.multiply(fadeAnim, artOpacity),
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <View style={[styles.textContainer, height < 680 && {
            paddingBottom: 0,
            transformOrigin: 'bottom',
            transform: [{ scale: Math.max(0.65, height / 680) }],
          }]}>
            <Image
              source={require('../assets/images/brand/clevo_wordmark.webp')}
              style={[styles.wordmark, { width: Math.min(340, width * 0.84) }]}
              contentFit="contain"
              accessibilityLabel="Clevo Kids"
            />
            <View style={styles.subtitleCol}>
              <Text style={styles.subtitle}>{language === 'gu' ? 'આજે શીખો' : language === 'hi' ? 'आज सीखें' : 'Learn Today'}</Text>
              <Text style={styles.subtitle}>{language === 'gu' ? 'આવતીકાલે નેતૃત્વ કરો' : language === 'hi' ? 'कल नेतृत्व करें' : 'Lead Tomorrow'}</Text>
            </View>
            <View style={styles.loadingStatusWrap}>
              <View style={styles.loadingTrack}>
                <Animated.View
                  style={[
                    styles.loadingFill,
                    {
                      transform: [
                        {
                          translateX: progressBarAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [-56, 112],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              </View>
              <Text style={styles.loadingStatusText}>
                {language === 'gu'
                  ? 'તૈયાર થઈ રહ્યું છે...'
                  : language === 'hi'
                    ? 'तैयार हो रहा है...'
                    : 'Getting ready...'}
              </Text>
            </View>
          </View>
        </Animated.View>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: '#69D1FB',
  },
  touchableArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  contentContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingVertical: 20,
    paddingHorizontal: 20,
  },
  background: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    overflow: 'hidden',
  },
  illustrationWrap: {
    position: 'absolute',
  },
  sparkle: {
    position: 'absolute',
    color: '#FFF6C2',
    textShadowColor: 'rgba(245, 158, 11, 0.8)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  wordmark: {
    aspectRatio: 720 / 159,
    marginBottom: 10,
  },
  fadeEdge: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    height: 2,
    backgroundColor: '#FFFFFF',
  },
  illustration: {
    height: '100%',
    width: '100%',
  },
  topStarsContainer: {
    width: '100%',
    height: 90,
    position: 'relative',
  },
  floatingStar: {
    position: 'absolute',
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
  },
  starTopLeft: {
    top: 15,
    left: 20,
  },
  starTopRight: {
    top: 10,
    right: 18,
  },
  textContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    maxWidth: '100%',
    marginBottom: Platform.OS === 'ios' ? 26 : 18,
    paddingTop: 14,
    paddingBottom: 14,
    paddingHorizontal: 20,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    shadowColor: '#1E3A8A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 4,
  },
  appName: {
    fontSize: 42,
    fontWeight: '700',
    color: '#1E3A8A', // Deep royal navy
    letterSpacing: -0.6,
    textAlign: 'center',
    marginBottom: 8,
    textShadowColor: 'rgba(30, 58, 138, 0.15)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 6,
  },
  subtitleCol: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#3B82F6', // Playful royal blue
    textAlign: 'center',
    letterSpacing: 0.2,
    lineHeight: 27,
  },
  loadingStatusWrap: {
    marginTop: 14,
    alignItems: 'center',
    gap: 6,
  },
  loadingTrack: {
    width: 140,
    height: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(59, 130, 246, 0.18)',
    overflow: 'hidden',
  },
  loadingFill: {
    width: 68,
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#2563EB',
  },
  loadingStatusText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E40AF',
    letterSpacing: 0.2,
  },
});
