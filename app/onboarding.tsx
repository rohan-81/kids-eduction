import { accessibilityText } from '../src/localization/accessibility';
import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Animated,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { ScriptText as Text } from '../src/components/home/ScriptText';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { soundEffects } from '../src/services/soundEffects';
import { useApp } from '../src/context/AppContext';
import { useReduceMotion } from '../src/hooks/useReduceMotion';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { CloudFloat, CloudIcon, CloudText, HighlightHeadline, PeachButton } from '../src/components/cloud';
import { cloudColors, cloudFont, cloudShadow, cloudSpace } from '../src/theme/cloudTheme';

export default function OnboardingScreen() {
  const router = useRouter();
  const { language, setLanguage, t, hasCompletedOnboarding, isAuthenticated, isGuest } = useApp();
  const { height } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const heroHeight = Math.max(260, Math.min(440, Math.round(height * 0.46)));

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(reduceMotion ? 0 : 16)).current;

  // 3-step pagination state (defaults to step 0 matching reference)
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    if (hasCompletedOnboarding || isAuthenticated || isGuest) {
      router.replace('/home');
      return;
    }

    // Screen entrance: rise + fade
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 420,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        damping: 14,
        useNativeDriver: true,
      }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNext = () => {
    soundEffects.playBubblePop();
    // Navigate smoothly to Choose Your Class screen (Screen 3)
    router.push('/classes');
  };

  const handleParentLogin = () => {
    soundEffects.playBubblePop();
    router.push('/login');
  };

  const cycleLanguage = () => {
    soundEffects.playBubblePop();
    const next = language === 'gu' ? 'en' : language === 'en' ? 'hi' : 'gu';
    setLanguage(next);
  };

  const titleText =
    language === 'gu'
      ? 'તેજસ્વી અને\nહોશિયાર તમે!'
      : language === 'hi'
        ? 'उज्ज्वल और\nहोशियार आप!'
        : 'A Brighter\nSmarter You!';
  const [titleTop, titleHighlight] = titleText.split('\n');

  return (
    <SafeAreaView style={styles.safeContainer} edges={['top', 'bottom']}>
      <AppGlobalBackground id="onboardBg" />

      <Animated.View
        style={[
          styles.mainContent,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        {/* Top bar: brand + language pill */}
        <View style={styles.topUtilityRow}>
          <Image
            source={require('../assets/images/brand/clevo_wordmark.webp')}
            style={styles.brand}
            contentFit="contain"
            accessibilityLabel="Clevo Kids"
          />
          <TouchableOpacity
            onPress={cycleLanguage}
            style={styles.langPill}
            activeOpacity={0.7}
            accessibilityLabel={accessibilityText(language, "Switch Language")}
          >
            <Text style={styles.langPillText}>
              {language === 'gu' ? 'ગુજરાતી' : language === 'hi' ? 'हिन्दी' : 'EN'}
            </Text>
            <CloudIcon name="chevronRight" size={16} color={cloudColors.navy} />
          </TouchableOpacity>
        </View>

        {/* Framed 3D hero */}
        <View style={styles.heroWrap}>
          <CloudFloat>
            <View style={[styles.heroFrame, { height: heroHeight }]}>
              <Image
                source={require('../assets/images/onboard_boy_jump.webp')}
                style={styles.heroImage}
                contentFit="cover"
                contentPosition="top"
              />
            </View>
          </CloudFloat>
          <Image
            source={require('../assets/images/home/abc_gu.webp')}
            style={styles.decorBlocks}
            contentFit="contain"
            pointerEvents="none"
          />
          <Image
            source={require('../assets/images/subjects/star.webp')}
            style={styles.decorStar}
            contentFit="contain"
            pointerEvents="none"
          />
        </View>

        {/* Title & subtitle */}
        <View style={styles.headerSection}>
          <HighlightHeadline before={titleTop} highlight={titleHighlight ?? ''} style={styles.title} />
          <CloudText variant="body" align="center" style={styles.subtitle}>
            {language === 'gu'
              ? 'હોશિયાર આવતીકાલ માટે મજાનું શિક્ષણ'
              : language === 'hi'
                ? 'होशियार कल के लिए मज़ेदार पढ़ाई'
                : 'Fun learning for a smarter tomorrow'}
          </CloudText>
        </View>

        {/* Bottom: dots, primary CTA, parent sign in */}
        <View style={styles.bottomSection}>
          <View style={styles.paginationDotsRow}>
            <View style={[styles.dot, activeStep === 0 ? styles.dotActive : styles.dotInactive]} />
            <View style={[styles.dot, activeStep === 1 ? styles.dotActive : styles.dotInactive]} />
            <View style={[styles.dot, activeStep === 2 ? styles.dotActive : styles.dotInactive]} />
          </View>

          <PeachButton
            label={language === 'gu' ? 'આગળ' : language === 'hi' ? 'आगे' : 'Next'}
            onPress={handleNext}
            trailingIcon="arrowRight"
            fullWidth
            testID="onboarding-next-btn"
          />

          <TouchableOpacity
            style={styles.parentSignInBtn}
            onPress={handleParentLogin}
            activeOpacity={0.7}
          >
            <Text style={styles.parentSignInText}>
              {language === 'gu'
                ? 'વાલી એકાઉન્ટ છે? લૉગ ઇન કરો'
                : language === 'hi'
                ? 'अभिभावक खाता है? लॉगिन करें'
                : 'Have a Parent Account? Sign In'}
            </Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  mainContent: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: cloudSpace.screen,
    paddingTop: Platform.OS === 'ios' ? 8 : 12,
    paddingBottom: Platform.OS === 'ios' ? 20 : 16,
  },
  topUtilityRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    height: 34,
    aspectRatio: 720 / 159,
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    paddingLeft: 18,
    paddingRight: 12,
    borderRadius: 24,
    backgroundColor: cloudColors.glassStrong,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  langPillText: { ...cloudFont('bold'), fontSize: 15, color: cloudColors.navy },
  heroWrap: {
    width: '100%',
    marginTop: 14,
    paddingHorizontal: 12,
  },
  heroFrame: {
    width: '100%',
    borderRadius: 36,
    overflow: 'hidden',
    borderWidth: 5,
    borderColor: '#FFFFFF',
    backgroundColor: cloudColors.lav,
    ...cloudShadow.card,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  decorBlocks: {
    position: 'absolute',
    left: -6,
    bottom: -18,
    width: 84,
    height: 84,
  },
  decorStar: {
    position: 'absolute',
    right: -4,
    bottom: -14,
    width: 64,
    height: 64,
  },
  headerSection: {
    alignItems: 'center',
    width: '100%',
    marginTop: 26,
    gap: 10,
  },
  title: {
    justifyContent: 'center',
  },
  subtitle: {
    paddingHorizontal: 12,
  },
  bottomSection: {
    width: '100%',
    alignItems: 'center',
    marginTop: 16,
  },
  paginationDotsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 18, gap: 8 },
  dot: { height: 8, borderRadius: 4 },
  dotActive: { width: 26, backgroundColor: cloudColors.navy },
  dotInactive: { width: 8, backgroundColor: 'rgba(31,35,64,0.18)' },
  parentSignInBtn: { marginTop: 10, minHeight: 48, justifyContent: 'center', paddingHorizontal: 18 },
  parentSignInText: { ...cloudFont('bold'), fontSize: 15, color: cloudColors.indigoBottom },
});
