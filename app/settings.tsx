import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, ScrollView, useWindowDimensions, ActivityIndicator } from 'react-native';
import { screenWellnessService, ScreenTimeLimitId } from '../src/services/screenWellnessService';
import { authService } from '../src/services/authService';
import { backendService } from '../src/services/backendService';
import { ParentGateModal, useKidDialog } from '../src/components/fun';
import { useRouter, Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { Header } from '../src/components/Header';
import { BottomNav } from '../src/components/BottomNav';
import { soundEffects } from '../src/services/soundEffects';
import { AppLanguage } from '../src/types';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import {
  ChipRow,
  CloudIcon,
  CloudPressable,
  CloudText,
  CloudToggle,
  GhostButton,
  GlassCard,
  GlassModal,
  ListGroup,
  ListRow,
  PeachButton,
  SearchBar,
  Segmented,
  type CloudIconName,
} from '../src/components/cloud';
import { cloudButtonFace, cloudColors, cloudSpace } from '../src/theme/cloudTheme';
import { getDailyConsent, setDailyConsent } from '../src/services/dailyGameApi';
import { dailyBoardCopy } from '../src/data/dailyBoardCopy';

export default function SettingsScreen() {
  const router = useRouter();
  const {
    language,
    setLanguage,
    soundEnabled,
    toggleSound,
    voiceRate,
    setVoiceRate,
    speak,
    resetProgress,
    resetAll,
    deleteAccount,
    currentUser,
    activeProfileId,
    isAuthenticated,
    session,
    logoutUser,
  } = useApp();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const leaderboardChild = isAuthenticated ? Number(activeProfileId) || undefined : undefined;
  const [boardConsent, setBoardConsent] = useState<{ child: number; optedIn: boolean }>();
  const [boardError, setBoardError] = useState(false);
  const showOnBoard = { en: 'Show on leaderboard', gu: 'લીડરબોર્ડ પર બતાવો', hi: 'लीडरबोर्ड पर दिखाएँ' };

  // Wellness controls are persisted through screenWellnessService (they were local-only state
  // before, so changing them had no effect). Loosening them is a parent decision -> math gate.
  const [eyeCare, setEyeCare] = useState(true);
  const [screenLimit, setScreenLimit] = useState<ScreenTimeLimitId>('unlimited');
  const [pendingChange, setPendingChange] = useState<
    | { kind: 'limit'; id: ScreenTimeLimitId }
    | { kind: 'eye'; value: boolean }
    | { kind: 'reset' }
    | { kind: 'deleteAccount' }
    | { kind: 'changePassword' }
    | { kind: 'leaderboard'; child: number; value: boolean }
    | null
  >(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteCodeSent, setDeleteCodeSent] = useState(false);
  const usesDeletionCode = currentUser?.has_password === false;
  const [deleteError, setDeleteError] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [showChangePwModal, setShowChangePwModal] = useState(false);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const { dialog, confirm } = useKidDialog();

  const dialogDelayRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!leaderboardChild) return;
    let active = true;
    getDailyConsent(leaderboardChild).then(value => {
      if (active) setBoardConsent({ child: leaderboardChild, optedIn: value.opted_in });
    }).catch(() => {});
    return () => { active = false; };
  }, [leaderboardChild]);

  useEffect(() => {
    screenWellnessService.getScreenTimeLimit().then(setScreenLimit);
    screenWellnessService.getEyeCareEnabled().then(setEyeCare);
    return () => {
      if (dialogDelayRef.current) clearTimeout(dialogDelayRef.current);
    };
  }, []);

  const applyPendingChange = async () => {
    const change = pendingChange;
    setPendingChange(null);
    if (!change) return;
    if (change.kind === 'leaderboard') {
      if (change.child !== leaderboardChild) return;
      setBoardError(false);
      try {
        const result = await setDailyConsent(change.child, change.value);
        setBoardConsent({ child: change.child, optedIn: result.opted_in });
      } catch {
        setBoardError(true);
      }
    } else if (change.kind === 'limit') {
      await screenWellnessService.setScreenTimeLimit(change.id);
      setScreenLimit(change.id);
    } else if (change.kind === 'eye') {
      await screenWellnessService.setEyeCareEnabled(change.value);
      setEyeCare(change.value);
    } else if (change.kind === 'reset') {
      const title =
        language === 'gu'
          ? 'ડેટા રીસેટ કરો?'
          : language === 'hi'
          ? 'डेटा रीसेट करें?'
          : 'Reset Progress?';

      const msg =
        language === 'gu'
          ? 'શું તમે ખરેખર બધો પ્રગતિ ડેટા અને તારા રીસેટ કરવા માંગો છો? આ પાછું લાવી શકાશે નહીં.'
          : language === 'hi'
          ? 'क्या आप वाकई सभी प्रगति डेटा और सितारे रीसेट करना चाहते हैं? इसे वापस नहीं लाया जा सकता।'
          : 'Are you sure you want to reset all progress, stars, and coins? This cannot be undone.';

      if (dialogDelayRef.current) clearTimeout(dialogDelayRef.current);
      // Defer confirm until ParentGate modal finishes closing so stacked modals do not drop focus/backdrop.
      dialogDelayRef.current = setTimeout(() => {
        dialogDelayRef.current = null;
        confirm({
          title,
          message: msg,
          emblem: '🗑️',
          destructive: true,
          cancelText: language === 'gu' ? 'રદ કરો' : language === 'hi' ? 'रद्द करें' : 'Cancel',
          confirmText: language === 'gu' ? 'રીસેટ કરો' : language === 'hi' ? 'रीसेट करें' : 'Reset All',
          onConfirm: async () => {
            await resetProgress();
            soundEffects.playLevelUp();
            router.replace('/home');
          },
        });
      }, 80);
    } else if (change.kind === 'deleteAccount') {
      if (dialogDelayRef.current) clearTimeout(dialogDelayRef.current);
      dialogDelayRef.current = setTimeout(() => {
        dialogDelayRef.current = null;
        setDeletePassword('');
      setDeleteCodeSent(false);
        setDeleteError('');
        setShowDeleteModal(true);
      }, 80);
    } else if (change.kind === 'changePassword') {
      if (dialogDelayRef.current) clearTimeout(dialogDelayRef.current);
      dialogDelayRef.current = setTimeout(() => {
        dialogDelayRef.current = null;
        setCurPw('');
        setNewPw('');
        setConfirmPw('');
        setPwError('');
        setShowChangePwModal(true);
      }, 80);
    }
  };

  const handleEyeCareToggle = (value: boolean) => {
    soundEffects.playBubblePop();
    if (value) {
      // Turning protection ON never needs a grown-up.
      setEyeCare(true);
      screenWellnessService.setEyeCareEnabled(true);
    } else {
      setPendingChange({ kind: 'eye', value: false });
    }
  };

  const languages: { id: AppLanguage; name: string; nativeName: string; flag: string }[] = [
    { id: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', flag: '🇮🇳' },
    { id: 'en', name: 'English', nativeName: 'English', flag: '🌍' },
    { id: 'hi', name: 'Hindi', nativeName: 'हिन्दी', flag: '🇮🇳' },
  ];

  const screenLimits: { id: ScreenTimeLimitId; label: string }[] = [
    { id: '15m', label: language === 'gu' ? '૧૫ મિનિટ' : language === 'hi' ? '१५ मिनट' : '15 Mins' },
    { id: '30m', label: language === 'gu' ? '૩૦ મિનિટ' : language === 'hi' ? '३० मिनट' : '30 Mins' },
    { id: '45m', label: language === 'gu' ? '૪૫ મિનિટ' : language === 'hi' ? '४५ मिनट' : '45 Mins' },
    { id: '60m', label: language === 'gu' ? '૧ કલાક' : language === 'hi' ? '१ घंटा' : '1 Hour' },
    { id: 'unlimited', label: language === 'gu' ? 'અમર્યાદિત' : language === 'hi' ? 'असीमित' : 'Unlimited' },
  ];

  const speedOptions = [
    { rate: 0.8, label: language === 'gu' ? '૦.૮x (ધીમે)' : language === 'hi' ? '०.८x (धीमे)' : '0.8x (Slow)' },
    { rate: 1.0, label: language === 'gu' ? '૧.૦x (સામાન્ય)' : language === 'hi' ? '१.०x (सामान्य)' : '1.0x (Normal)' },
    { rate: 1.18, label: language === 'gu' ? '૧.૧૮x (ઝડપી)' : language === 'hi' ? '१.१८x (तेज़)' : '1.18x (Brisk)' },
  ];



  const handleSelectLanguage = (lang: AppLanguage) => {
    soundEffects.playBubblePop();
    setLanguage(lang);
  };

  const handleResetData = () => {
    soundEffects.playBubblePop();
    setPendingChange({ kind: 'reset' });
  };


  const accountName = `${currentUser?.first_name || currentUser?.username} (${currentUser?.email || `@${currentUser?.username}`})`;

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="settingsBgGrad" />
      <Header
        title={language === 'gu' ? 'સેટિંગ્સ' : language === 'hi' ? 'सेटिंग्स' : 'Settings'}
        showBack={true}
        backHref="/home"
      />

      <ScrollView
        contentContainerStyle={[styles.container, isMobile && styles.containerMobile]}
        showsVerticalScrollIndicator={false}
      >
        {/* App language */}
        <View style={styles.section}>
          <SectionLabel>{language === 'gu' ? 'એપની ભાષા' : language === 'hi' ? 'ऐप की भाषा' : 'App Language'}</SectionLabel>
          <Segmented
            items={languages.map((l) => ({ key: l.id, label: l.nativeName }))}
            selected={language}
            onSelect={handleSelectLanguage}
          />
          <CloudText variant="body" style={styles.hint}>
            {language === 'gu'
              ? 'પાઠ અને અવાજ માટે મનપસંદ ભાષા પસંદ કરો'
              : language === 'hi'
              ? 'पाठ और ऑडियो के लिए अपनी पसंदीदा भाषा चुनें'
              : 'Choose your preferred language for audio and lessons'}
          </CloudText>
        </View>

        {/* Sound & audio */}
        <ListGroup title={language === 'gu' ? 'ધ્વનિ અને સંગીત' : language === 'hi' ? 'ध्वनि और संगीत' : 'Sound & Audio'}>
          <ToggleRow
            icon="volume"
            tint="peach"
            title={language === 'gu' ? 'સાઉન્ડ ઇફેક્ટ્સ' : language === 'hi' ? 'ध्वनि प्रभाव' : 'Sound Effects & Speech'}
            subtitle={language === 'gu' ? 'અક્ષરો અને પ્રશ્નોના અવાજ' : language === 'hi' ? 'अक्षरों और प्रश्नों की आवाज़' : 'Audio pronunciation for letters and words'}
            value={soundEnabled}
            onValueChange={toggleSound}
          />
          <ToggleRow
            icon="eye"
            tint="mint"
            title={language === 'gu' ? 'આઇ કેર મોડ (આંખોની સુરક્ષા)' : language === 'hi' ? 'आई केयर मोड (आंखों की सुरक्षा)' : 'Eye Care & Soft Screen'}
            subtitle={language === 'gu' ? 'બાળકોની આંખ પર તાણ ઓછો કરે છે' : language === 'hi' ? 'बच्चों की आंखों की सुरक्षा के लिए' : 'Warm, eye-friendly tones for kids'}
            value={eyeCare}
            onValueChange={handleEyeCareToggle}
          />
          {leaderboardChild && boardConsent?.child === leaderboardChild ? (
            <View>
              <ToggleRow
                icon="trophy"
                tint="sun"
                title={showOnBoard[language]}
                subtitle={dailyBoardCopy[language].private}
                value={boardConsent.optedIn}
                onValueChange={value => setPendingChange({ kind: 'leaderboard', child: leaderboardChild, value })}
              />
              {boardError && (
                <CloudText variant="body" color={cloudColors.heart} accessibilityRole="alert" style={styles.rowAlert}>
                  {dailyBoardCopy[language].unavailable}
                </CloudText>
              )}
            </View>
          ) : null}
        </ListGroup>

        {/* Speech speed */}
        <View style={styles.section}>
          <SectionLabel>{language === 'gu' ? 'બોલવાની ઝડપ' : language === 'hi' ? 'बोलने की गति' : 'Speech Speed'}</SectionLabel>
          <GlassCard padding={18} style={styles.cardGap}>
            <CloudText variant="body">
              {language === 'gu'
                ? 'વાર્તા અને પાઠ માટે અવાજની ઝડપ પસંદ કરો'
                : language === 'hi'
                ? 'कहानी और पाठ के लिए बोलने की गति चुनें'
                : 'Adjust narration speed for stories and lessons'}
            </CloudText>
            <ChipRow
              scroll={false}
              items={speedOptions.map((opt) => ({ key: String(opt.rate), label: opt.label }))}
              selected={String(speedOptions.find((opt) => Math.abs(voiceRate - opt.rate) < 0.05)?.rate ?? '')}
              onSelect={(key) => {
                soundEffects.playBubblePop();
                setVoiceRate(Number(key));
              }}
            />
            <GhostButton
              label={language === 'gu' ? 'અવાજ સાંભળી જુઓ' : language === 'hi' ? 'आवाज़ सुनकर देखें' : 'Test Audio'}
              icon="volume"
              fullWidth
              onPress={() => {
                const sample =
                  language === 'gu'
                    ? 'નમસ્તે! આ અવાજની ઝડપ છે, કેવી લાગે છે?'
                    : language === 'hi'
                    ? 'नमस्ते! यह बोलने की गति है, कैसी लगी?'
                    : 'Hello! This is the current speech speed, how does it sound?';
                speak(sample, language);
              }}
            />
          </GlassCard>
        </View>

        {/* Screen time limit */}
        <View style={styles.section}>
          <SectionLabel>{language === 'gu' ? 'દૈનિક સ્ક્રીન ટાઈમ' : language === 'hi' ? 'दैनिक स्क्रीन समय' : 'Daily Screen Time Limit'}</SectionLabel>
          <GlassCard padding={18} style={styles.cardGap}>
            <View style={styles.cardHead}>
              <IconTile icon="clock" tint="blue" />
              <CloudText variant="body" style={styles.flex}>
                {language === 'gu' ? 'સમય પૂર્ણ થતાં બાળકને બ્રેક લેવાની સલાહ આપવામાં આવશે' : language === 'hi' ? 'समय पूरा होने पर बच्चे को ब्रेक लेने का सुझाव दिया जाएगा' : 'Prompts healthy breaks after daily learning target'}
              </CloudText>
            </View>
            <ChipRow
              scroll={false}
              items={screenLimits.map((lim) => ({ key: lim.id, label: lim.label }))}
              selected={screenLimit}
              onSelect={(id) => {
                soundEffects.playBubblePop();
                if (id !== screenLimit) setPendingChange({ kind: 'limit', id });
              }}
            />
          </GlassCard>
        </View>

        {/* Session & account */}
        <View style={styles.section}>
          <SectionLabel>{language === 'gu' ? 'સેશન અને ખાતું' : language === 'hi' ? 'सत्र एवं खाता' : 'Session & Account'}</SectionLabel>
          <GlassCard padding={18} style={styles.cardGap}>
            <View style={styles.cardHead}>
              <IconTile icon="user" tint="lav" />
              <View style={[styles.statusPill, isAuthenticated ? styles.statusPillActive : styles.statusPillGuest]}>
                <View style={[styles.statusDot, { backgroundColor: isAuthenticated ? cloudColors.success : cloudColors.goldDeep }]} />
                <CloudText variant="buttonSm" size={14} color={isAuthenticated ? '#1E7A50' : cloudColors.goldInk}>
                  {isAuthenticated
                    ? language === 'gu'
                      ? 'સક્રિય સેશન'
                      : language === 'hi'
                      ? 'सक्रिय सत्र'
                      : 'Active Session'
                    : language === 'gu'
                    ? 'અતિથિ સેશન'
                    : language === 'hi'
                    ? 'अतिथि सत्र'
                    : 'Guest Session'}
                </CloudText>
              </View>
            </View>

            <CloudText variant="body">
              {isAuthenticated
                ? language === 'gu'
                  ? `કનેક્ટેડ ખાતું: ${accountName}`
                  : language === 'hi'
                  ? `कनेक्टेड खाता: ${accountName}`
                  : `Connected Account: ${accountName}`
                : language === 'gu'
                ? 'તમારી બધી પ્રગતિ, તારાઓ અને પ્રમાણપત્રો સર્વર પર સાચવવા માટે કાયમી સેશન બનાવો.'
                : language === 'hi'
                ? 'अपनी सभी प्रगति, सितारे और प्रमाणपत्र सर्वर पर सुरक्षित रखने के लिए स्थायी सत्र बनाएं।'
                : 'Sign in to create a permanent session and sync child progress to cloud.'}
            </CloudText>

            {isAuthenticated ? (
              <View style={[styles.metaBox, styles.metaBoxActive]}>
                <CloudText variant="bodyStrong">
                  {language === 'gu' ? 'સેશન સ્થિતિ:' : language === 'hi' ? 'सत्र स्थिति:' : 'Session Status:'}{' '}
                  <CloudText variant="bodyStrong" weight="bold" color="#1E7A50">
                    {language === 'gu' ? 'સુરક્ષિત અને સક્રિય' : language === 'hi' ? 'सुरक्षित एवं सक्रिय' : 'Secure & Active'}
                  </CloudText>
                </CloudText>
                <CloudText variant="body">
                  {language === 'gu' ? 'ક્લાઉડ સિંક સક્ષમ છે (ઓટો-સેવ)' : language === 'hi' ? 'क्लाउड सिंक सक्रिय है (ऑटो-सेव)' : 'Cloud progress synchronization active'}
                </CloudText>
              </View>
            ) : (
              <View style={[styles.metaBox, styles.metaBoxGuest]}>
                <CloudText variant="bodyStrong" weight="bold" color={cloudColors.goldInk}>
                  {language === 'gu' ? 'મહેમાન મોડ મર્યાદા:' : language === 'hi' ? 'अतिथि मोड सीमा:' : 'Guest Mode Limitations:'}
                </CloudText>
                {[
                  language === 'gu' ? 'ફક્ત ૧ બાળકની પ્રોફાઇલ ઉપલબ્ધ છે' : language === 'hi' ? 'केवल १ बाल प्रोफाइल समर्थित है' : 'Only 1 local child profile supported',
                  language === 'gu' ? 'ક્લાઉડ બેકઅપ નિષ્ક્રિય છે (ડેટા આ ફોનમાં રહેશે)' : language === 'hi' ? 'क्लाउड बैकअप निष्क्रिय है (डेटा केवल इस फोन में)' : 'Cloud backup inactive (progress saved on this phone only)',
                  language === 'gu' ? 'મલ્ટી-ડિવાઇસ સિંક અને પ્રિન્ટેબલ રિપોર્ટ માટે વાલી ખાતું જરૂરી' : language === 'hi' ? 'मल्टी-डिवाइस सिंक और रिपोर्ट के लिए अभिभावक खाता आवश्यक' : 'Multi-device sync & full report card require parent account',
                ].map((line) => (
                  <View key={line} style={styles.bulletRow}>
                    <View style={styles.bulletDot} />
                    <CloudText variant="body" color="#7A5A1E" style={styles.flex}>
                      {line}
                    </CloudText>
                  </View>
                ))}
              </View>
            )}

            {!isAuthenticated && (
              <View style={styles.authButtonsRow}>
                <PeachButton
                  label={language === 'gu' ? 'લૉગ ઇન' : language === 'hi' ? 'लॉग इन' : 'Sign In'}
                  style={styles.flex}
                  onPress={() => {
                    soundEffects.playBubblePop();
                    router.push('/login');
                  }}
                />
                <GhostButton
                  label={language === 'gu' ? 'ખાતું બનાવો' : language === 'hi' ? 'खाता बनाएं' : 'Register'}
                  style={styles.flex}
                  onPress={() => {
                    soundEffects.playBubblePop();
                    router.push('/register');
                  }}
                />
              </View>
            )}
          </GlassCard>
        </View>

        {isAuthenticated && (
          <ListGroup>
            <ListRow
              icon="lock"
              iconTint="blue"
              title={language === 'gu' ? 'પાસવર્ડ બદલો' : language === 'hi' ? 'पासवर्ड बदलें' : 'Change Password'}
              onPress={() => {
                soundEffects.playBubblePop();
                setPendingChange({ kind: 'changePassword' });
              }}
            />
            <ListRow
              icon="logout"
              danger
              chevron={false}
              title={language === 'gu' ? 'આ ફોન પરથી લૉગ આઉટ' : language === 'hi' ? 'इस फ़ोन से लॉग आउट' : 'Log Out (This Device)'}
              onPress={async () => {
                soundEffects.playBubblePop();
                const hasPending = await backendService.hasPendingOutbox();
                if (hasPending) {
                  confirm({
                    title: language === 'gu' ? 'ઓફલાઇન પ્રોફાઇલ સિંક બાકી છે' : language === 'hi' ? 'ऑफ़लाइन प्रोफ़ाइल सिंक बाकी है' : 'Unsynced Offline Profile',
                    message: language === 'gu'
                      ? 'ઓફલાઇન બનાવેલ બાળકની પ્રોફાઇલ હજુ સર્વર પર અપલોડ થઈ નથી. લૉગ આઉટ કરવાથી સ્થાનિક ફેરફારો દૂર થઈ શકે છે.'
                      : language === 'hi'
                      ? 'ऑफ़लाइन बनाई गई चाइल्ड प्रोफ़ाइल अभी सर्वर पर सिंक नहीं हुई है। लॉग आउट करने से स्थानीय प्रोफ़ाइल हट सकती है।'
                      : 'An offline-created child profile has not synced to the cloud yet. Logging out offline may remove unsynced local changes.',
                    emblem: '⚠️',
                    destructive: true,
                    cancelText: language === 'gu' ? 'રદ કરો' : language === 'hi' ? 'रद्द करें' : 'Stay Signed In',
                    confirmText: language === 'gu' ? 'લૉગ આઉટ કરો' : language === 'hi' ? 'लॉग आउट करें' : 'Log Out Anyway',
                    onConfirm: async () => {
                      await logoutUser(false);
                      router.replace('/login');
                    },
                  });
                  return;
                }
                await logoutUser(false);
                router.replace('/login');
              }}
            />
            <ListRow
              icon="logout"
              danger
              chevron={false}
              title={language === 'gu' ? 'બધા ડિવાઇસમાંથી લૉગ આઉટ' : language === 'hi' ? 'सभी डिवाइस से लॉग आउट' : 'Log Out All Devices'}
              onPress={async () => {
                soundEffects.playBubblePop();
                await logoutUser(true);
                router.replace('/login');
              }}
            />
          </ListGroup>
        )}

        {/* Privacy & data */}
        <View style={styles.section}>
          <SectionLabel>{language === 'gu' ? 'પ્રાઇવસી અને સુરક્ષા' : language === 'hi' ? 'गोपनीयता और सुरक्षा' : 'Privacy & Legal'}</SectionLabel>
          <ListGroup>
            <ListRow
              icon="shield"
              iconTint="blue"
              title={language === 'gu' ? 'પ્રાઇવસી પોલિસી જુઓ' : language === 'hi' ? 'गोपनीयता नीति देखें' : 'View Privacy Policy'}
              onPress={() => {
                soundEffects.playBubblePop();
                router.push('/privacy' as Href);
              }}
            />
          </ListGroup>
          <CloudText variant="body" style={styles.hint}>
            {language === 'gu'
              ? 'બાળકોની સુરક્ષા અને ડેટા નીતિ વિશે વાંચો'
              : language === 'hi'
              ? 'बच्चों की सुरक्षा और डेटा नीति के बारे में पढ़ें'
              : 'Read how Clevo Kids protects children’s privacy and family data'}
          </CloudText>
        </View>

        <View style={styles.section}>
          <SectionLabel>{language === 'gu' ? 'ડેટા મેનેજમેન્ટ' : language === 'hi' ? 'डेटा प्रबंधन' : 'Data Management'}</SectionLabel>
          <ListGroup>
            <ListRow
              icon="refresh"
              iconTint="peach"
              chevron={false}
              title={language === 'gu' ? 'બધો પ્રગતિ ડેટા રીસેટ કરો' : language === 'hi' ? 'प्रगति डेटा रीसेट करें' : 'Reset All Progress'}
              onPress={handleResetData}
            />
            {isAuthenticated && (
              <ListRow
                icon="trash"
                danger
                chevron={false}
                title={
                  language === 'gu'
                    ? 'પેરેન્ટ એકાઉન્ટ અને ડેટા ડિલીટ કરો'
                    : language === 'hi'
                    ? 'पैरेंट अकाउंट और डेटा हटाएं'
                    : 'Delete Account & All Data'
                }
                onPress={() => {
                  soundEffects.playBubblePop();
                  setPendingChange({ kind: 'deleteAccount' });
                }}
              />
            )}
          </ListGroup>
          <CloudText variant="body" style={styles.hint}>
            {language === 'gu' ? 'તમામ પૂર્ણ પાઠ અને સ્કોર ફરીથી શરૂ કરો' : language === 'hi' ? 'सभी पूरे किए गए पाठ और स्कोर रीसेट करें' : 'Reset all completed lessons, scores, and start fresh'}
          </CloudText>
        </View>

        <CloudText variant="small" align="center" color={cloudColors.hint} style={styles.footer}>
          Clevo Kids
        </CloudText>
      </ScrollView>

      <BottomNav activeTab="profile" />

      <ParentGateModal
        visible={pendingChange !== null}
        language={language}
        reason={
          pendingChange?.kind === 'leaderboard'
            ? dailyBoardCopy[language].parent
            : pendingChange?.kind === 'deleteAccount'
            ? language === 'gu'
              ? 'એકાઉન્ટ ડિલીટ કરવા માટે કૃપા કરીને આ સવાલનો જવાબ આપો:'
              : language === 'hi'
              ? 'अकाउंट हटाने के लिए कृपया इस सवाल का जवाब दें:'
              : 'To delete your account, please solve this:'
            : pendingChange?.kind === 'changePassword'
            ? language === 'gu'
              ? 'પાસવર્ડ બદલવા માટે કૃપા કરીને આ સવાલનો જવાબ આપો:'
              : language === 'hi'
              ? 'पासवर्ड बदलने के लिए कृपया इस सवाल का जवाब दें:'
              : 'To change your password, please solve this:'
            : pendingChange?.kind === 'reset'
            ? language === 'gu'
              ? 'પ્રગતિ રીસેટ કરવા માટે કૃપા કરીને આ સવાલનો જવાબ આપો:'
              : language === 'hi'
              ? 'प्रगति रीसेट करने के लिए कृपया इस सवाल का जवाब दें:'
              : 'To reset all progress, please solve this:'
            : language === 'gu'
            ? 'આ સેટિંગ બદલવા માટે આ સવાલનો જવાબ આપો:'
            : language === 'hi'
            ? 'यह सेटिंग बदलने के लिए इस सवाल का जवाब दें:'
            : 'To change this setting, solve this:'
        }
        onSuccess={applyPendingChange}
        onCancel={() => setPendingChange(null)}
      />
      {dialog}

      <GlassModal
        visible={showDeleteModal}
        showClose={false}
        onClose={() => {
          if (!deleteBusy) setShowDeleteModal(false);
        }}
        cardStyle={styles.modalCard}
      >
        <View style={[styles.modalIcon, styles.modalIconDanger]}>
          <CloudIcon name="trash" size={30} color={cloudColors.heart} />
        </View>
        <CloudText variant="h2" align="center" accessibilityRole="header">
          {language === 'gu'
            ? 'એકાઉન્ટ કાયમી ડિલીટ કરો?'
            : language === 'hi'
            ? 'अकाउंट स्थायी रूप से हटाएं?'
            : 'Delete Account Permanently?'}
        </CloudText>
        <CloudText variant="body" align="center">
          {usesDeletionCode
            ? (language === 'gu' ? 'ઈમેલમાં આવેલો કોડ દાખલ કરો, જેથી તમારું એકાઉન્ટ અને બાળકોનો બધો ડેટા કાયમ માટે ડિલીટ થાય.' : language === 'hi' ? 'ईमेल में आया कोड दर्ज करें, ताकि आपका अकाउंट और बच्चों का सारा डेटा स्थायी रूप से हट जाए।' : 'Enter the emailed code to permanently delete your account and all child data.')
            : language === 'gu'
            ? 'આ તમારા પેરેન્ટ એકાઉન્ટ અને બધા બાળકોનો ડેટા કાયમ માટે ડિલીટ કરશે. ખાતરી કરવા માટે તમારો પેરેન્ટ પાસવર્ડ દાખલ કરો:'
            : language === 'hi'
            ? 'यह आपके पैरेंट अकाउंट और सभी बच्चों का डेटा स्थायी रूप से हटा देगा। पुष्टि के लिए अपना पासवर्ड दर्ज करें:'
            : 'This permanently deletes your parent account and all child data. Enter your parent password to confirm:'}
        </CloudText>

        {deleteError ? <ErrorBox text={deleteError} /> : null}

        {usesDeletionCode && (
          <GhostButton
            icon="bell"
            fullWidth
            disabled={deleteBusy}
            label={
              deleteCodeSent
                ? (language === 'gu' ? 'કોડ ફરી મોકલો' : language === 'hi' ? 'कोड फिर से भेजें' : 'Resend email code')
                : (language === 'gu' ? 'ઈમેલ પર કોડ મોકલો' : language === 'hi' ? 'ईमेल पर कोड भेजें' : 'Email deletion code')
            }
            onPress={async () => {
              setDeleteBusy(true);
              setDeleteError('');
              try {
                const result = await authService.requestDeleteCode();
                if (result.success) setDeleteCodeSent(true);
                else setDeleteError(result.error || (language === 'gu' ? 'કોડ મોકલી શકાયો નહીં. ફરી પ્રયત્ન કરો.' : language === 'hi' ? 'कोड नहीं भेजा जा सका। फिर से कोशिश करें।' : 'Could not send deletion code.'));
              } finally {
                setDeleteBusy(false);
              }
            }}
          />
        )}

        <SearchBar
          icon="lock"
          placeholder={usesDeletionCode ? (language === 'gu' ? '૬ અંકનો કોડ' : language === 'hi' ? '६ अंकों का कोड' : '6-digit code') : language === 'gu' ? 'પેરેન્ટ પાસવર્ડ' : language === 'hi' ? 'पैरेंट पासवर्ड' : 'Parent password'}
          value={deletePassword}
          onChangeText={(val) => {
            setDeletePassword(val);
            if (deleteError) setDeleteError('');
          }}
          secureTextEntry={!usesDeletionCode}
          keyboardType={usesDeletionCode ? 'number-pad' : 'default'}
          autoCapitalize="none"
          editable={!deleteBusy}
        />

        <View style={styles.modalActions}>
          <GhostButton
            label={language === 'gu' ? 'રદ કરો' : language === 'hi' ? 'रद्द करें' : 'Cancel'}
            style={styles.flex}
            disabled={deleteBusy}
            onPress={() => setShowDeleteModal(false)}
          />
          <DangerButton
            busy={deleteBusy}
            label={
              language === 'gu'
                ? 'કાયમી ડિલીટ કરો'
                : language === 'hi'
                ? 'स्थायी रूप से हटाएं'
                : 'Delete Forever'
            }
            onPress={async () => {
              if (usesDeletionCode && !/^\d{6}$/.test(deletePassword.trim())) {
                setDeleteError(language === 'gu' ? 'ઈમેલમાં આવેલો ૬ અંકનો કોડ દાખલ કરો.' : language === 'hi' ? 'ईमेल में आया ६ अंकों का कोड दर्ज करें।' : 'Enter the 6-digit email code.');
                return;
              }
              if (!deletePassword.trim()) {
                setDeleteError(
                  language === 'gu'
                    ? 'કૃપા કરીને તમારો પાસવર્ડ દાખલ કરો.'
                    : language === 'hi'
                    ? 'कृपया अपना पासवर्ड दर्ज करें।'
                    : 'Please enter your password.'
                );
                return;
              }
              setDeleteBusy(true);
              setDeleteError('');
              const res = await deleteAccount(usesDeletionCode ? undefined : deletePassword, usesDeletionCode ? deletePassword.trim() : undefined);
              setDeleteBusy(false);
              if (res.success) {
                setShowDeleteModal(false);
                soundEffects.playBubblePop();
                router.replace('/login');
              } else {
                setDeleteError(res.error || 'Could not delete account.');
              }
            }}
          />
        </View>
      </GlassModal>

      <GlassModal
        visible={showChangePwModal}
        showClose={false}
        onClose={() => {
          if (!pwBusy) setShowChangePwModal(false);
        }}
        cardStyle={styles.modalCard}
      >
        <View style={[styles.modalIcon, styles.modalIconLav]}>
          <CloudIcon name="lock" size={30} color={cloudColors.indigo} />
        </View>
        <CloudText variant="h2" align="center" accessibilityRole="header">
          {language === 'gu' ? 'પેરેન્ટ પાસવર્ડ બદલો' : language === 'hi' ? 'पैरेंट पासवर्ड बदलें' : 'Change Parent Password'}
        </CloudText>

        {pwError ? <ErrorBox text={pwError} /> : null}

        <SearchBar
          icon="lock"
          placeholder={language === 'gu' ? 'હાલનો પાસવર્ડ' : language === 'hi' ? 'वर्तमान पासवर्ड' : 'Current password'}
          value={curPw}
          onChangeText={(val) => {
            setCurPw(val);
            if (pwError) setPwError('');
          }}
          secureTextEntry
          autoCapitalize="none"
          editable={!pwBusy}
        />
        <SearchBar
          icon="lock"
          placeholder={language === 'gu' ? 'નવો પાસવર્ડ (૬+ અક્ષરો)' : language === 'hi' ? 'नया पासवर्ड (6+ अक्षर)' : 'New password (min 6 chars)'}
          value={newPw}
          onChangeText={(val) => {
            setNewPw(val);
            if (pwError) setPwError('');
          }}
          secureTextEntry
          autoCapitalize="none"
          editable={!pwBusy}
        />
        <SearchBar
          icon="check"
          placeholder={language === 'gu' ? 'નવો પાસવર્ડ ફરીથી લખો' : language === 'hi' ? 'नया पासवर्ड फिर से लिखें' : 'Confirm new password'}
          value={confirmPw}
          onChangeText={(val) => {
            setConfirmPw(val);
            if (pwError) setPwError('');
          }}
          secureTextEntry
          autoCapitalize="none"
          editable={!pwBusy}
        />

        <View style={styles.modalActions}>
          <GhostButton
            label={language === 'gu' ? 'રદ કરો' : language === 'hi' ? 'रद्द करें' : 'Cancel'}
            style={styles.flex}
            disabled={pwBusy}
            onPress={() => setShowChangePwModal(false)}
          />
          <PeachButton
            label={language === 'gu' ? 'અપડેટ કરો' : language === 'hi' ? 'अपडेट करें' : 'Update Password'}
            style={styles.flex}
            disabled={pwBusy}
            loading={pwBusy}
            onPress={async () => {
              if (!curPw || newPw.length < 8) {
                setPwError(
                  language === 'gu'
                    ? 'વર્તમાન પાસવર્ડ અને ઓછામાં ઓછા ૮ અક્ષરનો નવો પાસવર્ડ લખો.'
                    : language === 'hi'
                      ? 'वर्तमान पासवर्ड और कम से कम ८ अक्षरों का नया पासवर्ड दर्ज करें।'
                      : 'Enter your current password and a new password of at least 8 characters.'
                );
                return;
              }
              if (newPw !== confirmPw) {
                setPwError('New passwords do not match.');
                return;
              }
              setPwBusy(true);
              setPwError('');
              const res = await authService.changePassword(curPw, newPw);
              setPwBusy(false);
              if (res.success) {
                setShowChangePwModal(false);
                soundEffects.playBubblePop();
              } else {
                setPwError(res.error || 'Could not update password.');
              }
            }}
          />
        </View>
      </GlassModal>
    </SafeAreaView>
  );
}

type IconTint = 'peach' | 'lav' | 'blue' | 'mint' | 'sun' | 'rose';

const TILE: Record<IconTint, { bg: string; fg: string }> = {
  peach: { bg: '#FFE8DA', fg: '#E9814A' },
  lav: { bg: '#ECE9FE', fg: cloudColors.indigo },
  blue: { bg: '#DCEBFF', fg: '#4A86E8' },
  mint: { bg: '#DAF3E8', fg: '#2FA571' },
  sun: { bg: '#FFF0C7', fg: '#D99A00' },
  rose: { bg: '#FFE1E7', fg: cloudColors.heart },
};

/** 42px rounded icon tile, same look as ListRow. */
const IconTile: React.FC<{ icon: CloudIconName; tint: IconTint }> = ({ icon, tint }) => (
  <View style={[styles.iconTile, { backgroundColor: TILE[tint].bg }]}>
    <CloudIcon name={icon} size={20} color={TILE[tint].fg} />
  </View>
);

/** Uppercase grey section label above a group. */
const SectionLabel: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <CloudText variant="label" style={styles.sectionLabel} accessibilityRole="header">
    {children}
  </CloudText>
);

/** Settings row with icon tile, title + 15px helper line and an indigo toggle. */
const ToggleRow: React.FC<{
  icon: CloudIconName;
  tint: IconTint;
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}> = ({ icon, tint, title, subtitle, value, onValueChange }) => (
  <View style={styles.toggleRow}>
    <IconTile icon={icon} tint={tint} />
    <View style={styles.flexText}>
      <CloudText variant="bodyStrong" size={16} weight="bold" numberOfLines={2}>
        {title}
      </CloudText>
      {subtitle ? <CloudText variant="body">{subtitle}</CloudText> : null}
    </View>
    <CloudToggle value={value} onValueChange={onValueChange} accessibilityLabel={title} />
  </View>
);

const ErrorBox: React.FC<{ text: string }> = ({ text }) => (
  <View style={styles.errorBox} accessibilityRole="alert">
    <CloudIcon name="alert" size={20} color={cloudColors.heart} />
    <CloudText variant="bodyStrong" color="#C8364F" style={styles.flex}>
      {text}
    </CloudText>
  </View>
);

/** Rose destructive pill (Delete Forever). */
const DangerButton: React.FC<{ label: string; busy?: boolean; onPress: () => void }> = ({ label, busy, onPress }) => (
  <CloudPressable
    onPress={onPress}
    disabled={busy}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled: !!busy, busy: !!busy }}
    containerStyle={styles.flex}
    style={cloudButtonFace('rose')}
  >
    {busy ? (
      <ActivityIndicator size="small" color="#FFFFFF" />
    ) : (
      <CloudText variant="button" color="#FFFFFF" align="center" numberOfLines={2}>
        {label}
      </CloudText>
    )}
  </CloudPressable>
);

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    paddingHorizontal: cloudSpace.screen,
    paddingTop: 8,
    paddingBottom: 130,
    gap: cloudSpace.section,
    maxWidth: 640,
    alignSelf: 'center',
    width: '100%',
  },
  containerMobile: {
    paddingHorizontal: 18,
  },
  flex: { flex: 1 },
  flexText: { flex: 1, gap: 2 },
  section: { gap: 0 },
  sectionLabel: { marginBottom: 8, marginLeft: 6 },
  hint: { marginTop: 8, marginHorizontal: 6 },
  cardGap: { gap: 14 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconTile: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  toggleRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  rowAlert: { paddingBottom: 10 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  statusPillActive: { backgroundColor: cloudColors.successTint },
  statusPillGuest: { backgroundColor: cloudColors.sun },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  metaBox: { borderRadius: 20, padding: 14, gap: 6 },
  metaBoxActive: { backgroundColor: cloudColors.successTint },
  metaBoxGuest: { backgroundColor: '#FFF6DD' },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  bulletDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: cloudColors.goldDeep, marginTop: 9 },
  authButtonsRow: { flexDirection: 'row', gap: 12 },
  footer: { marginTop: -4 },
  modalCard: { gap: 14, paddingHorizontal: 22, paddingBottom: 22 },
  modalIcon: {
    width: 76,
    height: 76,
    borderRadius: 24,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalIconDanger: { backgroundColor: cloudColors.rose },
  modalIconLav: { backgroundColor: '#ECE9FE' },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: cloudColors.errorTint,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
});
