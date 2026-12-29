import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { Header } from '../src/components/Header';
import { CloudIcon, CloudPressable, CloudText } from '../src/components/cloud';
import { cloudColors, cloudShadow, cloudSpace, cloudTints } from '../src/theme/cloudTheme';
import * as Art from '../src/components/art3d/Art3D';

type ArtIcon = React.FC<{ size?: number }>;
import { soundEffects } from '../src/services/soundEffects';
import { audioService } from '../src/services/audioService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { getTodayDateKey, storageService } from '../src/services/storageService';
import { getScopedStorageKey } from '../src/utils/dailyLocks';
import { formatNumberDigits } from '../src/utils/languageData';

type ActiveTab = 'seasons' | 'days' | 'habits';

interface SeasonItem {
  id: string;
  nameGu: string;
  nameHi: string;
  nameEn: string;
  icon: ArtIcon;
  monthsGu: string;
  monthsHi: string;
  monthsEn: string;
  featuresGu: string;
  featuresHi: string;
  featuresEn: string;
  dressIcon: ArtIcon;
  dressNameGu: string;
  dressNameHi: string;
  dressNameEn: string;
  bgColor: string;
  borderColor: string;
}

const SEASONS: SeasonItem[] = [
  {
    id: 'winter',
    nameGu: 'શિયાળો',
    nameHi: 'सर्दियां',
    nameEn: 'Winter Season',
    icon: Art.SnowmanArt,
    monthsGu: 'કાર્તક થી મહા (નવેમ્બર-ફેબ્રુઆરી)',
    monthsHi: 'कार्तिक से माघ (नवंबर-फरवरी)',
    monthsEn: 'November to February',
    featuresGu: 'ઠંડી વાય, ગુલાબી સવાર, ગરમ ચા-દૂધ',
    featuresHi: 'ठंडी हवा, गुलाबी सुबह, गर्म दूध और चाय',
    featuresEn: 'Crisp cool air, cozy mornings & warm hot drinks',
    dressIcon: Art.SweaterArt,
    dressNameGu: 'સ્વેટર & મફલર',
    dressNameHi: 'स्वेटर & मफलर',
    dressNameEn: 'Sweater & Muffler',
    bgColor: '#E8F7FF',
    borderColor: '#93C5FD',
  },
  {
    id: 'summer',
    nameGu: 'ઉનાળો',
    nameHi: 'गर्मी',
    nameEn: 'Summer Season',
    icon: Art.SunArt,
    monthsGu: 'ફાગણ થી જેઠ (માર્ચ-જૂન)',
    monthsHi: 'फाल्गुन से ज्येष्ठ (मार्च-जून)',
    monthsEn: 'March to June',
    featuresGu: 'ગરમી પડે, મીઠી કેરીઓ ખવાય, ઠંડુ પાણી',
    featuresHi: 'धूप और गर्मी, मीठे आम, ठंडा पानी',
    featuresEn: 'Bright sunny days, sweet mangoes & chilled lemonade',
    dressIcon: Art.CapArt,
    dressNameGu: 'ટોપી & ગોગલ્સ',
    dressNameHi: 'टोपी & चश्मा',
    dressNameEn: 'Cap & Sunglasses',
    bgColor: '#FEF3C7',
    borderColor: '#FCD34D',
  },
  {
    id: 'monsoon',
    nameGu: 'ચોમાસું',
    nameHi: 'बारिश',
    nameEn: 'Monsoon Season',
    icon: Art.RainArt,
    monthsGu: 'અષાઢ થી આસો (જુલાઈ-ઓક્ટોબર)',
    monthsHi: 'आषाढ़ से आश्विन (जुलाई-अक्टूबर)',
    monthsEn: 'July to October',
    featuresGu: 'વરસાદ વરસે, મોર નાચે, હરિયાળી છવાય',
    featuresHi: 'रिमझिम बारिश, नाचता मोर, चारों तरफ हरियाली',
    featuresEn: 'Gentle raindrops, dancing peacocks & green gardens',
    dressIcon: Art.UmbrellaArt,
    dressNameGu: 'છત્રી & રેઈનકોટ',
    dressNameHi: 'छाता & रेनकोट',
    dressNameEn: 'Umbrella & Raincoat',
    bgColor: '#ECFDF5',
    borderColor: '#6EE7B7',
  },
];

const DAYS_OF_WEEK = [
  { gu: 'સોમવાર', hi: 'सोमवार', en: 'Monday', icon: Art.MoonArt, color: '#E8F7FF' },
  { gu: 'મંગળવાર', hi: 'मंगलवार', en: 'Tuesday', icon: Art.HeartArt, color: '#FEF2F2' },
  { gu: 'બુધવાર', hi: 'बुधवार', en: 'Wednesday', icon: Art.SproutArt, color: '#ECFDF5' },
  { gu: 'ગુરુવાર', hi: 'गुरुवार', en: 'Thursday', icon: Art.StarArt, color: '#FEF9C3' },
  { gu: 'શુક્રવાર', hi: 'शुक्रवार', en: 'Friday', icon: Art.FlowerArt, color: '#F6F1FF' },
  { gu: 'શનિવાર', hi: 'शनिवार', en: 'Saturday', icon: Art.DropArt, color: '#D6F0FF' },
  { gu: 'રવિવાર', hi: 'रविवार', en: 'Sunday', icon: Art.SunArt, color: '#FFEDD5' },
];

const GUJARATI_MONTHS = [
  { num: '૧', gu: 'કાર્તક', en: 'Kartak' },
  { num: '૨', gu: 'માગશર', en: 'Magshar' },
  { num: '૩', gu: 'પોષ', en: 'Posh' },
  { num: '૪', gu: 'મહા', en: 'Maha' },
  { num: '૫', gu: 'ફાગણ', en: 'Fagan' },
  { num: '૬', gu: 'ચૈત્ર', en: 'Chaitra' },
  { num: '૭', gu: 'વૈશાખ', en: 'Vaishakh' },
  { num: '૮', gu: 'જેઠ', en: 'Jeth' },
  { num: '૯', gu: 'અષાઢ', en: 'Ashadh' },
  { num: '૧૦', gu: 'શ્રાવણ', en: 'Shravan' },
  { num: '૧૧', gu: 'ભાદરવો', en: 'Bhadarvo' },
  { num: '૧૨', gu: 'આસો', en: 'Aaso' },
];

const HINDI_MONTHS = [
  { num: '१', hi: 'जनवरी', en: 'January' },
  { num: '२', hi: 'फ़रवरी', en: 'February' },
  { num: '३', hi: 'मार्च', en: 'March' },
  { num: '४', hi: 'अप्रैल', en: 'April' },
  { num: '५', hi: 'मई', en: 'May' },
  { num: '६', hi: 'जून', en: 'June' },
  { num: '७', hi: 'जुलाई', en: 'July' },
  { num: '८', hi: 'अगस्त', en: 'August' },
  { num: '९', hi: 'सितंबर', en: 'September' },
  { num: '१०', hi: 'अक्टूबर', en: 'October' },
  { num: '११', hi: 'नवंबर', en: 'November' },
  { num: '१२', hi: 'दिसंबर', en: 'December' },
];

const ENGLISH_MONTHS = [
  { num: '1', name: 'January', icon: Art.SnowmanArt },
  { num: '2', name: 'February', icon: Art.FlowerArt },
  { num: '3', name: 'March', icon: Art.SproutArt },
  { num: '4', name: 'April', icon: Art.RainArt },
  { num: '5', name: 'May', icon: Art.SunArt },
  { num: '6', name: 'June', icon: Art.UmbrellaArt },
  { num: '7', name: 'July', icon: Art.DropArt },
  { num: '8', name: 'August', icon: Art.WeatherArt },
  { num: '9', name: 'September', icon: Art.AppleArt },
  { num: '10', name: 'October', icon: Art.LeafArt },
  { num: '11', name: 'November', icon: Art.MoonArt },
  { num: '12', name: 'December', icon: Art.GiftArt },
];

const HABITS_LIST = [
  {
    id: 'h1',
    titleGu: 'સવારે વહેલા ઊઠવું',
    titleHi: 'सुबह जल्दी उठना',
    titleEn: 'Wake Up Early',
    subGu: 'વહેલા સૂઈને વહેલા ઊઠવું',
    subHi: 'जल्दी सोना और जल्दी उठना',
    subEn: 'Early to bed, early to rise',
    icon: Art.ClockArt,
    coins: 2,
    speakGu: 'સવારે વહેલા ઊઠવું એ ઉત્તમ સ્વાસ્થ્ય આપે છે.',
    speakHi: 'सुबह जल्दी उठना सेहत के लिए बहुत अच्छा होता है।',
    speakEn: 'Waking up early keeps you fresh and energetic!',
  },
  {
    id: 'h2',
    titleGu: 'દાંત સાફ કરવા',
    titleHi: 'दांत साफ करना',
    titleEn: 'Brush Your Teeth',
    subGu: 'રોજ સવારે અને રાત્રે બ્રશ કરો',
    subHi: 'रोजाना दो बार ब्रश करें',
    subEn: 'Brush teeth twice daily',
    icon: Art.ToothArt,
    coins: 2,
    speakGu: 'રોજ બે વાર દાંત સાફ કરવા.',
    speakHi: 'रोजाना दो बार दांत साफ करने चाहिए।',
    speakEn: 'Brushing twice keeps your teeth sparkling clean!',
  },
  {
    id: 'h3',
    titleGu: 'રોજ સ્નાન કરવું',
    titleHi: 'रोज स्नान करना',
    titleEn: 'Take a Daily Bath',
    subGu: 'સ્વચ્છ અને તાજા રહો',
    subHi: 'साफ और तरोताजा रहें',
    subEn: 'Stay fresh and clean every day',
    icon: Art.SoapArt,
    coins: 2,
    speakGu: 'રોજ સ્નાન કરી સ્વચ્છ રહેવું.',
    speakHi: 'रोज स्नान करने से हम दिनभर तरोताजा रहते हैं।',
    speakEn: 'Taking a daily bath keeps you fresh all day!',
  },
  {
    id: 'h4',
    titleGu: 'જમતાં પહેલાં હાથ ધોવા',
    titleHi: 'खाने से पहले हाथ धोना',
    titleEn: 'Wash Hands Cleanly',
    subGu: 'સાબુથી હાથ સ્વચ્છ ધોવા',
    subHi: 'साबुन से हाथ साफ धोएं',
    subEn: 'Wash hands before every meal',
    icon: Art.DropArt,
    coins: 2,
    speakGu: 'જમતાં પહેલાં સાબુથી હાથ ધોવા.',
    speakHi: 'खाना खाने से पहले हमेशा हाथ धोने चाहिए।',
    speakEn: 'Always wash your hands before eating!',
  },
  {
    id: 'h5',
    titleGu: 'માતા-પિતાને પ્રણામ',
    titleHi: 'माता-पिता को प्रणाम',
    titleEn: 'Respect Elders & Parents',
    subGu: 'વડીલો અને ગુરુજીને નમન',
    subHi: 'बड़ों और गुरुजनों का आदर करें',
    subEn: 'Always greet and respect elders',
    icon: Art.HeartArt,
    coins: 2,
    speakGu: 'માતા-પિતા અને વડીલોને પ્રણામ કરવા.',
    speakHi: 'माता-पिता और बड़ों को हमेशा प्रणाम करना चाहिए।',
    speakEn: 'Respecting elders and parents brings true wisdom!',
  },
  {
    id: 'h6',
    titleGu: 'સમયસર સૂઈ જવું',
    titleHi: 'समय पर सो जाना',
    titleEn: 'Sleep on Time',
    subGu: 'પૂરી ૮ કલાક ઊંઘ લેવી',
    subHi: 'पूरी ८ घंटे नींद लें',
    subEn: 'Get 8 hours of peaceful sleep',
    icon: Art.MoonArt,
    coins: 2,
    speakGu: 'સમયસર સૂઈ જઈ પૂરતી ઊંઘ લેવી.',
    speakHi: 'समय पर सोकर पूरी नींद लेनी चाहिए।',
    speakEn: 'Sleeping on time charges you up for a great tomorrow!',
  },
];

export default function CalendarHabitsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const dayCardWidth = width > 768 ? '13.5%' : width < 320 ? '100%' : '47.5%';
  const monthCardWidth = width > 768 ? '23.5%' : width < 320 ? '100%' : '47.5%';
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const { updateProgress, language, currentUser, activeProfileId } = useApp();

  const activeLang = language || 'en';
  const resolvedParamTab: ActiveTab =
    tab === 'days' || tab === 'habits' || tab === 'seasons' ? tab : 'seasons';

  const [activeTab, setActiveTab] = useState<ActiveTab>(resolvedParamTab);

  useEffect(() => {
    if (tab === 'days' || tab === 'habits' || tab === 'seasons') {
      setActiveTab(tab);
    }
  }, [tab]);
  const [selectedSeason, setSelectedSeason] = useState<string | null>('winter');
  const [completedHabits, setCompletedHabits] = useState<string[]>([]);
  // Habits already paid today. Unticking and re-ticking used to pay +2 coins every time.
  const rewardedHabitsRef = useRef<Set<string>>(new Set());

  // Local calendar day (toISOString() is UTC, so in India the list reset at 5:30 AM), scoped per user & profile.
  const todayDateStr = getTodayDateKey();
  const habitsStorageKey = getScopedStorageKey('@kidszone_daily_habits', todayDateStr);
  const rewardedStorageKey = getScopedStorageKey('@kidszone_daily_habits_rewarded', todayDateStr);

  useEffect(() => {
    let active = true;
    // Clear previous profile/day state immediately so midnight rollover or profile switches cannot leak.
    setCompletedHabits([]);
    rewardedHabitsRef.current = new Set();

    AsyncStorage.getItem(habitsStorageKey).catch(() => null).then((stored) => {
      if (!active || !stored) return;
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) setCompletedHabits(parsed);
      } catch {}
    });
    AsyncStorage.getItem(rewardedStorageKey).catch(() => null).then((stored) => {
      if (!active || !stored) return;
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) parsed.forEach((id) => rewardedHabitsRef.current.add(String(id)));
      } catch {}
    });
    return () => {
      active = false;
      audioService.stop();
      soundEffects.stopAnimalSound();
    };
  }, [habitsStorageKey, rewardedStorageKey, currentUser?.id, activeProfileId]);

  // Silence all audio immediately when this screen loses focus or user navigates to another page
  useFocusEffect(
    useCallback(() => {
      return () => {
        audioService.stop();
        soundEffects.stopAnimalSound();
      };
    }, [])
  );

  // Silence all audio immediately when switching tabs (e.g. from Seasons to Days & Months)
  useEffect(() => {
    audioService.stop();
    soundEffects.stopAnimalSound();
    setSelectedSeason(null);
  }, [activeTab]);

  const handleSpeakDay = (day: { gu: string; hi: string; en: string }) => {
    soundEffects.playBubblePop();
    const spoken = activeLang === 'en' ? day.en : activeLang === 'hi' ? day.hi : day.gu;
    audioService.speak(spoken, activeLang);
  };

  const handleSpeakMonth = (mName: string) => {
    soundEffects.playBubblePop();
    const spoken =
      activeLang === 'en'
        ? mName
        : activeLang === 'hi'
        ? `${mName} महीना`
        : `${mName} મહિનો`;
    audioService.speak(spoken, activeLang);
  };

  const handleSpeakSeason = (season: SeasonItem) => {
    soundEffects.playBubblePop();
    setSelectedSeason(season.id);
    const spoken =
      activeLang === 'en'
        ? `${season.nameEn}. Months: ${season.monthsEn}. Weather: ${season.featuresEn}. What to wear: ${season.dressNameEn}.`
        : activeLang === 'hi'
        ? `${season.nameHi}. महीने: ${season.monthsHi}. मौसम: ${season.featuresHi}. पोशाक: ${season.dressNameHi}.`
        : `${season.nameGu}. મહિના: ${season.monthsGu}. વાતાવરણ: ${season.featuresGu}. પહેરવેશ: ${season.dressNameGu}.`;
    audioService.speak(spoken, activeLang);
  };

  const toggleHabit = (habit: typeof HABITS_LIST[0]) => {
    soundEffects.playBubblePop();
    if (completedHabits.includes(habit.id)) {
      const updated = completedHabits.filter((h) => h !== habit.id);
      setCompletedHabits(updated);
      AsyncStorage.setItem(habitsStorageKey, JSON.stringify(updated)).catch(() => {});
    } else {
      soundEffects.playTadaaa();
      const updated = [...completedHabits, habit.id];
      setCompletedHabits(updated);
      AsyncStorage.setItem(habitsStorageKey, JSON.stringify(updated)).catch(() => {});
      if (!rewardedHabitsRef.current.has(habit.id)) {
        rewardedHabitsRef.current.add(habit.id);
        AsyncStorage.setItem(rewardedStorageKey, JSON.stringify([...rewardedHabitsRef.current])).catch(() => {});
        void storageService.mutateProgress((cur) => ({
          patch: { coins: (cur.coins || 0) + 2 },
          result: null,
        })).then(({ progress: updated }) => updateProgress({ coins: updated.coins }));
      }
      const praise =
        activeLang === 'en'
          ? `Great job! ${habit.speakEn}`
          : activeLang === 'hi'
          ? `बहुत बढ़िया! ${habit.speakHi}`
          : `ખૂબ સરસ! ${habit.speakGu}`;
      audioService.speak(praise, activeLang);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="calendarBgGrad" />
      <Header
        title={
          activeTab === 'seasons'
            ? activeLang === 'en'
              ? 'Seasons'
              : activeLang === 'hi'
              ? 'ऋतुएं'
              : 'ઋતુઓ'
            : activeTab === 'days'
            ? activeLang === 'en'
              ? 'Days & Months'
              : activeLang === 'hi'
              ? 'दिन और महीने'
              : 'વાર & મહિના'
            : activeLang === 'en'
            ? 'Daily Habits'
            : activeLang === 'hi'
            ? 'अच्छी आदतें'
            : 'સારી ટેવો'
        }
        showBack={true}
        backHref="/home"
      />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Top 3 Segment Tabs */}
        <View style={styles.tabBarRow}>
          {[
            {
              id: 'seasons' as ActiveTab,
              label: activeLang === 'en' ? 'Seasons' : activeLang === 'hi' ? 'ऋतुएं' : 'ઋતુઓ',
            },
            {
              id: 'days' as ActiveTab,
              label: activeLang === 'en' ? 'Days & Months' : activeLang === 'hi' ? 'दिन और महीने' : 'વાર & મહિના',
            },
            {
              id: 'habits' as ActiveTab,
              label: activeLang === 'en' ? 'Good Habits' : activeLang === 'hi' ? 'अच्छी आदतें' : 'સારી ટેવો',
            },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <CloudPressable
                key={tab.id}
                style={[styles.tabBtn, isActive && styles.tabBtnActive]}
                onPress={() => {
                  audioService.stop();
                  soundEffects.stopAnimalSound();
                  soundEffects.playBubblePop();
                  setSelectedSeason(null);
                  setActiveTab(tab.id);
                }}
                              >
                <CloudText
                  variant="buttonSm"
                  color={isActive ? cloudColors.white : cloudColors.grey}
                  align="center"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {tab.label}
                </CloudText>
              </CloudPressable>
            );
          })}
        </View>

        {/* TAB 1: ઋતુઓ (SEASONS) */}
        {activeTab === 'seasons' && (
          <View style={styles.sectionCol}>
            <CloudText variant="h2" style={styles.sectionHeading}>
              {activeLang === 'en'
                ? 'The 3 Main Seasons'
                : activeLang === 'hi'
                ? 'साल की ३ मुख्य ऋतुएं'
                : 'ગુજરાતની ૩ મુખ્ય ઋતુઓ'}
            </CloudText>
            <CloudText variant="body" style={styles.sectionSub}>
              {activeLang === 'en'
                ? 'Tap any season to learn and hear details:'
                : activeLang === 'hi'
                ? 'ऋतु पर टैप करें और उसके बारे में सुनें:'
                : 'ઋતુ પર ટચ કરો અને તેના વિશે સાંભળો:'}
            </CloudText>

            <View style={styles.seasonsGrid}>
              {SEASONS.map((season) => {
                const isSelected = selectedSeason === season.id;
                return (
                  <CloudPressable
                    key={season.id}
                    style={[
                      styles.seasonCard,
                      seasonClay(season.bgColor),
                      isSelected && styles.seasonCardSelected,
                    ]}
                    onPress={() => handleSpeakSeason(season)}
                                      >
                    <View style={styles.seasonTop}>
                      <View style={styles.seasonBigIcon}>{React.createElement(season.icon, { size: 46 })}</View>
                      <View style={styles.seasonTitleCol}>
                        <CloudText variant="title" size={20}>
                          {activeLang === 'en' ? season.nameEn : activeLang === 'hi' ? season.nameHi : season.nameGu}
                        </CloudText>
                        <CloudText variant="bodyStrong" color={cloudColors.grey}>
                          {activeLang === 'en' ? season.monthsEn : activeLang === 'hi' ? season.monthsHi : season.monthsGu}
                        </CloudText>
                      </View>
                    </View>

                    <CloudText variant="bodyStrong" style={styles.seasonFeatures}>
                      {activeLang === 'en' ? season.featuresEn : activeLang === 'hi' ? season.featuresHi : season.featuresGu}
                    </CloudText>

                    <View style={styles.seasonBottomRow}>
                      <View style={styles.dressBadge}>
                        <View style={styles.dressIcon}>{React.createElement(season.dressIcon, { size: 24 })}</View>
                        <CloudText variant="bodyStrong" style={styles.dressNameText} numberOfLines={1}>
                          {activeLang === 'en'
                            ? `Outfit: ${season.dressNameEn}`
                            : activeLang === 'hi'
                            ? `पोशाक: ${season.dressNameHi}`
                            : `પહેરવેશ: ${season.dressNameGu}`}
                        </CloudText>
                      </View>

                      <View style={styles.listenPill}>
                        <CloudIcon name="volume" size={18} color={cloudColors.navy} />
                        <CloudText variant="buttonSm">
                          {activeLang === 'en' ? 'Listen' : activeLang === 'hi' ? 'सुनें' : 'સાંભળો'}
                        </CloudText>
                      </View>
                    </View>
                  </CloudPressable>
                );
              })}
            </View>
          </View>
        )}

        {/* TAB 2: વાર અને મહિના (DAYS & MONTHS) */}
        {activeTab === 'days' && (
          <View style={styles.sectionCol}>
            <CloudText variant="h2" style={styles.sectionHeading}>
              {activeLang === 'en' ? '7 Days of the Week' : activeLang === 'hi' ? 'सप्ताह के ७ दिन' : 'અઠવાડિયાના ૭ વાર'}
            </CloudText>
            <View style={styles.daysRowGrid}>
              {DAYS_OF_WEEK.map((day, idx) => (
                <CloudPressable
                  key={day.gu}
                  containerStyle={{ width: dayCardWidth }}
                  style={[styles.dayCard, { backgroundColor: day.color }]}
                  onPress={() => handleSpeakDay(day)}
                                  >
                  <View style={styles.dayIcon}>{React.createElement(day.icon, { size: 34 })}</View>
                  <CloudText variant="title" size={17} align="center">{activeLang === 'en' ? day.en : activeLang === 'hi' ? day.hi : day.gu}</CloudText>
                  {activeLang !== 'en' && <CloudText variant="body" align="center">{day.en}</CloudText>}
                </CloudPressable>
              ))}
            </View>

            <CloudText variant="h2" style={[styles.sectionHeading, { marginTop: cloudSpace.xxl }]}>
              {activeLang === 'en'
                ? '12 Months of the Year'
                : activeLang === 'hi'
                ? 'साल के १२ महीने'
                : '૧૨ ગુજરાતી મહિના'}
            </CloudText>
            <View style={styles.monthsGrid}>
              {activeLang === 'en'
                ? ENGLISH_MONTHS.map((m) => (
                    <CloudPressable
                      key={m.name}
                      containerStyle={{ width: monthCardWidth }}
                      style={styles.monthCard}
                      onPress={() => handleSpeakMonth(m.name)}
                                          >
                      <View style={styles.monthNumCircle}>
                        <CloudText variant="number" color={cloudColors.indigo}>{formatNumberDigits(m.num, activeLang)}</CloudText>
                      </View>
                      <View style={styles.monthTextCol}>
                        <CloudText variant="title" size={16} numberOfLines={1}>{m.name}</CloudText>
                        <CloudText variant="body" numberOfLines={1}>Month #{m.num}</CloudText>
                      </View>
                      {React.createElement(m.icon, { size: 26 })}
                    </CloudPressable>
                  ))
                : activeLang === 'hi'
                ? HINDI_MONTHS.map((m) => (
                    <CloudPressable
                      key={m.hi}
                      containerStyle={{ width: monthCardWidth }}
                      style={styles.monthCard}
                      onPress={() => handleSpeakMonth(m.hi)}
                                          >
                      <View style={styles.monthNumCircle}>
                        <CloudText variant="number" color={cloudColors.indigo}>{formatNumberDigits(m.num, activeLang)}</CloudText>
                      </View>
                      <View style={styles.monthTextCol}>
                        <CloudText variant="title" size={16} numberOfLines={1}>{m.hi}</CloudText>
                        <CloudText variant="body" numberOfLines={1}>{m.en}</CloudText>
                      </View>
                    </CloudPressable>
                  ))
                : GUJARATI_MONTHS.map((m) => (
                    <CloudPressable
                      key={m.gu}
                      containerStyle={{ width: monthCardWidth }}
                      style={styles.monthCard}
                      onPress={() => handleSpeakMonth(m.gu)}
                                          >
                      <View style={styles.monthNumCircle}>
                        <CloudText variant="number" color={cloudColors.indigo}>{formatNumberDigits(m.num, activeLang)}</CloudText>
                      </View>
                      <View style={styles.monthTextCol}>
                        <CloudText variant="title" size={16} numberOfLines={1}>{m.gu}</CloudText>
                        <CloudText variant="body" numberOfLines={1}>{m.en}</CloudText>
                      </View>
                    </CloudPressable>
                  ))}
            </View>
          </View>
        )}

        {/* TAB 3: સારી ટેવો (GOOD HABITS) */}
        {activeTab === 'habits' && (
          <View style={styles.sectionCol}>
            <CloudText variant="h2" style={styles.sectionHeading}>
              {activeLang === 'en'
                ? 'Daily Healthy Habits'
                : activeLang === 'hi'
                ? 'दैनिक अच्छी आदतें'
                : 'દૈનિક સારી ટેવો'}
            </CloudText>
            <CloudText variant="body" style={styles.sectionSub}>
              {activeLang === 'en'
                ? 'Which healthy habits did you practice today? Tap to check & earn coins!'
                : activeLang === 'hi'
                ? 'आज आपने कौन-सी अच्छी आदत अपनाई? टैप करें और सिक्के जीतें!'
                : 'તમે આજે કઈ સારી ટેવ પાળી? ટચ કરીને ટીક કરો અને સિક્કા જીતો!'}
            </CloudText>

            <View style={styles.habitsList}>
              {HABITS_LIST.map((habit) => {
                const isDone = completedHabits.includes(habit.id);

                return (
                  <CloudPressable
                    key={habit.id}
                    style={[
                      styles.habitCard,
                      isDone && styles.habitCardDone,
                    ]}
                    onPress={() => toggleHabit(habit)}
                                      >
                    <View style={[styles.habitEmojiCircle, isDone && styles.habitEmojiCircleDone]}>
                      {React.createElement(habit.icon, { size: 36 })}
                    </View>
                    <View style={styles.habitTextCol}>
                      <CloudText variant="title" size={17} color={isDone ? '#1E7A50' : cloudColors.navy}>
                        {activeLang === 'en'
                          ? habit.titleEn
                          : activeLang === 'hi'
                          ? habit.titleHi
                          : habit.titleGu}
                      </CloudText>
                      <CloudText variant="body">
                        {activeLang === 'en'
                          ? habit.subEn
                          : activeLang === 'hi'
                          ? habit.subHi
                          : habit.subGu}
                      </CloudText>
                    </View>
                    <View style={[styles.checkCircle, isDone && styles.checkCircleDone]}>
                      <CloudIcon name={isDone ? 'check' : 'plus'} size={22} color={isDone ? cloudColors.white : cloudColors.hint} />
                    </View>
                  </CloudPressable>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Season card tint (winter blue, summer sun, monsoon mint) as a soft 160deg surface colour. */
const seasonClay = (bg: string) => {
  const t = bg === '#FEF3C7' ? cloudTints.sun : bg === '#ECFDF5' ? cloudTints.mint : cloudTints.blue;
  return { backgroundColor: t[1] };
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    paddingHorizontal: cloudSpace.screen,
    paddingTop: 8,
    paddingBottom: 60,
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
  },
  tabBarRow: {
    flexDirection: 'row',
    gap: 4,
    padding: 5,
    borderRadius: 999,
    backgroundColor: cloudColors.glass,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    marginBottom: cloudSpace.section,
    ...cloudShadow.small,
  },
  tabBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  tabBtnActive: {
    backgroundColor: cloudColors.navy,
    ...cloudShadow.navy,
  },
  sectionCol: {
    gap: 12,
  },
  sectionHeading: {
    marginLeft: 4,
  },
  sectionSub: {
    marginLeft: 4,
    marginTop: -4,
  },
  seasonsGrid: {
    gap: 14,
  },
  seasonCard: {
    borderRadius: 28,
    padding: 18,
    gap: 10,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.card,
  },
  seasonCardSelected: {
    borderColor: cloudColors.indigo,
    borderWidth: 2.5,
  },
  seasonTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  seasonBigIcon: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seasonTitleCol: {
    flex: 1,
    gap: 2,
  },
  seasonFeatures: {
    marginVertical: 2,
  },
  seasonBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  dressBadge: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.75)',
  },
  dressIcon: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dressNameText: {
    flex: 1,
  },
  listenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: cloudColors.peach,
    ...cloudShadow.peach,
  },
  daysRowGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  dayCard: {
    minHeight: 112,
    borderRadius: 24,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  dayIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  monthsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  monthCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 68,
    borderRadius: 22,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: cloudColors.glass,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  monthNumCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#ECE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTextCol: {
    flex: 1,
    minWidth: 0,
  },
  habitsList: {
    gap: 12,
  },
  habitCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 76,
    borderRadius: 26,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: cloudColors.glass,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  habitCardDone: {
    backgroundColor: cloudColors.successTint,
  },
  habitEmojiCircle: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: '#ECE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitEmojiCircleDone: {
    backgroundColor: '#FFFFFF',
  },
  habitTextCol: {
    flex: 1,
    gap: 2,
  },
  checkCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#D9D6F2',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleDone: {
    backgroundColor: cloudColors.success,
    borderColor: cloudColors.success,
    boxShadow: '0px 8px 16px -6px rgba(60,170,120,0.6)',
  },
});
