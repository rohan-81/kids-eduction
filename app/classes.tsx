import { accessibilityText } from '../src/localization/accessibility';
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient as SvgGradient, Stop, Rect, Path } from 'react-native-svg';
import { Image } from 'expo-image';
import { HighlightHeadline } from '../src/components/cloud/Badges';
import { PeachButton } from '../src/components/cloud/CloudButtons';
import { CloudEntrance, GradientFill } from '../src/components/cloud/primitives';
import { Text as CloudBaseText, StyleSheet as CloudSheet, type TextProps as CloudTextBaseProps } from 'react-native';
import { scriptOf as cloudScriptOf } from '../src/components/cloud/CloudText';
import { cloudFont, cloudColors, cloudShadow, cloudTints, type CloudTint, type CloudWeight } from '../src/theme/cloudTheme';

// Cloud Glass type: maps each style's fontWeight onto the bundled Montserrat / Anek Gujarati face
// (Hindi keeps the system face), so text never gets a fake-bold weight on top of a Cloud font.
const CLOUD_WEIGHT: Record<string, CloudWeight> = {
  '100': 'medium', '200': 'medium', '300': 'medium', '400': 'medium', normal: 'medium', '500': 'medium',
  '600': 'semibold', '700': 'bold', bold: 'bold', '800': 'extrabold', '900': 'extrabold',
};
const CText: React.FC<CloudTextBaseProps> = ({ style, children, ...rest }) => {
  const flat = CloudSheet.flatten(style) || {};
  const lang = cloudScriptOf(children);
  const face = cloudFont(CLOUD_WEIGHT[String(flat.fontWeight ?? '600')] ?? 'semibold', lang);
  return (
    <CloudBaseText {...rest} style={[style, face, lang !== 'hi' && cloudNoWeight]}>
      {children}
    </CloudBaseText>
  );
};
const cloudNoWeight = { fontWeight: 'normal' as const };

/** Clay colour per class card (visual only). */
/** Cloud Glass tint per class card (pre-school peach, class 1-2 lav, class 3-5 mint like mockup 14). */
const CLASS_CARD_TINT: Record<string, CloudTint> = { peach: 'mint', sky: 'lav', gold: 'peach' };
import { soundEffects } from '../src/services/soundEffects';
import { useApp } from '../src/context/AppContext';
import { AgeGroup } from '../src/types';
import { storageService } from '../src/services/storageService';
import { backendService } from '../src/services/backendService';
import type { TokenTone } from '../src/components/SubjectBadgeIcons';
import { GlobeIcon } from '../src/components/fun';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';

export type ClassCardId = 'pre-school' | 'class-1-2' | 'class-3-5';

export interface ClassOption {
  id: ClassCardId;
  labelEn: string;
  labelGu: string;
  labelHi: string;
  subEn: string;
  subGu: string;
  subHi: string;
  titleEn: string;
  titleGu: string;
  titleHi: string;
  ageGroup: AgeGroup;
  /** 3D clay token art (no emoji). */
  art: number;
  tone: TokenTone;
  themeBg: string;
}

export const CLASS_OPTIONS: ClassOption[] = [
  {
    id: 'pre-school',
    labelEn: 'Pre-School (2–4 yrs)',
    labelGu: 'પ્રી-સ્કૂલ (૨-૪ વર્ષ)',
    labelHi: 'प्री-स्कूल (२-४ वर्ष)',
    subEn: 'Letter recognition, shapes & colors',
    subGu: 'મૂળાક્ષર ઓળખ, રંગો અને આકારો',
    subHi: 'वर्णमाला पहचान, रंग और आकार',
    titleEn: 'Pre-School (2–4 yrs)',
    titleGu: 'પ્રી-સ્કૂલ (૨-૪ વર્ષ)',
    titleHi: 'प्री-स्कूल (२-४ वर्ष)',
    ageGroup: '2-4',
    art: require('../assets/images/magic/3d_elephant.webp'),
    tone: 'peach',
    themeBg: '#FEF2F2',
  },
  {
    id: 'class-1-2',
    labelEn: 'Class 1–2 (4–6 yrs)',
    labelGu: 'વર્ગ ૧-૨ (૪-૬ વર્ષ)',
    labelHi: 'कक्षा १-२ (४-६ वर्ष)',
    subEn: 'Phonics, stroke tracing & counting',
    subGu: 'બારાખડી, ટ્રેસિંગ અને સાદી ગણતરી',
    subHi: 'बारहखड़ी, ट्रेसिंग और सरल गिनती',
    titleEn: 'Class 1–2 (4–6 yrs)',
    titleGu: 'વર્ગ ૧-૨ (૪-૬ વર્ષ)',
    titleHi: 'कक्षा १-२ (४-६ वर्ष)',
    ageGroup: '4-6',
    art: require('../assets/images/home/abc_gu.webp'),
    tone: 'sky',
    themeBg: '#EFF6FF',
  },
  {
    id: 'class-3-5',
    labelEn: 'Class 3–5 (6–8 yrs)',
    labelGu: 'વર્ગ ૩-૫ (૬-૮ વર્ષ)',
    labelHi: 'कक्षा ३-५ (६-८ वर्ष)',
    subEn: 'Word spelling, tables & math quiz',
    subGu: 'શબ્દ નિર્માણ, ઘડિયા અને ગણિત ક્વિઝ',
    subHi: 'शब्द निर्माण, पहाड़े और गणित क्विज़',
    titleEn: 'Class 3–5 (6–8 yrs)',
    titleGu: 'વર્ગ ૩-૫ (૬-૮ વર્ષ)',
    titleHi: 'कक्षा ३-५ (६-८ वर्ष)',
    ageGroup: '6-8',
    art: require('../assets/images/subjects/brain.webp'),
    tone: 'gold',
    themeBg: '#FFFBEB',
  },
];

export default function ChooseClassScreen() {
  const router = useRouter();
  const {
    ageGroup,
    setAgeGroup,
    finishOnboarding,
    language,
    setLanguage,
    speak,
    isAuthenticated,
    isGuest,
    activeProfileId,
  } = useApp();

  // Initially select based on active child's ageGroup or default to pre-school
  const [selectedClassId, setSelectedClassId] = useState<ClassCardId>(() => {
    if (ageGroup === '4-6') return 'class-1-2';
    if (ageGroup === '6-8') return 'class-3-5';
    return 'pre-school';
  });

  // Load active class: prioritize current active child ageGroup, fallback to pre-school
  useEffect(() => {
    if (ageGroup === '2-4') setSelectedClassId('pre-school');
    else if (ageGroup === '4-6') setSelectedClassId('class-1-2');
    else if (ageGroup === '6-8') setSelectedClassId('class-3-5');
    else setSelectedClassId('pre-school');
  }, [ageGroup]);

  // Entrance animation
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 8,
        tension: 50,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  const cycleLanguage = () => {
    soundEffects.playBubblePop();
    const next = language === 'gu' ? 'en' : language === 'en' ? 'hi' : 'gu';
    setLanguage(next);
  };

  const handleSelectClass = (opt: ClassOption) => {
    soundEffects.playBubblePop();
    setSelectedClassId(opt.id);
  };

  const handleBack = () => {
    soundEffects.playBubblePop();
    try {
      if (router.canGoBack()) {
        router.back();
        return;
      }
    } catch {}
    router.replace('/onboarding');
  };

  const handleContinue = async () => {
    soundEffects.playLevelUp();

    const selectedOption = CLASS_OPTIONS.find((c) => c.id === selectedClassId) || CLASS_OPTIONS[0];

    // Save preferences with selectedClass and persist ageGroup cleanly (finishOnboarding handles profile sync once)
    await storageService.savePreferences({
      selectedClass: selectedOption.id,
      ageGroup: selectedOption.ageGroup,
      hasCompletedOnboarding: true,
    });
    await finishOnboarding(language, selectedOption.ageGroup);

    // Speak confirmation
    const title =
      language === 'gu'
        ? selectedOption.titleGu
        : language === 'hi'
        ? selectedOption.titleHi
        : selectedOption.titleEn;
    speak(title, language);

    // Continue should navigate to home if authenticated, or login screen
    if (isAuthenticated || isGuest) {
      router.replace('/home');
    } else {
      router.replace('/login');
    }
  };

  // Localized Strings
  const tHeading =
    language === 'gu'
      ? 'તમારો વર્ગ પસંદ કરો'
      : language === 'hi'
      ? 'अपनी कक्षा चुनें'
      : 'Choose Your Class';

  // The class word sits in the peach block, wherever it falls in the sentence.
  const headHl = language === 'gu' ? 'વર્ગ' : language === 'hi' ? 'कक्षा' : 'Class';
  const [headA = '', headB = ''] = tHeading.split(headHl);

  const tSubtitle =
    language === 'gu'
      ? 'તમારા બાળકની યોગ્ય શીખવાની સફર પસંદ કરો'
      : language === 'hi'
      ? 'अपने बच्चे की सीखने की यात्रा को अनुकूलित करें'
      : "We'll personalise your learning journey";

  const tSectionLabel =
    language === 'gu'
      ? 'બાળકનો વર્ગ / ઉંમર જૂથ'
      : language === 'hi'
      ? 'बच्चे की कक्षा / आयु समूह'
      : "Child's Class / Age Group";

  const tContinueBtn =
    language === 'gu'
      ? 'આગળ વધો'
      : language === 'hi'
      ? 'आगे बढ़ें'
      : 'Continue';

  const tLangLabel =
    language === 'gu'
      ? 'ગુજરાતી'
      : language === 'hi'
      ? 'हिन्दी'
      : 'English';

  return (
    <SafeAreaView style={styles.safeContainer} edges={['top', 'bottom']}>
      {/* Signature Sky-to-Sunshine Gradient Background */}
      <AppGlobalBackground id="classesBgGrad" />

      <Animated.View
        style={[
          styles.mainContent,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        {/* Top Header Row with Back Button & Language Selector */}
        <View style={styles.topBarRow}>
          <TouchableOpacity
            onPress={handleBack}
            style={styles.backButton}
            activeOpacity={0.75}
            accessibilityLabel={accessibilityText(language, "Back")}
            accessibilityRole="button"
          >
            <View pointerEvents="none">
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M19 12H5M12 19L5 12L12 5"
                  stroke={cloudColors.navy}
                  strokeWidth={2.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.langPill}
            onPress={cycleLanguage}
            activeOpacity={0.8}
            accessibilityLabel={accessibilityText(language, "Change Language")}
            accessibilityRole="button"
          >
            <GlobeIcon size={18} color={cloudColors.indigo} />
            <CText style={styles.langPillText}>{tLangLabel}</CText>
          </TouchableOpacity>
        </View>

        {/* Center Title and Subtitle */}
        <View style={styles.headerSection}>
          <HighlightHeadline before={headA} highlight={headHl} after={headB} style={styles.headerHeading} textStyle={styles.headingText} />
          <CText style={styles.headerSubtitle}>{tSubtitle}</CText>
        </View>

        {/* Section Label: Immediate above cards without giant empty gap */}
        <View style={styles.sectionHeaderRow}>
          <CText style={styles.sectionLabel}>{tSectionLabel}</CText>
        </View>

        {/* 3 Selection Cards */}
        <View style={styles.cardsContainer}>
          {CLASS_OPTIONS.map((opt) => {
            const isSelected = selectedClassId === opt.id;
            const label =
              language === 'gu'
                ? opt.labelGu
                : language === 'hi'
                ? opt.labelHi
                : opt.labelEn;

            const subLabel =
              language === 'gu'
                ? opt.subGu
                : language === 'hi'
                ? opt.subHi
                : opt.subEn;

            const cardTint = CLASS_CARD_TINT[opt.tone] ?? 'lav';
            return (
              <CloudEntrance key={opt.id} index={CLASS_OPTIONS.indexOf(opt)}>
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={() => handleSelectClass(opt)}
                style={[styles.cardFace, isSelected && styles.cardFaceSelected]}
                accessibilityRole="button"
                accessibilityLabel={label}
              >
                <GradientFill colors={cloudTints[cardTint]} angle={160} radius={28} />
                {/* Left: 3D art */}
                <Image source={opt.art} contentFit="contain" style={styles.cardArt} />
                {/* Class & Age Group Title + Subtitle */}
                <View style={styles.cardTextWrapper}>
                  <CText style={styles.cardTitle}>
                    {label}
                  </CText>
                  <CText style={styles.cardSubText}>{subLabel}</CText>
                </View>
                {/* Right Selection Radio / Checkmark */}
                <View
                  style={[
                    styles.checkCircle,
                    isSelected ? styles.checkCircleSelected : styles.checkCircleUnselected,
                  ]}
                >
                  {isSelected ? (
                    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M20 6L9 17L4 12"
                        stroke="#FFFFFF"
                        strokeWidth={3.4}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                  ) : null}
                </View>
              </TouchableOpacity>
              </CloudEntrance>
            );
          })}
        </View>

        {/* Spacer to push continue button nicely to bottom */}
        <View style={styles.flexSpacer} />

        {/* Bottom Full-width Rounded Purple Gradient Continue Button */}
        <View style={styles.bottomContainer}>
          <PeachButton
            label={tContinueBtn}
            onPress={handleContinue}
            testID="choose-class-continue-btn"
            trailingIcon="arrowRight"
            fullWidth
          />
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
    paddingHorizontal: 22,
    paddingTop: Platform.OS === 'ios' ? 8 : 14,
    paddingBottom: Platform.OS === 'ios' ? 24 : 20,
  },
  topBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 16,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: cloudColors.glassStrong,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: cloudColors.glassStrong,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.chip,
  },
  langPillText: {
    fontSize: 15,
    fontWeight: '700',
    color: cloudColors.navy,
  },
  headerSection: {
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  headerHeading: {
    marginBottom: 6,
  },
  headingText: { fontSize: 27, lineHeight: 38 },
  headerSubtitle: {
    fontSize: 15,
    fontWeight: '500',
    color: cloudColors.grey,
    lineHeight: 22,
  },
  sectionHeaderRow: {
    marginBottom: 10,
    marginTop: 4,
    paddingHorizontal: 2,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: cloudColors.hint,
  },
  cardsContainer: {
    gap: 14,
  },
  cardFace: {
    minHeight: 124,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    ...cloudShadow.card,
  },
  cardFaceSelected: {
    borderColor: cloudColors.indigo,
  },
  cardArt: {
    width: 96,
    height: 96,
    marginLeft: -4,
    marginRight: 12,
  },
  cardTextWrapper: {
    flex: 1,
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    color: cloudColors.navy,
    marginBottom: 2,
  },
  cardSubText: {
    fontSize: 15,
    lineHeight: 21,
    color: cloudColors.grey,
    fontWeight: '500',
  },
  checkCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  checkCircleSelected: {
    backgroundColor: cloudColors.indigo,
  },
  checkCircleUnselected: {
    borderWidth: 2,
    borderColor: 'rgba(107,111,142,0.3)',
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  flexSpacer: {
    flex: 1,
    minHeight: 20,
  },
  bottomContainer: {
    width: '100%',
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 8 : 4,
  },
});
