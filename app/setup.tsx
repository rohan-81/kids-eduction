import { accessibilityText } from '../src/localization/accessibility';
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Platform,
} from 'react-native';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { useApp } from '../src/context/AppContext';
import { contentPackService, FALLBACK_PACK_BYTES, type DownloadPackProgress } from '../src/services/contentPackService';
import { checkInternetAvailable } from '../src/utils/networkCheck';
import { ClayButton } from '../src/components/clay/ClayButton';
import { GlobeIcon, WarningIcon } from '../src/components/fun';
import { kidPalette, kidTones } from '../src/theme/kidTheme';
import { soundEffects } from '../src/services/soundEffects';
import { ClayPanel, clayCream } from '../src/components/home/ClayKit';

/** 12_400_000 -> "12.4" */
const formatMegabytes = (bytes: number) => (Math.max(0, bytes) / 1_000_000).toFixed(1);
const initialProgress: DownloadPackProgress = {
  percent: 0,
  stage: 'downloading',
  bytesWritten: 0,
  bytesTotal: FALLBACK_PACK_BYTES,
};

export default function SetupScreen() {
  const router = useRouter();
  const { language, setLanguage, isAuthenticated, isGuest } = useApp();

  const [status, setStatus] = useState<'offline' | 'downloading' | 'error' | 'skip-error'>('downloading');
  const [progress, setProgress] = useState<DownloadPackProgress>(initialProgress);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const progressAnim = useRef(new Animated.Value(0)).current;
  const isMountedRef = useRef(true);
  const skipInFlight = useRef(false);
  const setupAttempt = useRef(0);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestAuthRef = useRef({ isAuthenticated, isGuest });
  latestAuthRef.current = { isAuthenticated, isGuest };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: progress.percent,
      duration: 100,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [progress.percent, progressAnim]);

  const startSetup = async () => {
    if (skipInFlight.current) return;
    if (status === 'downloading' && setupAttempt.current > 0) return;
    const attempt = ++setupAttempt.current;
    const isCurrent = () => isMountedRef.current && attempt === setupAttempt.current;
    setStatus('downloading');
    setErrorMsg('');
    setProgress(initialProgress);
    let downloadFinished = false;
    const result = await contentPackService.downloadAndInstallPack((p) => {
      if (p.stage !== 'downloading') downloadFinished = true;
      if (isCurrent()) setProgress(p);
    });

    if (!isCurrent()) return;
    if (result.success) {
      soundEffects.playTadaaa();
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = setTimeout(() => {
        if (!isCurrent()) return;
        const { isAuthenticated: authed, isGuest: guest } = latestAuthRef.current;
        router.replace(authed || guest ? '/home' : '/login');
      }, 350);
    } else if (!result.cancelled) {
      const online = downloadFinished || await checkInternetAvailable(1200);
      if (!isCurrent()) return;
      setStatus(online ? 'error' : 'offline');
      setErrorMsg(result.error || 'Server waking up or network interrupted.');
    }
  };

  useEffect(() => {
    void startSetup();
    return () => {
      contentPackService.cancelInstall();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cycleLanguage = () => {
    soundEffects.playBubblePop();
    const next = language === 'gu' ? 'en' : language === 'en' ? 'hi' : 'gu';
    setLanguage(next);
  };

  const handleSkipSetup = async () => {
    if (skipInFlight.current) return;
    skipInFlight.current = true;
    setupAttempt.current += 1;
    soundEffects.playBubblePop();
    if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    contentPackService.cancelInstall();
    try {
      await contentPackService.markSetupSkipped();
    } catch {
      if (isMountedRef.current) setStatus('skip-error');
      return;
    } finally {
      skipInFlight.current = false;
    }
    if (!isMountedRef.current) return;
    const { isAuthenticated: authed, isGuest: guest } = latestAuthRef.current;
    router.replace(authed || guest ? '/home' : '/login');
  };

  const getStageLabel = () => {
    if (progress.stage === 'extracting') {
      return language === 'gu'
        ? 'ફોન સ્ટોરેજમાં 3D ચિત્રો અને અવાજ સેવ થઈ રહ્યા છે...'
        : language === 'hi'
        ? 'फ़ोन स्टोरेज में 3D चित्र और आवाज़ें सेव हो रही हैं...'
        : 'Saving 3D pictures & sounds to your device...';
    }
    if (progress.stage === 'syncing') {
      return language === 'gu'
        ? 'પાઠ, વાર્તાઓ અને ક્વિઝ તૈયાર થઈ રહ્યા છે...'
        : language === 'hi'
        ? 'पाठ, कहानियाँ और क्विज़ तैयार हो रहे हैं...'
        : 'Syncing lessons, stories & games...';
    }
    if (progress.stage === 'done') {
      return language === 'gu'
        ? 'બધું તૈયાર છે! 🎉'
        : language === 'hi'
        ? 'सब तैयार है! 🎉'
        : 'All ready! 🎉';
    }
    if (progress.retryAttempt && progress.retryAttempt > 0) {
      return language === 'gu'
        ? `સર્વર ચાલુ થઈ રહ્યું છે... ફરી પ્રયાસ (${progress.retryAttempt}/${progress.maxRetries || 2})`
        : language === 'hi'
        ? `सर्वर शुरू हो रहा है... पुनः प्रयास (${progress.retryAttempt}/${progress.maxRetries || 2})`
        : `Server waking up... retrying (${progress.retryAttempt}/${progress.maxRetries || 2})`;
    }
    return language === 'gu'
      ? 'લર્નિંગ પેક ડાઉનલોડ થઈ રહ્યું છે (~30 MB, એક જ વાર)...'
      : language === 'hi'
      ? 'लर्निंग पैक डाउनलोड हो रहा है (~30 MB, केवल एक बार)...'
      : 'Downloading learning pack (~30 MB, one-time setup)...';
  };

  const barScaleX = progressAnim.interpolate({
    inputRange: [0, 100],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  return (
    <SafeAreaView style={styles.safeContainer} edges={['top', 'bottom']}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="setupBgGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor={kidPalette.tintSky} stopOpacity="1" />
              <Stop offset="50%" stopColor="#FFFDF7" stopOpacity="1" />
              <Stop offset="100%" stopColor={kidPalette.tintMint} stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#setupBgGrad)" />
        </Svg>
      </View>

      <View style={styles.topBar}>
        <View />
        <TouchableOpacity
          style={styles.langPill}
          onPress={cycleLanguage}
          activeOpacity={0.8}
          hitSlop={{ top: 11, bottom: 11, left: 6, right: 6 }}
        >
          <GlobeIcon size={16} color={kidTones.sky.edge} />
          <Text style={styles.langPillText}>
            {language === 'gu' ? 'ગુજરાતી' : language === 'hi' ? 'हिन्दी' : 'English'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.centerWrap}>
        <ClayPanel tone={clayCream} radius={30} lip={8} style={styles.cardOuter} faceStyle={styles.card}>
          <Image source={require('../assets/icon.webp')} style={styles.logo} contentFit="contain" />

          <Text style={styles.title}>
            {language === 'gu'
              ? 'Clevo Kids સેટઅપ'
              : language === 'hi'
              ? 'Clevo Kids सेटअप'
              : 'Clevo Kids Setup'}
          </Text>

          {status === 'downloading' && (
            <View style={styles.stateBox}>
              <Text style={styles.desc}>{getStageLabel()}</Text>
              <View style={styles.progressTrack}>
                <Animated.View style={[styles.progressFill, { transform: [{ scaleX: barScaleX }] }]} />
              </View>
              <Text style={styles.percentText}>{progress.percent}%</Text>
              <Text style={styles.bytesText} testID="setup-download-mb">
                {formatMegabytes(progress.bytesWritten ?? 0)} / {formatMegabytes(progress.bytesTotal ?? FALLBACK_PACK_BYTES)} MB
              </Text>
              <Text style={styles.hintText}>
                {language === 'gu'
                  ? 'આ એક જ વાર ડાઉનલોડ થશે — પછી ઇન્ટરનેટ વગર પણ બધું ચાલશે!'
                  : language === 'hi'
                  ? 'यह केवल एक बार डाउनलोड होगा — फिर बिना इंटरनेट के भी सब चलेगा!'
                  : 'One-time download — after this, all new 3D art & sounds work offline!'}
              </Text>
              <TouchableOpacity
                style={styles.skipBtn}
                onPress={handleSkipSetup}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={accessibilityText(language, "Download later and continue offline")}
              >
                <Text style={styles.skipBtnText}>
                  {language === 'gu'
                    ? 'પછી ડાઉનલોડ કરો (ઓફલાઇન ચાલુ રાખો)'
                    : language === 'hi'
                    ? 'बाद में डाउनलोड करें (ऑफ़लाइन जारी रखें)'
                    : 'Download Later (Continue Offline)'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {status === 'skip-error' && (
            <View style={styles.stateBox}>
              <Text style={styles.desc} accessibilityRole="alert">
                {language === 'gu'
                  ? 'સ્કિપની પસંદગી સાચવી શકાઈ નથી. ફરી પ્રયાસ કરો.'
                  : language === 'hi'
                    ? 'स्किप करने की पसंद सहेजी नहीं जा सकी। फिर से कोशिश करें।'
                    : 'Could not save your choice to skip setup. Please try again.'}
              </Text>
              <ClayButton
                tone="sky"
                size="md"
                style={styles.retryBtn}
                onPress={handleSkipSetup}
                title={language === 'gu' ? 'ફરી પ્રયાસ કરો' : language === 'hi' ? 'फिर से कोशिश करें' : 'Try Again'}
              />
            </View>
          )}

          {(status === 'offline' || status === 'error') && (
            <View style={styles.stateBox}>
              <View style={styles.warnBadge}>
                <WarningIcon size={24} color="#D97706" />
              </View>
              <Text style={styles.warnTitle}>
                {status === 'offline'
                  ? language === 'gu'
                    ? 'પહેલી વાર ઇન્ટરનેટ ચાલુ કરો'
                    : language === 'hi'
                    ? 'पहली बार इंटरनेट चालू करें'
                    : 'Internet Required for First Setup'
                  : language === 'gu'
                  ? 'ડાઉનલોડમાં થોડી અડચણ આવી'
                  : language === 'hi'
                  ? 'डाउनलोड में समस्या आई'
                  : 'Could Not Complete Download'}
              </Text>
              <Text style={styles.desc}>
                {status === 'offline'
                  ? language === 'gu'
                    ? 'બધા નવા 3D ચિત્રો, પ્રાણીઓના અવાજ, વાર્તાઓ અને કવિતાઓ ફોનમાં સેવ કરવા માટે ઇન્ટરનેટ ચાલુ કરીને નીચેનું બટન દબાવો. પછી ઇન્ટરનેટ વગર પણ ચાલશે!'
                    : language === 'hi'
                    ? 'सभी नए 3D चित्र, जानवरों की आवाज़ें, कहानियाँ और कविताएँ फ़ोन में सेव करने के लिए इंटरनेट चालू करें। इसके बाद बिना इंटरनेट के भी चलेगा!'
                    : 'Turn on Internet once so all new 3D images, animal sounds, stories & rhymes can be saved to your phone. After this, it works offline!'
                  : errorMsg}
              </Text>

              <ClayButton
                tone="sky"
                size="md"
                style={styles.retryBtn}
                onPress={startSetup}
                title={
                  language === 'gu'
                    ? 'ઇન્ટરનેટ ચેક કરી ડાઉનલોડ કરો'
                    : language === 'hi'
                    ? 'इंटरनेट जाँचें और डाउनलोड करें'
                    : 'Check Internet & Download'
                }
              />
              <TouchableOpacity
                style={styles.skipBtn}
                onPress={handleSkipSetup}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={accessibilityText(language, "Skip setup and continue offline")}
              >
                <Text style={styles.skipBtnText}>
                  {language === 'gu'
                    ? 'હમણાં સ્કિપ કરો (ઓફલાઇન ચાલુ રાખો)'
                    : language === 'hi'
                    ? 'अभी स्किप करें (ऑफ़लाइन जारी रखें)'
                    : 'Skip for Now (Continue Offline)'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ClayPanel>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: kidPalette.tintSky,
    paddingHorizontal: 20,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  langPillText: { fontSize: 15, fontWeight: '900', color: '#2B2757' },
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: { padding: 24, alignItems: 'center' },
  logo: { width: 112, height: 112, borderRadius: 30, marginBottom: 14 },
  title: { fontSize: 28, fontWeight: '900', color: '#2B2757', marginBottom: 12, textAlign: 'center' },
  stateBox: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
  },
  warnBadge: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#FFD24A', alignItems: 'center', justifyContent: 'center', borderTopWidth: 2, borderTopColor: '#FFE68C', borderBottomWidth: 6, borderBottomColor: '#D99A00' },
  warnTitle: { fontSize: 21, fontWeight: '900', color: '#7A4A00', textAlign: 'center' },
  desc: {
    fontSize: 15,
    lineHeight: 22,
    color: '#5F5A8E',
    textAlign: 'center',
    fontWeight: '700',
  },
  progressTrack: { width: '100%', height: 22, backgroundColor: '#EEE6FA', borderRadius: 11, overflow: 'hidden', marginTop: 4, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 4, borderBottomColor: '#DCCFEF' },
  progressFill: { width: '100%', height: '100%', backgroundColor: '#7FD86C', borderRadius: 10, transformOrigin: 'left' },
  percentText: { fontSize: 24, fontWeight: '900', color: '#46A835' },
  bytesText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0369A1',
  },
  hintText: {
    fontSize: 15,
    color: '#5F5A8E',
    textAlign: 'center',
    lineHeight: 21,
  },
  retryBtn: {
    width: '100%',
    marginTop: 6,
  },
  skipBtn: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 18, marginTop: 4, borderRadius: 999, backgroundColor: '#FFFFFF', borderBottomWidth: 4, borderBottomColor: '#DCCFEF' },
  skipBtnText: { fontSize: 15, fontWeight: '900', color: '#2F7FC8', textAlign: 'center' },
  cardOuter: { width: '100%', maxWidth: 420 },
});

