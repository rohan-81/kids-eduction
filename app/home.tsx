import React, { useState, useEffect, useRef, type ComponentRef } from 'react';
import { StyleSheet, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useApp } from '../src/context/AppContext';
import { BottomNav } from '../src/components/BottomNav';
import { MascotGuide } from '../src/components/MascotGuide';
import { soundEffects } from '../src/services/soundEffects';
import { AgeGroup } from '../src/types';
import { resolveChildName } from '../src/utils/childName';
import { formatChildName } from '../src/utils/nameTransliterator';
import { HomeHeader } from '../src/components/home/HomeHeader';
import { LanguageSpotlightTutorial, type SpotlightRect } from '../src/components/home/LanguageSpotlightTutorial';
import { HomeAdventureMapBanner } from '../src/components/home/HomeAdventureMapBanner';
import { HomeStickerSceneBanner } from '../src/components/home/HomeStickerSceneBanner';
import { DailyHomeCard } from '../src/components/home/DailyHomeCard';
import { audioService } from '../src/services/audioService';
import { FeaturedGamesSection } from '../src/components/home/FeaturedGamesSection';
import { HomeQuickFourButtons } from '../src/components/home/HomeQuickFourButtons';
import { HomeSubjectCardsGrid } from '../src/components/home/HomeSubjectCardsGrid';
import { GuestNameModal } from '../src/components/common/GuestNameModal';
import { HomeHeroDashboard, HomeResumeCard } from '../src/components/home/HomeHeroDashboard';
import { HomeLearnBoard } from '../src/components/home/HomeLearnBoard';
import { CloudEntrance, HighlightHeadline } from '../src/components/cloud';
import { cloudSpace } from '../src/theme/cloudTheme';
import { HomeSectionHeader } from '../src/components/home/HomeSectionHeader';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { useResponsiveLayout } from '../src/utils/responsive';

let hasConfirmedStandardInSession = false;

export default function HomeScreen() {
  const router = useRouter();
  const { width, isMobile, isCompact, contentMaxWidth } = useResponsiveLayout();

  const {
    language,
    setLanguage,
    ageGroup,
    setAgeGroup,
    progress,
    isAuthenticated,
    isGuest,
    isLoading,
    hasSeenLanguageTutorial,
    markLanguageTutorialSeen,
    continueAsGuest,
  } = useApp();

  const [guestNameDismissed, setGuestNameDismissed] = useState(false);
  const [showClassModal, setShowClassModal] = useState<boolean>(false);
  const [showLangTutorial, setShowLangTutorial] = useState<boolean>(false);
  const [langTutorialDismissed, setLangTutorialDismissed] = useState(false);
  const [langSpotRect, setLangSpotRect] = useState<SpotlightRect | null>(null);
  const langBtnRef = useRef<ComponentRef<typeof View> | null>(null);

  const showGuestNameModal =
    !isLoading &&
    isGuest &&
    !guestNameDismissed &&
    !progress.hasCompletedFirstTimeName &&
    (!progress.childName ||
      progress.childName.trim().toLowerCase() === 'aa' ||
      progress.childName.trim().toLowerCase() === 'bb' ||
      progress.childName === 'Little Star');

  const handleConfirmGuestName = async (name: string, age: AgeGroup, avatar: string) => {
    setGuestNameDismissed(true);
    await continueAsGuest(name, age, avatar, true);
  };

  useEffect(() => {
    if (!isLoading && !isAuthenticated && !isGuest) {
      router.replace('/login');
    }
    // Defer speech/audio engine prewarm so initial Home render & first tap stay instant.
    const timer = setTimeout(() => {
      audioService.prewarmEngine();
    }, 900);
    return () => clearTimeout(timer);
  }, [isLoading, isAuthenticated, isGuest, router]);

  const canShowLangTutorial = !isLoading && (isAuthenticated || isGuest) &&
    !hasSeenLanguageTutorial && !langTutorialDismissed && !showGuestNameModal && !showClassModal;

  useEffect(() => {
    if (!canShowLangTutorial) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      langBtnRef.current?.measureInWindow((x, y, btnWidth, btnHeight) => {
        if (!cancelled && btnWidth > 0 && btnHeight > 0) {
          setLangSpotRect({ x, y, width: btnWidth, height: btnHeight });
          setShowLangTutorial(true);
        }
      });
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [canShowLangTutorial, width]);

  const cycleLanguage = () => {
    soundEffects.playBubblePop();
    const nextLang = language === 'en' ? 'gu' : language === 'gu' ? 'hi' : 'en';
    setLanguage(nextLang);
  };

  const handleDismissLangTutorial = () => {
    soundEffects.playBubblePop();
    setLangTutorialDismissed(true);
    setShowLangTutorial(false);
    markLanguageTutorialSeen();
  };

  const handleSelectStandard = async (selectedAge: AgeGroup) => {
    soundEffects.playLevelUp();
    await setAgeGroup(selectedAge);
    hasConfirmedStandardInSession = true;
    setShowClassModal(false);
  };

  let rawName = resolveChildName(progress);
  if (!progress.hasCompletedFirstTimeName && ['aa', 'bb'].includes(rawName.trim().toLowerCase())) {
    rawName = 'Little Star';
  }
  const childName = formatChildName(rawName, language);

  const headline =
    language === 'gu'
      ? { before: 'આજે શું ', highlight: 'શીખીશું?' }
      : language === 'hi'
      ? { before: 'आज क्या ', highlight: 'सीखेंगे?' }
      : { before: 'What will we ', highlight: 'learn?' };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Cloud Glass lavender sky */}
      <AppGlobalBackground id="homeBgGrad" />

      <ScrollView
        contentContainerStyle={[
          styles.container,
          { maxWidth: contentMaxWidth },
          isMobile && styles.containerMobile,
          isCompact && styles.containerCompact,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Avatar, greeting, class, language and notifications */}
        <CloudEntrance index={0}>
          <HomeHeader
            language={language}
            ageGroup={ageGroup}
            streakDays={progress.streakDays || 0}
            childName={childName}
            isCompact={isCompact}
            onCycleLanguage={cycleLanguage}
            showClassModal={showClassModal}
            setShowClassModal={setShowClassModal}
            onSelectStandard={handleSelectStandard}
            langBtnRef={langBtnRef}
          />
        </CloudEntrance>

        {/* 2. Headline with one highlighted word */}
        <CloudEntrance index={1}>
          <HighlightHeadline before={headline.before} highlight={headline.highlight} />
        </CloudEntrance>

        {/* 3. Indigo level banner: stars, coins, streak + 3D trophy */}
        <CloudEntrance index={2}>
          <HomeHeroDashboard language={language} progress={progress} />
        </CloudEntrance>

        {/* 4. Subjects: 3D category bubbles (alphabets, numbers, stories, rhymes, colouring, games) */}
        <HomeLearnBoard language={language} entranceIndex={3} />

        {/* 5. Today's game */}
        <CloudEntrance index={4}>
          <HomeSectionHeader
            title={language === 'gu' ? 'આજની રમત' : language === 'hi' ? 'आज का खेल' : "Today's game"}
          />
          <DailyHomeCard />
        </CloudEntrance>

        {/* 6. One-tap resume */}
        <CloudEntrance index={5}>
          <HomeResumeCard language={language} progress={progress} />
        </CloudEntrance>

        {/* 7. More subjects: Math, Science, English, GK, Logic, Animals */}
        <HomeSubjectCardsGrid language={language} />

        {/* 8. Adventure map, sticker scene studio, games, quick buttons */}
        <HomeAdventureMapBanner language={language} />

        <HomeStickerSceneBanner language={language} ageGroup={ageGroup} />

        <FeaturedGamesSection language={language} />

        <HomeQuickFourButtons language={language} />

        {/* Interactive Mascot Guide */}
        <MascotGuide />
      </ScrollView>

      {/* Modern Floating Bottom Navigation Bar (Reference 1) */}
      <BottomNav activeTab="home" backdrop="sky" />

      {/* Guest Mode Child Setup Modal */}
      <GuestNameModal
        visible={showGuestNameModal}
        language={language}
        initialAgeGroup={ageGroup}
        onConfirm={handleConfirmGuestName}
        onCancel={() => setGuestNameDismissed(true)}
      />

      <LanguageSpotlightTutorial
        visible={canShowLangTutorial && showLangTutorial}
        targetRect={langSpotRect}
        language={language}
        onCycleLanguage={cycleLanguage}
        onSelectLanguage={(lang) => {
          soundEffects.playBubblePop();
          setLanguage(lang);
        }}
        onDismiss={handleDismissLangTutorial}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    paddingHorizontal: cloudSpace.screen,
    paddingTop: 10,
    paddingBottom: 150,
    maxWidth: 1080,
    width: '100%',
    alignSelf: 'center',
    gap: 18,
  },
  containerMobile: {
    paddingHorizontal: cloudSpace.screen,
    paddingTop: 8,
    paddingBottom: 150,
  },
  containerCompact: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 140,
  },
});
