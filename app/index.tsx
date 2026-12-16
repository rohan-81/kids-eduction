import React, { useEffect, useRef } from 'react';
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
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { contentPackService } from '../src/services/contentPackService';
import { checkInternetAvailable } from '../src/utils/networkCheck';

const SPARKLES = [
  { key: 's1', top: '9%', left: '12%', size: 22, flip: false },
  { key: 's2', top: '14%', left: '80%', size: 26, flip: true },
  { key: 's3', top: '42%', left: '8%', size: 18, flip: true },
  { key: 's4', top: '36%', left: '86%', size: 20, flip: false },
] as const;

export default function SplashScreen() {
  const { width, height } = useWindowDimensions();
  const router = useRouter();
  const { isLoading, isAuthenticated, isGuest, language } = useApp();

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  const starPulseAnim = useRef(new Animated.Value(1)).current;
  const progressBarAnim = useRef(new Animated.Value(0)).current;

  const hasNavigated = useRef(false);
  const bootCheckRef = useRef<Promise<{ packInstalled: boolean; setupSkipped: boolean; online: boolean }> | null>(null);

  useEffect(() => {
    if (!bootCheckRef.current) {
      bootCheckRef.current = Promise.all([
        contentPackService.init().catch(() => false),
        contentPackService.isSetupSkipped().catch(() => false),
        checkInternetAvailable(2800).catch(() => false),
      ]).then(([packInstalled, setupSkipped, online]) => ({ packInstalled, setupSkipped, online }));
    }
  }, []);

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

    const boot = await (bootCheckRef.current || Promise.resolve({ packInstalled: true, setupSkipped: true, online: true }));
    if (!isMountedRef.current) return;

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (!isMountedRef.current) return;
      const { isAuthenticated: authed, isGuest: guest } = latestAuthRef.current;
      if (Platform.OS !== 'web' && !boot.packInstalled && !boot.setupSkipped) {
        router.replace('/setup');
      } else if (authed || guest) {
        router.replace('/home');
      } else if (boot.online) {
        router.replace('/login');
      } else {
        router.replace('/offline-warning');
      }
    });
  };

  const mountTimeRef = useRef(Date.now());

  // Visual entrance & idle floating loops (mount only)
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -10,
          duration: 1800,
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1800,
          useNativeDriver: true,
        }),
      ])
    );
    floatLoop.start();

    const starLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(starPulseAnim, {
          toValue: 1.15,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(starPulseAnim, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: true,
        }),
      ])
    );
    starLoop.start();

    const progressLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(progressBarAnim, {
          toValue: 1,
          duration: 950,
          useNativeDriver: true,
        }),
        Animated.timing(progressBarAnim, {
          toValue: 0,
          duration: 950,
          useNativeDriver: true,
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
  }, []);

  // Fast, responsive splash transition: minimum 1000ms brand reveal, then instant navigation once ready
  useEffect(() => {
    const minSplashDuration = 1000;
    const elapsed = Date.now() - mountTimeRef.current;
    const remainingTime = Math.max(0, minSplashDuration - elapsed);

    const timer = setTimeout(() => {
      if (!isLoading) {
        navigateToOnboarding();
      }
    }, remainingTime);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading]);

  return (
    <SafeAreaView style={styles.safeContainer} edges={['bottom']}>
      <View pointerEvents="none" style={styles.background}>
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="sky" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#6CCFF0" />
              <Stop offset="55%" stopColor="#85E5FA" />
              <Stop offset="82%" stopColor="#E3F6FF" />
              <Stop offset="95%" stopColor="#FFFFFF" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#sky)" />
        </Svg>
        <Animated.View
          style={[
            styles.illustrationWrap,
            {
              transform: [
                { translateY: floatAnim },
                { scale: floatAnim.interpolate({ inputRange: [-10, 0], outputRange: [1.1, 1.06] }) },
                { rotate: floatAnim.interpolate({ inputRange: [-10, 0], outputRange: ['-1.2deg', '0.6deg'] }) },
              ],
            },
          ]}
        >
          <Image
            source={require('../assets/images/splash_boy_pencil.webp')}
            style={styles.illustration}
            contentFit="cover"
            contentPosition="center"
          />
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
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="splashBottomScrim" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="65%" stopColor="#FFFFFF" stopOpacity="0" />
              <Stop offset="83%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <Stop offset="99%" stopColor="#FFFFFF" stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#splashBottomScrim)" />
        </Svg>
        <View style={styles.fadeEdge} />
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
              opacity: fadeAnim,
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
    backgroundColor: '#FFFFFF',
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
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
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
    paddingBottom: Platform.OS === 'ios' ? 30 : 24,
    width: '100%',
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
