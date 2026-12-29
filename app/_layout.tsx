// First: caps font scaling and fixes Gujarati / Hindi line heights for every Text in the app.
import '../src/theme/cloudTextGuard';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Platform, AppState, AppStateStatus, BackHandler, ToastAndroid, View, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import { listenForDailyReminder } from '../src/services/dailyReminders';
import { enableFreeze } from 'react-native-screens';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as NativeSplash from 'expo-splash-screen';

// Keep the native splash until the first screen is drawn, so no blank white frame shows.
NativeSplash.preventAutoHideAsync().catch(() => {});
setTimeout(() => {
  NativeSplash.hideAsync().catch(() => {});
}, 2500);
import { Image as ExpoImage } from 'expo-image';
import { useFonts } from 'expo-font';
import { cloudFontAssets } from '../src/theme/cloudFonts';
import { AppProvider, useSettings } from '../src/context/AppContext';
import { kidPalette, kidSizes } from '../src/theme/kidTheme';
import { crashReportingService } from '../src/services/crashReportingService';
import { DEFAULT_PREFERENCES, storageService } from '../src/services/storageService';
import type { AppLanguage } from '../src/types';

if (Platform.OS !== 'web') {
  enableFreeze(true);
}

function DailyReminderRoute() {
  const router = useRouter();
  React.useEffect(() => {
    let active = true;
    let stop: (() => void) | undefined;
    void listenForDailyReminder(() => router.navigate('/daily'), () => active).then(unsubscribe => {
      if (active) stop = unsubscribe;
      else unsubscribe?.();
    }).catch(() => {});
    return () => { active = false; stop?.(); };
  }, [router]);
  return null;
}

const shellStyles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: kidSizes.maxContent,
    alignSelf: 'center',
    backgroundColor: 'transparent',
    overflow: 'visible',
  },
});
import { audioService, ensureNativeAudioMode, type SpeechFailure } from '../src/services/audioService';
import { rhymeAudioService } from '../src/services/rhymeAudioService';
import { soundEffects } from '../src/services/soundEffects';
import { ScreenWellnessOverlay } from '../src/components/ScreenWellnessOverlay';
import { warmUpBackend } from '../src/services/backendWarmup';
import { contentPackService } from '../src/services/contentPackService';
import { useReduceMotion } from '../src/hooks/useReduceMotion';

function GlobalAudioRouteWatcher() {
  const pathname = usePathname();
  const prevPathRef = useRef(pathname);

  // 1. Immediately silence previous screen audio BEFORE newly mounted child useEffects trigger speech
  useLayoutEffect(() => {
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      audioService.stop();
      rhymeAudioService.stop();
      soundEffects.stopAnimalSound();
      soundEffects.stopBgm();

      // On Web: Prevent 'Blocked aria-hidden on an element because its descendant retained focus'
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      }
    }
  }, [pathname]);

  // 2. Android & Mobile: Immediately silence audio when app goes to background or screen locks
  useEffect(() => {
    const appStateSub = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      // Only 'background' stops audio. iOS reports 'inactive' for transient overlays (Control
      // Center, notification shade, Face ID prompt) where the child is still in the app; stopping
      // there restarted rhymes from the top. Real backgrounding always passes through 'background',
      // and phone calls interrupt the audio session at the OS level.
      if (nextAppState === 'background') {
        audioService.stop();
        rhymeAudioService.stop();
        soundEffects.stopAnimalSound();
        soundEffects.stopBgm();
      } else if (nextAppState === 'active' && Platform.OS === 'android') {
        void ensureNativeAudioMode(true);
      }
    });

    return () => {
      appStateSub.remove();
    };
  }, []);

  // 2b. Web & Desktop Browser: Immediately silence audio when browser tab is hidden
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        audioService.stop();
        rhymeAudioService.stop();
        soundEffects.stopAnimalSound();
        soundEffects.stopBgm();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange, { passive: true });

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // 3. Android: Friendly double-tap Back to exit on Home screen
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    let lastBackPressTime = 0;
    const onBackPress = () => {
      if (pathname === '/home' || pathname === '/') {
        const now = Date.now();
        if (now - lastBackPressTime < 2000) {
          BackHandler.exitApp();
          return true;
        }
        lastBackPressTime = now;
        if (ToastAndroid?.show) {
          ToastAndroid.show('બહાર નીકળવા માટે ફરીથી દબાવો (Press back again to exit)', ToastAndroid.SHORT);
        }
        return true;
      }
      return false;
    };

    const backSub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => {
      backSub.remove();
    };
  }, [pathname]);

  return null;
}

interface CrashBoundaryState {
  hasError: boolean;
  language: AppLanguage;
}

function SpeechFeedbackNotice() {
  const { language } = useSettings();
  const { top } = useSafeAreaInsets();
  const path = usePathname();
  const [failure, setFailure] = useState<SpeechFailure | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    setFailure(null);
    const unsubscribe = audioService.addSpeechFailureListener((nextFailure) => {
      setFailure(nextFailure);
      clearTimeout(timer);
      timer = setTimeout(() => setFailure(null), 7000);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [path]);
  if (!failure) return null;
  const message = failure === 'missing-device-voice'
    ? {
      en: 'This voice is unavailable. Enable or download the lesson language in your device’s speech settings.',
      gu: 'આ અવાજ ઉપલબ્ધ નથી. ઉપકરણની અવાજ સેટિંગ્સમાં પાઠની ભાષા ચાલુ કરો અથવા ડાઉનલોડ કરો.',
      hi: 'यह आवाज़ उपलब्ध नहीं है। डिवाइस की वाणी सेटिंग में पाठ की भाषा चालू करें या डाउनलोड करें।',
    }
    : {
      en: 'The voice could not load. Check your connection and tap Read Aloud or Play again.',
      gu: 'અવાજ લોડ થયો નથી. ઇન્ટરનેટ તપાસો અને ફરી સાંભળો અથવા વગાડો.',
      hi: 'आवाज़ लोड नहीं हुई। इंटरनेट जाँचें और फिर से सुनें या चलाएँ।',
    };
  return (
    <View pointerEvents="none" style={[speechNoticeStyles.container, { top: top + 8 }]}>
      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={speechNoticeStyles.text}>
        {message[language]}
      </Text>
    </View>
  );
}

const speechNoticeStyles = StyleSheet.create({
  container: { position: 'absolute', left: 16, right: 16, zIndex: 100, alignItems: 'center' },
  text: { backgroundColor: '#78350F', color: '#FFFFFF', padding: 12, borderRadius: 12 },
});

class CrashErrorBoundary extends React.Component<{ children: React.ReactNode }, CrashBoundaryState> {
  state: CrashBoundaryState = { hasError: false, language: DEFAULT_PREFERENCES.language };

  static getDerivedStateFromError(): Pick<CrashBoundaryState, 'hasError'> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    void storageService.getPreferences().then(({ language }) => this.setState({ language }));
    crashReportingService.captureException(error, {
      screen: info?.componentStack ? 'react_error_boundary' : 'unknown',
      isFatal: true,
    });
  }

  render() {
    if (this.state.hasError) {
      const { language } = this.state;
      return (
        <View style={crashStyles.container}>
          <Text style={crashStyles.title}>
            {language === 'gu' ? 'કંઈક ખોટું થયું' : language === 'hi' ? 'कुछ गड़बड़ हुई' : 'Oops! Something went wrong'}
          </Text>
          <Text style={crashStyles.subtitle}>
            {language === 'gu' ? 'શીખવાનું ચાલુ રાખવા ફરી પ્રયાસ કરો.' : language === 'hi' ? 'सीखना जारी रखने के लिए फिर कोशिश करें।' : 'Please tap Try Again to continue learning.'}
          </Text>
          <TouchableOpacity
            style={crashStyles.button}
            onPress={() => this.setState({ hasError: false })}
            activeOpacity={0.85}
          >
            <Text style={crashStyles.buttonText}>
              {language === 'gu' ? 'ફરી પ્રયાસ કરો' : language === 'hi' ? 'फिर कोशिश करें' : 'Try Again'}
            </Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

const crashStyles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#FFFDF5',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 20,
  },
  button: {
    backgroundColor: '#7C3AED',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});

export default function RootLayout() {
  const reduceMotion = useReduceMotion();
  // Cloud Glass fonts (Montserrat + Anek Gujarati). Render once loaded, or on error fall back to system fonts.
  const [fontsLoaded, fontError] = useFonts(cloudFontAssets);
  // Initialize crash reporting, offline media pack, native TTS voices, and backend warm-up
  useEffect(() => {
    crashReportingService.init();
    audioService.loadNativeVoices().catch(() => {});
    warmUpBackend();
    contentPackService.init().then((installed) => {
      if (!installed) {
        void import('../src/services/assetPrefetchService')
          .then((mod) => mod.schedulePrefetchCharacterAssets())
          .catch(() => {});
      }
    }).catch(() => {});

    const memSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'background' && Platform.OS !== 'web') {
        ExpoImage.clearMemoryCache?.().catch(() => {});
      }
    });
    return () => memSub.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const fontLinkId = 'kidszone-google-fonts';
      if (!document.getElementById(fontLinkId)) {
        // Preconnect to Google Fonts servers for fastest font resolution
        const preconnect1 = document.createElement('link');
        preconnect1.rel = 'preconnect';
        preconnect1.href = 'https://fonts.googleapis.com';
        document.head.appendChild(preconnect1);

        const preconnect2 = document.createElement('link');
        preconnect2.rel = 'preconnect';
        preconnect2.href = 'https://fonts.gstatic.com';
        preconnect2.crossOrigin = 'anonymous';
        document.head.appendChild(preconnect2);

        const link = document.createElement('link');
        link.id = fontLinkId;
        link.rel = 'stylesheet';
        link.href =
          'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+Gujarati:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@400;500;600;700&display=swap';
        document.head.appendChild(link);

        const style = document.createElement('style');
        style.id = 'kidszone-font-styles';
        style.textContent = `
          html, body, #root {
            min-height: 100%;
            background: linear-gradient(180deg, #E0F2FE 0%, #FFFDF5 40%, #FEF9C3 75%, #FDE68A 100%) !important;
            background-attachment: fixed !important;
          }

          /* Multilingual Typography System:
             English: Inter
             Gujarati: Noto Sans Gujarati
             Hindi: Noto Sans Devanagari
          */
          html, body, #root, button, input, select, textarea {
            font-family: 'Noto Sans Gujarati', 'Noto Sans Devanagari', 'Inter', 'Noto Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
            text-rendering: optimizeLegibility;
            letter-spacing: normal;
          }

          /* Global safeguards: prevent clipping of upper matras (શિરોરેખા/માત્રા) and lower vowel signs */
          [dir="auto"], [class*="r-text-"] {
            overflow: visible !important;
          }

          /* Ensure all text nodes have vertical breathing room so glyphs never clip */
          :lang(gu), [lang="gu"], :lang(hi), [lang="hi"] {
            letter-spacing: normal !important;
            font-feature-settings: "kern" 1, "liga" 1, "clig" 1;
            line-height: 1.5;
          }

          .classic-cert-title, .classic-cert-title * {
            font-family: 'Cinzel', 'Playfair Display', Georgia, 'Times New Roman', serif !important;
            letter-spacing: 1.5px !important;
          }
          .classic-cert-signature, .classic-cert-signature * {
            font-family: 'Great Vibes', 'Brush Script MT', cursive !important;
          }

          /* Prevent Chrome/Edge autofill from painting an opaque blue block inside rounded inputs */
          input:-webkit-autofill,
          input:-webkit-autofill:hover,
          input:-webkit-autofill:focus,
          input:-webkit-autofill:active {
            -webkit-background-clip: text !important;
            background-clip: text !important;
            transition: background-color 99999s ease-in-out 0s !important;
            -webkit-box-shadow: 0 0 0 1000px transparent inset !important;
            box-shadow: 0 0 0 1000px transparent inset !important;
            -webkit-text-fill-color: #1E293B !important;
          }
        `;
        document.head.appendChild(style);
      }

      // Chrome 125+ WAI-ARIA safeguard: Prevent 'Blocked aria-hidden on an element because its descendant retained focus'
      // When navigating or switching views, blur any focused element so hidden containers don't hold active focus.
      const handleWebPointerDown = (e: MouseEvent | TouchEvent) => {
        const target = e.target as HTMLElement | null;
        if (target && (target.closest('[role="button"]') || target.closest('button') || target.closest('a'))) {
          if (document.activeElement instanceof HTMLElement && document.activeElement !== target) {
            document.activeElement.blur();
          }
        }
      };
      const handleWebPopState = () => {
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      };
      window.addEventListener('pointerdown', handleWebPointerDown, { passive: true });
      window.addEventListener('popstate', handleWebPopState);
      return () => {
        window.removeEventListener('pointerdown', handleWebPointerDown);
        window.removeEventListener('popstate', handleWebPopState);
      };
    }
  }, []);

  if (!fontsLoaded && !fontError) return null;

  return (
    <CrashErrorBoundary>
      <SafeAreaProvider>
      <AppProvider>
        <GlobalAudioRouteWatcher />
        <DailyReminderRoute />
        <ScreenWellnessOverlay />
        <StatusBar style="dark" />
        {/* Responsive shell: full-bleed signature sky-to-sunshine gradient background */}
        <View style={shellStyles.page}>
          <View style={shellStyles.column}>
            <Stack
              screenOptions={{
                headerShown: false,
                freezeOnBlur: true,
                contentStyle: { backgroundColor: '#FFFDF5' },
                animation: reduceMotion ? 'none' : 'slide_from_right',
                animationDuration: 180,
              }}
            >
          <Stack.Screen name="index" />
          <Stack.Screen name="setup" />
          <Stack.Screen name="offline-warning" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="login" />
          <Stack.Screen name="register" />
          <Stack.Screen name="home" />
          <Stack.Screen name="language" />
          <Stack.Screen name="lessons/index" />
          <Stack.Screen
            name="lessons/[id]"
            options={({ route }) => ({
              animation: reduceMotion
                ? 'none'
                : (route?.params as Record<string, unknown> | undefined)?.dir === 'prev'
                  ? 'slide_from_left'
                  : 'slide_from_right',
            })}
          />
          <Stack.Screen name="games/index" />
          <Stack.Screen name="games/[type]" />
          <Stack.Screen name="rewards" />
          <Stack.Screen name="parent/index" />
          <Stack.Screen name="adventure" />
          <Stack.Screen name="drawing" />
          <Stack.Screen name="coloring" />
          <Stack.Screen name="stories" />
          <Stack.Screen name="shopgame" />
          <Stack.Screen name="garden" />
          <Stack.Screen name="missions" />
          <Stack.Screen name="avatar" />
          <Stack.Screen name="wordbuilder" />
          <Stack.Screen name="challenge" />
          <Stack.Screen name="worksheets" />
          <Stack.Screen name="certificate" />
          <Stack.Screen name="calendar_habits" />
          <Stack.Screen name="rhymes" />
          <Stack.Screen name="classes" />
          <Stack.Screen name="subjects" />
          <Stack.Screen name="menu" />
          <Stack.Screen name="progress" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="help" />
          <Stack.Screen name="about" />
          <Stack.Screen name="+not-found" />
        </Stack>
          </View>
          <SpeechFeedbackNotice />
        </View>
      </AppProvider>
    </SafeAreaProvider>
    </CrashErrorBoundary>
  );
}
