import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  useWindowDimensions,
  Platform,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { screenWellnessService, ScreenTimeLimitId } from '../src/services/screenWellnessService';
import { authService } from '../src/services/authService';
import { backendService } from '../src/services/backendService';
import { ParentGateModal, useKidDialog } from '../src/components/fun';
import { useRouter, Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing, radii, shadows } from '../src/theme/spacing';
import { useApp } from '../src/context/AppContext';
import { Header } from '../src/components/Header';
import { BottomNav } from '../src/components/BottomNav';
import { soundEffects } from '../src/services/soundEffects';
import { AppLanguage } from '../src/types';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { ClayPanel, ClayIconBadge } from '../src/components/home/ClayKit';
import { clayModal, clayTones, type ClayToneName } from '../src/theme/clayTheme';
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
        {/* Parent Account & Session Card */}
        <ClayPanel style={styles.sectionOuter} faceStyle={styles.sectionFace}>
          <View style={styles.sessionHeaderRow}>
            <SectionTitle emoji="🔐" tone="sky">
              {language === 'gu' ? 'સેશન અને ખાતું' : language === 'hi' ? 'सत्र एवं खाता' : 'Session & Account'}
            </SectionTitle>
            <View
              style={[
                styles.sessionBadge,
                isAuthenticated ? styles.sessionBadgeActive : styles.sessionBadgeGuest,
              ]}
            >
              <View
                style={[
                  styles.sessionDot,
                  isAuthenticated ? styles.sessionDotActive : styles.sessionDotGuest,
                ]}
              />
              <Text
                style={[
                  styles.sessionBadgeText,
                  isAuthenticated ? styles.sessionBadgeTextActive : styles.sessionBadgeTextGuest,
                ]}
              >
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
              </Text>
            </View>
          </View>

          <Text style={styles.sectionDesc}>
            {isAuthenticated
              ? language === 'gu'
                ? `કનેક્ટેડ ખાતું: ${currentUser?.first_name || currentUser?.username} (${currentUser?.email || `@${currentUser?.username}`})`
                : language === 'hi'
                ? `कनेक्टेड खाता: ${currentUser?.first_name || currentUser?.username} (${currentUser?.email || `@${currentUser?.username}`})`
                : `Connected Account: ${currentUser?.first_name || currentUser?.username} (${currentUser?.email || `@${currentUser?.username}`})`
              : language === 'gu'
              ? 'તમારી બધી પ્રગતિ, તારાઓ અને પ્રમાણપત્રો સર્વર પર સાચવવા માટે કાયમી સેશન બનાવો.'
              : language === 'hi'
              ? 'अपनी सभी प्रगति, सितारे और प्रमाणपत्र सर्वर पर सुरक्षित रखने के लिए स्थायी सत्र बनाएं।'
              : 'Sign in to create a permanent session and sync child progress to cloud.'}
          </Text>

          {isAuthenticated ? (
            <View style={styles.sessionMetaBox}>
              <Text style={styles.sessionMetaText}>
                {language === 'gu' ? 'સેશન સ્થિતિ:' : language === 'hi' ? 'सत्र स्थिति:' : 'Session Status:'}{' '}
                <Text style={{ fontWeight: '600', color: '#16A34A' }}>
                  {language === 'gu' ? 'સુરક્ષિત અને સક્રિય' : language === 'hi' ? 'सुरक्षित एवं सक्रिय' : 'Secure & Active'}
                </Text>
              </Text>
              <Text style={styles.sessionMetaSub}>
                {language === 'gu' ? 'ક્લાઉડ સિંક સક્ષમ છે (ઓટો-સેવ)' : language === 'hi' ? 'क्लाउड सिंक सक्रिय है (ऑटो-सेव)' : 'Cloud progress synchronization active'}
              </Text>
            </View>
          ) : (
            <View style={styles.sessionMetaBoxGuest}>
              <Text style={styles.sessionMetaTextGuest}>
                {language === 'gu' ? 'મહેમાન મોડ મર્યાદા:' : language === 'hi' ? 'अतिथि मोड सीमा:' : 'Guest Mode Limitations:'}
              </Text>
              <Text style={styles.sessionMetaSubGuest}>
                • {language === 'gu' ? 'ફક્ત ૧ બાળકની પ્રોફાઇલ ઉપલબ્ધ છે' : language === 'hi' ? 'केवल १ बाल प्रोफाइल समर्थित है' : 'Only 1 local child profile supported'}
              </Text>
              <Text style={styles.sessionMetaSubGuest}>
                • {language === 'gu' ? 'ક્લાઉડ બેકઅપ નિષ્ક્રિય છે (ડેટા આ ફોનમાં રહેશે)' : language === 'hi' ? 'क्लाउड बैकअप निष्क्रिय है (डेटा केवल इस फोन में)' : 'Cloud backup inactive (progress saved on this phone only)'}
              </Text>
              <Text style={styles.sessionMetaSubGuest}>
                • {language === 'gu' ? 'મલ્ટી-ડિવાઇસ સિંક અને પ્રિન્ટેબલ રિપોર્ટ માટે વાલી ખાતું જરૂરી' : language === 'hi' ? 'मल्टी-डिवाइस सिंक और रिपोर्ट के लिए अभिभावक खाता आवश्यक' : 'Multi-device sync & full report card require parent account'}
              </Text>
            </View>
          )}

          {isAuthenticated ? (
            <View style={{ gap: 8 }}>
              <TouchableOpacity
                style={styles.changePwBtn}
                onPress={() => {
                  soundEffects.playBubblePop();
                  setPendingChange({ kind: 'changePassword' });
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.changePwBtnText}>
                  {language === 'gu' ? 'પાસવર્ડ બદલો' : language === 'hi' ? 'पासवर्ड बदलें' : 'Change Password'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.logoutBtn}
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
                activeOpacity={0.8}
              >
                <Text style={styles.logoutBtnText}>
                  {language === 'gu' ? 'આ ફોન પરથી લૉગ આઉટ' : language === 'hi' ? 'इस फ़ोन से लॉग आउट' : 'Log Out (This Device)'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.logoutAllBtn}
                onPress={async () => {
                  soundEffects.playBubblePop();
                  await logoutUser(true);
                  router.replace('/login');
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.logoutAllBtnText}>
                  {language === 'gu' ? 'બધા ડિવાઇસમાંથી લૉગ આઉટ' : language === 'hi' ? 'सभी डिवाइस से लॉग आउट' : 'Log Out All Devices'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.authButtonsRow}>
              <TouchableOpacity
                style={styles.signInBtn}
                onPress={() => {
                  soundEffects.playBubblePop();
                  router.push('/login');
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.signInBtnText}>
                  {language === 'gu' ? 'લૉગ ઇન' : language === 'hi' ? 'लॉग इन' : 'Sign In'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.createAccountBtn}
                onPress={() => {
                  soundEffects.playBubblePop();
                  router.push('/register');
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.createAccountBtnText}>
                  {language === 'gu' ? 'ખાતું બનાવો' : language === 'hi' ? 'खाता बनाएं' : 'Register'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ClayPanel>

        {/* Language Selection */}
        <ClayPanel style={styles.sectionOuter} faceStyle={styles.sectionFace}>
          <SectionTitle emoji="🌍" tone="teal">
            {language === 'gu' ? 'એપની ભાષા' : language === 'hi' ? 'ऐप की भाषा' : 'App Language'}
          </SectionTitle>
          <Text style={styles.sectionDesc}>
            {language === 'gu'
              ? 'પાઠ અને અવાજ માટે મનપસંદ ભાષા પસંદ કરો'
              : language === 'hi'
              ? 'पाठ और ऑडियो के लिए अपनी पसंदीदा भाषा चुनें'
              : 'Choose your preferred language for audio and lessons'}
          </Text>

          <View style={styles.langGrid}>
            {languages.map((l) => {
              const isSelected = language === l.id;
              return (
                <TouchableOpacity
                  key={l.id}
                  style={[
                    styles.langBtn,
                    isSelected ? styles.langBtnSelected : styles.langBtnUnselected,
                  ]}
                  onPress={() => handleSelectLanguage(l.id)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.langFlag}>{l.flag}</Text>
                  <Text
                    style={[
                      styles.langNative,
                      isSelected ? styles.langTextSelected : styles.langTextUnselected,
                    ]}
                  >
                    {l.nativeName}
                  </Text>
                  <Text
                    style={[
                      styles.langEng,
                      isSelected ? styles.langSubSelected : styles.langSubUnselected,
                    ]}
                  >
                    {l.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ClayPanel>

        {leaderboardChild && boardConsent?.child === leaderboardChild && <ClayPanel style={styles.sectionOuter} faceStyle={styles.sectionFace}>
          <View style={styles.settingRow}>
            <View style={styles.settingTextCol}>
              <Text style={styles.settingLabel}>{showOnBoard[language]}</Text>
              <Text style={styles.settingSub}>{dailyBoardCopy[language].private}</Text>
            </View>
            <Switch value={boardConsent.optedIn} accessibilityLabel={showOnBoard[language]}
              onValueChange={value => setPendingChange({ kind: 'leaderboard', child: leaderboardChild, value })} />
          </View>
          {boardError && <Text accessibilityRole="alert" style={styles.settingSub}>{dailyBoardCopy[language].unavailable}</Text>}
        </ClayPanel>}

        {/* Audio Controls */}
        <ClayPanel style={styles.sectionOuter} faceStyle={styles.sectionFace}>
          <SectionTitle emoji="🔊" tone="orange">
            {language === 'gu' ? 'ધ્વનિ અને સંગીત' : language === 'hi' ? 'ध्वनि और संगीत' : 'Sound & Audio'}
          </SectionTitle>

          <View style={styles.settingRow}>
            <View style={styles.settingTextCol}>
              <Text style={styles.settingLabel}>
                {language === 'gu' ? 'સાઉન્ડ ઇફેક્ટ્સ' : language === 'hi' ? 'ध्वनि प्रभाव' : 'Sound Effects & Speech'}
              </Text>
              <Text style={styles.settingSub}>
                {language === 'gu' ? 'અક્ષરો અને પ્રશ્નોના અવાજ' : language === 'hi' ? 'अक्षरों और प्रश्नों की आवाज़' : 'Audio pronunciation for letters and words'}
              </Text>
            </View>
            <Switch
              value={soundEnabled}
              onValueChange={toggleSound}
              trackColor={{ false: '#E6DCF2', true: clayTones.green.hi }}
              thumbColor={soundEnabled ? clayTones.green.d : '#FFFFFF'}
            />
          </View>

          <View style={[styles.settingRow, { borderTopWidth: 1, borderTopColor: '#F3EDFA' }]}>
            <View style={styles.settingTextCol}>
              <Text style={styles.settingLabel}>
                {language === 'gu' ? 'આઇ કેર મોડ (આંખોની સુરક્ષા)' : language === 'hi' ? 'आई केयर मोड (आंखों की सुरक्षा)' : 'Eye Care & Soft Screen'}
              </Text>
              <Text style={styles.settingSub}>
                {language === 'gu' ? 'બાળકોની આંખ પર તાણ ઓછો કરે છે' : language === 'hi' ? 'बच्चों की आंखों की सुरक्षा के लिए' : 'Warm, eye-friendly tones for kids'}
              </Text>
            </View>
            <Switch
              value={eyeCare}
              onValueChange={handleEyeCareToggle}
              trackColor={{ false: '#E6DCF2', true: clayTones.green.hi }}
              thumbColor={eyeCare ? clayTones.green.d : '#FFFFFF'}
            />
          </View>

          {/* Speech Speed Selection */}
          <View style={{ marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#F3EDFA' }}>
            <View style={{ marginBottom: 16 }}>
              <Text style={styles.settingLabel}>
                {language === 'gu' ? 'બોલવાની ઝડપ' : language === 'hi' ? 'बोलने की गति' : 'Speech Speed'}
              </Text>
              <Text style={styles.settingSub}>
                {language === 'gu'
                  ? 'વાર્તા અને પાઠ માટે અવાજની ઝડપ પસંદ કરો'
                  : language === 'hi'
                  ? 'कहानी और पाठ के लिए बोलने की गति चुनें'
                  : 'Adjust narration speed for stories and lessons'}
              </Text>
              <View style={[styles.speedRow, { marginTop: 10 }]}>
                {speedOptions.map((opt) => {
                  const isSelected = Math.abs(voiceRate - opt.rate) < 0.05;
                  return (
                    <TouchableOpacity
                      key={opt.rate}
                      style={[styles.speedBtn, isSelected && styles.speedBtnSelected]}
                      onPress={() => {
                        soundEffects.playBubblePop();
                        setVoiceRate(opt.rate);
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.speedBtnText, isSelected && styles.speedBtnTextSelected]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Test Voice Button */}
            <TouchableOpacity
              style={styles.testVoiceBtn}
              onPress={() => {
                const sample =
                  language === 'gu'
                    ? 'નમસ્તે! આ અવાજની ઝડપ છે, કેવી લાગે છે?'
                    : language === 'hi'
                    ? 'नमस्ते! यह बोलने की गति है, कैसी लगी?'
                    : 'Hello! This is the current speech speed, how does it sound?';
                speak(sample, language);
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.testVoiceBtnText}>
                {language === 'gu' ? 'અવાજ સાંભળી જુઓ' : language === 'hi' ? 'आवाज़ सुनकर देखें' : 'Test Audio'}
              </Text>
            </TouchableOpacity>
          </View>
        </ClayPanel>

        {/* Screen Time Limit */}
        <ClayPanel style={styles.sectionOuter} faceStyle={styles.sectionFace}>
          <SectionTitle emoji="⏰" tone="green">
            {language === 'gu' ? 'દૈનિક સ્ક્રીન ટાઈમ' : language === 'hi' ? 'दैनिक स्क्रीन समय' : 'Daily Screen Time Limit'}
          </SectionTitle>
          <Text style={styles.sectionDesc}>
            {language === 'gu' ? 'સમય પૂર્ણ થતાં બાળકને બ્રેક લેવાની સલાહ આપવામાં આવશે' : language === 'hi' ? 'समय पूरा होने पर बच्चे को ब्रेक लेने का सुझाव दिया जाएगा' : 'Prompts healthy breaks after daily learning target'}
          </Text>

          <View style={styles.limitsRow}>
            {screenLimits.map((lim) => {
              const active = screenLimit === lim.id;
              return (
                <TouchableOpacity
                  key={lim.id}
                  style={[
                    styles.limitBtn,
                    active ? styles.limitBtnActive : styles.limitBtnInactive,
                  ]}
                  onPress={() => {
                    soundEffects.playBubblePop();
                    if (lim.id !== screenLimit) setPendingChange({ kind: 'limit', id: lim.id });
                  }}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.limitText,
                      active ? styles.limitTextActive : styles.limitTextInactive,
                    ]}
                  >
                    {lim.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ClayPanel>

        {/* Reset Progress */}
        <ClayPanel style={styles.sectionOuter} faceStyle={styles.sectionFace}>
          <SectionTitle emoji="🗂️" tone="coral">
            {language === 'gu' ? 'ડેટા મેનેજમેન્ટ' : language === 'hi' ? 'डेटा प्रबंधन' : 'Data Management'}
          </SectionTitle>
          <Text style={styles.sectionDesc}>
            {language === 'gu' ? 'તમામ પૂર્ણ પાઠ અને સ્કોર ફરીથી શરૂ કરો' : language === 'hi' ? 'सभी पूरे किए गए पाठ और स्कोर रीसेट करें' : 'Reset all completed lessons, scores, and start fresh'}
          </Text>

          <TouchableOpacity
            style={styles.resetBtn}
            onPress={handleResetData}
            activeOpacity={0.8}
          >
            <Text style={styles.resetBtnText}>
              {language === 'gu' ? 'બધો પ્રગતિ ડેટા રીસેટ કરો' : language === 'hi' ? 'प्रगति डेटा रीसेट करें' : 'Reset All Progress'}
            </Text>
          </TouchableOpacity>

          {isAuthenticated && (
            <TouchableOpacity
              style={styles.deleteAccountBtn}
              onPress={() => {
                soundEffects.playBubblePop();
                setPendingChange({ kind: 'deleteAccount' });
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.deleteAccountBtnText}>
                {language === 'gu'
                  ? 'પેરેન્ટ એકાઉન્ટ અને ડેટા ડિલીટ કરો'
                  : language === 'hi'
                  ? 'पैरेंट अकाउंट और डेटा हटाएं'
                  : 'Delete Account & All Data'}
              </Text>
            </TouchableOpacity>
          )}
        </ClayPanel>

        {/* Privacy Policy */}
        <ClayPanel style={styles.sectionOuter} faceStyle={styles.sectionFace}>
          <SectionTitle emoji="🛡️" tone="purple">
            {language === 'gu' ? 'પ્રાઇવસી અને સુરક્ષા' : language === 'hi' ? 'गोपनीयता और सुरक्षा' : 'Privacy & Legal'}
          </SectionTitle>
          <Text style={styles.sectionDesc}>
            {language === 'gu'
              ? 'બાળકોની સુરક્ષા અને ડેટા નીતિ વિશે વાંચો'
              : language === 'hi'
              ? 'बच्चों की सुरक्षा और डेटा नीति के बारे में पढ़ें'
              : 'Read how Clevo Kids protects children’s privacy and family data'}
          </Text>
          <TouchableOpacity
            style={styles.privacyLinkBtn}
            onPress={() => {
              soundEffects.playBubblePop();
              router.push('/privacy' as Href);
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.privacyLinkBtnText}>
              {language === 'gu' ? 'પ્રાઇવસી પોલિસી જુઓ' : language === 'hi' ? 'गोपनीयता नीति देखें' : 'View Privacy Policy'}
            </Text>
          </TouchableOpacity>
        </ClayPanel>

        <View style={{ height: 90 }} />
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

      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deleteBusy) setShowDeleteModal(false);
        }}
      >
        <View style={styles.deleteModalBackdrop}>
          <View style={styles.deleteModalCard}>
            <Text style={styles.deleteModalTitle}>
              {language === 'gu'
                ? 'એકાઉન્ટ કાયમી ડિલીટ કરો?'
                : language === 'hi'
                ? 'अकाउंट स्थायी रूप से हटाएं?'
                : 'Delete Account Permanently?'}
            </Text>
            <Text style={styles.deleteModalDesc}>
              {usesDeletionCode
                ? (language === 'gu' ? 'ઈમેલમાં આવેલો કોડ દાખલ કરો, જેથી તમારું એકાઉન્ટ અને બાળકોનો બધો ડેટા કાયમ માટે ડિલીટ થાય.' : language === 'hi' ? 'ईमेल में आया कोड दर्ज करें, ताकि आपका अकाउंट और बच्चों का सारा डेटा स्थायी रूप से हट जाए।' : 'Enter the emailed code to permanently delete your account and all child data.')
                : language === 'gu'
                ? 'આ તમારા પેરેન્ટ એકાઉન્ટ અને બધા બાળકોનો ડેટા કાયમ માટે ડિલીટ કરશે. ખાતરી કરવા માટે તમારો પેરેન્ટ પાસવર્ડ દાખલ કરો:'
                : language === 'hi'
                ? 'यह आपके पैरेंट अकाउंट और सभी बच्चों का डेटा स्थायी रूप से हटा देगा। पुष्टि के लिए अपना पासवर्ड दर्ज करें:'
                : 'This permanently deletes your parent account and all child data. Enter your parent password to confirm:'}
            </Text>

            {deleteError ? (
              <View style={styles.deleteErrorBox}>
                <Text style={styles.deleteErrorText}>{deleteError}</Text>
              </View>
            ) : null}

            {usesDeletionCode && (
              <TouchableOpacity
                style={styles.deleteCancelBtn}
                disabled={deleteBusy}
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
              >
                <Text style={styles.deleteCancelBtnText}>
                  {deleteCodeSent
                    ? (language === 'gu' ? 'કોડ ફરી મોકલો' : language === 'hi' ? 'कोड फिर से भेजें' : 'Resend email code')
                    : (language === 'gu' ? 'ઈમેલ પર કોડ મોકલો' : language === 'hi' ? 'ईमेल पर कोड भेजें' : 'Email deletion code')}
                </Text>
              </TouchableOpacity>
            )}

            <TextInput
              style={styles.deletePasswordInput}
              placeholder={usesDeletionCode ? (language === 'gu' ? '૬ અંકનો કોડ' : language === 'hi' ? '६ अंकों का कोड' : '6-digit code') : language === 'gu' ? 'પેરેન્ટ પાસવર્ડ' : language === 'hi' ? 'पैरेंट पासवर्ड' : 'Parent password'}
              placeholderTextColor="#7C77A8"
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

            <View style={styles.deleteModalActions}>
              <TouchableOpacity
                style={styles.deleteCancelBtn}
                disabled={deleteBusy}
                onPress={() => setShowDeleteModal(false)}
              >
                <Text style={styles.deleteCancelBtnText}>
                  {language === 'gu' ? 'રદ કરો' : language === 'hi' ? 'रद्द करें' : 'Cancel'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteConfirmBtn}
                disabled={deleteBusy}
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
              >
                {deleteBusy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.deleteConfirmBtnText}>
                    {language === 'gu'
                      ? 'કાયમી ડિલીટ કરો'
                      : language === 'hi'
                      ? 'स्थायी रूप से हटाएं'
                      : 'Delete Forever'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showChangePwModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!pwBusy) setShowChangePwModal(false);
        }}
      >
        <View style={styles.deleteModalBackdrop}>
          <View style={styles.deleteModalCard}>
            <Text style={styles.changePwModalTitle}>
              {language === 'gu' ? 'પેરેન્ટ પાસવર્ડ બદલો' : language === 'hi' ? 'पैरेंट पासवर्ड बदलें' : 'Change Parent Password'}
            </Text>

            {pwError ? (
              <View style={styles.deleteErrorBox}>
                <Text style={styles.deleteErrorText}>{pwError}</Text>
              </View>
            ) : null}

            <TextInput
              style={styles.deletePasswordInput}
              placeholder={language === 'gu' ? 'હાલનો પાસવર્ડ' : language === 'hi' ? 'वर्तमान पासवर्ड' : 'Current password'}
              placeholderTextColor="#7C77A8"
              value={curPw}
              onChangeText={(val) => {
                setCurPw(val);
                if (pwError) setPwError('');
              }}
              secureTextEntry
              autoCapitalize="none"
              editable={!pwBusy}
            />
            <TextInput
              style={styles.deletePasswordInput}
              placeholder={language === 'gu' ? 'નવો પાસવર્ડ (૬+ અક્ષરો)' : language === 'hi' ? 'नया पासवर्ड (6+ अक्षर)' : 'New password (min 6 chars)'}
              placeholderTextColor="#7C77A8"
              value={newPw}
              onChangeText={(val) => {
                setNewPw(val);
                if (pwError) setPwError('');
              }}
              secureTextEntry
              autoCapitalize="none"
              editable={!pwBusy}
            />
            <TextInput
              style={styles.deletePasswordInput}
              placeholder={language === 'gu' ? 'નવો પાસવર્ડ ફરીથી લખો' : language === 'hi' ? 'नया पासवर्ड फिर से लिखें' : 'Confirm new password'}
              placeholderTextColor="#7C77A8"
              value={confirmPw}
              onChangeText={(val) => {
                setConfirmPw(val);
                if (pwError) setPwError('');
              }}
              secureTextEntry
              autoCapitalize="none"
              editable={!pwBusy}
            />

            <View style={styles.deleteModalActions}>
              <TouchableOpacity
                style={styles.deleteCancelBtn}
                disabled={pwBusy}
                onPress={() => setShowChangePwModal(false)}
              >
                <Text style={styles.deleteCancelBtnText}>
                  {language === 'gu' ? 'રદ કરો' : language === 'hi' ? 'रद्द करें' : 'Cancel'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.changePwConfirmBtn}
                disabled={pwBusy}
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
              >
                {pwBusy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.deleteConfirmBtnText}>
                    {language === 'gu' ? 'અપડેટ કરો' : language === 'hi' ? 'अपडेट करें' : 'Update Password'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/** Section heading: round clay icon + bold title. */
const SectionTitle: React.FC<{ emoji: string; tone: ClayToneName; children?: React.ReactNode }> = ({ emoji, tone, children }) => (
  <View style={styles.sectionTitleRow}>
    <ClayIconBadge tone={tone} size={42}>
      <Text style={styles.sectionEmoji}>{emoji}</Text>
    </ClayIconBadge>
    <Text style={styles.sectionTitle} numberOfLines={2}>
      {children}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    maxWidth: 750,
    alignSelf: 'center',
    width: '100%',
  },
  containerMobile: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  sectionCard: { marginBottom: 16 },
  sectionTitle: { flex: 1, fontSize: 21, fontWeight: '900', color: '#2B2757', letterSpacing: 0.1 },
  sectionDesc: { fontSize: 15, color: '#5F5A8E', lineHeight: 22, marginBottom: 14, fontWeight: '600' },
  authButtonsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  signInBtn: { flex: 1, backgroundColor: '#7FD86C', minHeight: 54, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderTopWidth: 2, borderTopColor: '#A5E496', borderBottomWidth: 6, borderBottomColor: '#46A835' },
  signInBtnText: { color: '#1F5A14', fontSize: 17, fontWeight: '900' },
  createAccountBtn: { flex: 1, backgroundColor: '#FFFFFF', minHeight: 54, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#F1EAFB', borderBottomWidth: 6, borderBottomColor: '#DCCFEF' },
  createAccountBtnText: { color: '#2B2757', fontSize: 17, fontWeight: '900' },
  logoutBtn: { backgroundColor: '#FF7563', borderTopWidth: 2, borderColor: '#FF9F91', borderRadius: 22, minHeight: 52, justifyContent: 'center', alignItems: 'center', borderBottomWidth: 5, borderBottomColor: '#CF4232' },
  logoutBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  langGrid: { flexDirection: 'row', gap: 10 },
  langBtn: { flex: 1, borderRadius: 22, paddingVertical: 14, paddingHorizontal: 6, alignItems: 'center', borderTopWidth: 2, borderLeftWidth: 1.5, borderRightWidth: 1.5, borderBottomWidth: 6 },
  langBtnSelected: { backgroundColor: '#FFB547', borderColor: '#FFCE85', borderBottomColor: '#D98318' },
  langBtnUnselected: { backgroundColor: '#FFFFFF', borderColor: '#F3EEFB', borderBottomColor: '#E2D6F0' },
  langFlag: { fontSize: 15, fontWeight: '900', color: '#7C77A8', marginBottom: 4 },
  langNative: { fontSize: 18, fontWeight: '900', marginBottom: 2 },
  langEng: { fontSize: 15, fontWeight: '700' },
  langTextSelected: { color: '#6B3300' },
  langTextUnselected: {
    color: '#2B2757',
  },
  langSubSelected: { color: '#8A4A06' },
  langSubUnselected: {
    color: '#5F5A8E',
  },
  settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 14, marginTop: 8, backgroundColor: '#FBF8FF', borderRadius: 18, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 4, borderBottomColor: '#EAE1F6' },
  settingTextCol: {
    flex: 1,
    paddingRight: 14,
  },
  settingLabel: { fontSize: 17, fontWeight: '900', color: '#2B2757', marginBottom: 2 },
  settingSub: {
    fontSize: 15,
    color: '#5F5A8E',
    lineHeight: 21,
  },
  limitsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  limitBtn: { paddingVertical: 11, paddingHorizontal: 18, borderRadius: 20, borderTopWidth: 2, borderBottomWidth: 5 },
  limitBtnActive: { backgroundColor: '#7FD86C', borderColor: '#A5E496', borderBottomColor: '#46A835' },
  limitBtnInactive: { backgroundColor: '#FFFFFF', borderColor: '#F3EEFB', borderBottomColor: '#E2D6F0' },
  limitText: { fontSize: 16, fontWeight: '900' },
  limitTextActive: { color: '#1F5A14' },
  limitTextInactive: {
    color: '#5F5A8E',
  },
  resetBtn: { backgroundColor: '#FFE3DE', borderRadius: 22, minHeight: 52, justifyContent: 'center', alignItems: 'center', borderTopWidth: 2, borderColor: '#FFF1EE', borderBottomWidth: 5, borderBottomColor: '#F2A497' },
  resetBtnText: { color: '#B4321F', fontSize: 16, fontWeight: '900' },
  sessionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sessionBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 11, paddingVertical: 5, borderRadius: 20, gap: 6, borderTopWidth: 1.5, borderBottomWidth: 4 },
  sessionBadgeActive: { backgroundColor: '#A5E496', borderColor: '#D3F2CB', borderBottomColor: '#46A835' },
  sessionBadgeGuest: { backgroundColor: '#FFDE80', borderColor: '#FFEDB8', borderBottomColor: '#D49F00' },
  sessionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  sessionDotActive: { backgroundColor: '#2F8A22' },
  sessionDotGuest: { backgroundColor: '#B36B00' },
  sessionBadgeText: {
    fontSize: 15,
    fontWeight: '900',
  },
  sessionBadgeTextActive: { color: '#1F5A14' },
  sessionBadgeTextGuest: { color: '#6B3B00' },
  sessionMetaBox: { backgroundColor: '#EDFBE8', borderRadius: 18, padding: 12, marginTop: 4, marginBottom: 12, borderWidth: 2, borderColor: '#FFFFFF', gap: 4, borderBottomWidth: 4, borderBottomColor: '#B5E3A7' },
  sessionMetaText: {
    fontSize: 15,
    color: '#3D3870',
  },
  sessionMetaSub: {
    fontSize: 15,
    color: '#5F5A8E',
  },
  sessionMetaBoxGuest: { backgroundColor: '#FFF4E2', borderRadius: 18, padding: 12, marginTop: 4, marginBottom: 12, borderWidth: 2, borderColor: '#FFFFFF', gap: 4, borderBottomWidth: 4, borderBottomColor: '#F0DDBD' },
  sessionMetaTextGuest: { fontSize: 16, fontWeight: '900', color: '#7A4A00', marginBottom: 2 },
  sessionMetaSubGuest: { fontSize: 15, color: '#6B4A1E', lineHeight: 21, fontWeight: '700' },
  testVoiceBtn: { backgroundColor: '#FF8DB0', borderTopWidth: 2, borderColor: '#FFB1C9', borderRadius: 22, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 5, borderBottomColor: '#D95C86' },
  testVoiceBtnText: { fontSize: 16, fontWeight: '900', color: '#FFFFFF' },
  speedRow: {
    flexDirection: 'row',
    gap: 8,
  },
  speedBtn: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 18, paddingVertical: 11, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#F3EEFB', borderBottomWidth: 5, borderBottomColor: '#E2D6F0' },
  speedBtnSelected: { backgroundColor: '#5CC6FF', borderColor: '#8ED7FF', borderBottomColor: '#2D93D6' },
  speedBtnText: { fontSize: 15, fontWeight: '900', color: '#5F5A8E' },
  speedBtnTextSelected: {
    color: '#0B4A75',
    fontWeight: '900',
  },
  deleteAccountBtn: { marginTop: 10, backgroundColor: '#FF7563', borderRadius: 22, minHeight: 52, justifyContent: 'center', alignItems: 'center', borderTopWidth: 2, borderColor: '#FF9F91', borderBottomWidth: 5, borderBottomColor: '#CF4232' },
  deleteAccountBtnText: { fontSize: 16, fontWeight: '900', color: '#FFFFFF' },
  privacyLinkBtn: { backgroundColor: '#5CC6FF', borderRadius: 22, minHeight: 52, justifyContent: 'center', alignItems: 'center', borderTopWidth: 2, borderColor: '#8ED7FF', borderBottomWidth: 5, borderBottomColor: '#2D93D6' },
  privacyLinkBtnText: { fontSize: 16, fontWeight: '900', color: '#0B4A75' },
  deleteModalBackdrop: { ...clayModal.overlay },
  deleteModalCard: { ...clayModal.card, width: '100%', maxWidth: 420, padding: 22, gap: 14 },
  deleteModalTitle: { fontSize: 22, fontWeight: '900', color: '#B4321F', textAlign: 'center' },
  deleteModalDesc: { fontSize: 16, lineHeight: 23, fontWeight: '700', color: '#5F5A8E', textAlign: 'center' },
  deleteErrorBox: { backgroundColor: '#FFE3DE', borderRadius: 18, padding: 12, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 4, borderBottomColor: '#F2A497' },
  deleteErrorText: { fontSize: 15, fontWeight: '800', color: '#B4321F', textAlign: 'center' },
  deletePasswordInput: { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#EEE6FA', borderBottomWidth: 5, borderBottomColor: '#DCCFEF', borderRadius: 20, paddingHorizontal: 16, minHeight: 56, fontSize: 17, fontWeight: '700', color: '#2B2757' },
  deleteModalActions: { flexDirection: 'row', gap: 12, marginTop: 6 },
  deleteCancelBtn: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 22, minHeight: 54, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#F3EEFB', borderBottomWidth: 6, borderBottomColor: '#DCCFEF' },
  deleteCancelBtnText: { fontSize: 16, fontWeight: '900', color: '#2B2757' },
  deleteConfirmBtn: { flex: 1, backgroundColor: '#FF7563', borderRadius: 22, minHeight: 54, alignItems: 'center', justifyContent: 'center', borderTopWidth: 2, borderTopColor: '#FF9F91', borderBottomWidth: 6, borderBottomColor: '#CF4232' },
  deleteConfirmBtnText: { fontSize: 16, fontWeight: '900', color: '#FFFFFF' },
  changePwBtn: { backgroundColor: '#5CC6FF', borderTopWidth: 2, borderColor: '#8ED7FF', borderRadius: 22, minHeight: 52, justifyContent: 'center', alignItems: 'center', borderBottomWidth: 5, borderBottomColor: '#2D93D6' },
  changePwBtnText: { fontSize: 16, fontWeight: '900', color: '#0B4A75' },
  logoutAllBtn: { backgroundColor: '#FFE3DE', borderTopWidth: 2, borderColor: '#FFF1EE', borderRadius: 22, minHeight: 52, justifyContent: 'center', alignItems: 'center', borderBottomWidth: 5, borderBottomColor: '#F2A497' },
  logoutAllBtnText: { fontSize: 16, fontWeight: '900', color: '#B4321F' },
  changePwModalTitle: { fontSize: 22, fontWeight: '900', color: '#2B2757', textAlign: 'center' },
  changePwConfirmBtn: { flex: 1, backgroundColor: '#7FD86C', borderRadius: 22, minHeight: 54, alignItems: 'center', justifyContent: 'center', borderTopWidth: 2, borderTopColor: '#A5E496', borderBottomWidth: 6, borderBottomColor: '#46A835' },
  sectionOuter: { marginBottom: 14 },
  sectionFace: { padding: 18 },
  sectionTitleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  sectionEmoji: { fontSize: 20 },
});
