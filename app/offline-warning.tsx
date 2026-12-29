import React, { useRef, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { GuestNameModal } from '../src/components/common/GuestNameModal';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import {
  CloudEntrance,
  CloudFloat,
  CloudIcon,
  CloudPressable,
  CloudText,
  GhostButton,
  GlassCard,
  PeachButton,
  type CloudIconName,
} from '../src/components/cloud';
import { cloudColors, cloudShadow, cloudSpace } from '../src/theme/cloudTheme';
import { soundEffects } from '../src/services/soundEffects';
import { checkInternetAvailable } from '../src/utils/networkCheck';
import { AgeGroup } from '../src/types';

/** Line icon + tile colours for the four offline notes (same order as `points`). */
const POINT_ICONS: { icon: CloudIconName; bg: string; fg: string }[] = [
  { icon: 'sparkle', bg: '#DAF3E8', fg: '#2FA571' },
  { icon: 'games', bg: '#FFF0C7', fg: '#D99A00' },
  { icon: 'refresh', bg: '#FFE1E7', fg: cloudColors.heart },
  { icon: 'user', bg: '#ECE9FE', fg: cloudColors.indigo },
];

export default function OfflineWarningScreen() {
  const router = useRouter();
  const { language, setLanguage, continueAsGuest, isGuest } = useApp();

  const retryInFlight = useRef(false);
  const [checkingNet, setCheckingNet] = useState(false);
  const [stillOfflineMsg, setStillOfflineMsg] = useState(false);
  const [showGuestModal, setShowGuestModal] = useState(false);

  const cycleLanguage = () => {
    soundEffects.playBubblePop();
    const next = language === 'gu' ? 'en' : language === 'en' ? 'hi' : 'gu';
    setLanguage(next);
  };

  const handleEnterOfflineMode = async () => {
    soundEffects.playBubblePop();
    if (isGuest) {
      router.replace('/home');
      return;
    }
    setShowGuestModal(true);
  };

  const handleConfirmGuest = async (childName: string, selectedAge: AgeGroup, avatar: string) => {
    setShowGuestModal(false);
    await continueAsGuest(childName, selectedAge, avatar, true);
    router.replace('/home');
  };

  const handleRetryInternet = async () => {
    if (retryInFlight.current) return;
    retryInFlight.current = true;
    soundEffects.playBubblePop();
    setCheckingNet(true);
    setStillOfflineMsg(false);
    try {
      if (await checkInternetAvailable(3500)) {
        router.replace('/login');
      } else {
        setStillOfflineMsg(true);
      }
    } catch {
      setStillOfflineMsg(true);
    } finally {
      retryInFlight.current = false;
      setCheckingNet(false);
    }
  };

  const points =
    language === 'gu'
      ? [
          {
            icon: '✨',
            bg: '#DCFCE7',
            title: 'બધા 3D ચિત્રો, અવાજ અને વાર્તાઓ ચાલશે',
            desc: 'ડાઉનલોડ કરેલા બધા નવા 3D પાઠ, પ્રાણીઓના અવાજ, વાર્તાઓ અને કવિતાઓ ઇન્ટરનેટ વગર ચાલશે.',
          },
          {
            icon: '🎮',
            bg: '#FEF3C7',
            title: 'રોજની 5 ગેમ્સની મર્યાદા',
            desc: 'Offline Mode માં બાળક દરરોજ વધુમાં વધુ 5 ગેમ્સ રમી શકશે.',
          },
          {
            icon: '☁️',
            bg: '#FEE2E2',
            title: 'Cloud Sync અને બેકઅપ બંધ રહેશે',
            desc: 'તમારા સ્ટાર્સ, સિક્કા અને પ્રોગ્રેસ ફક્ત આ ફોનમાં જ સેવ થશે; બીજા ડિવાઇસમાં સિંક નહીં થાય.',
          },
          {
            icon: '👨‍👩‍👧',
            bg: '#EEE6FA',
            title: 'Parent Login અને નવા અપડેટ્સ નહીં મળે',
            desc: 'એકાઉન્ટ લોગિન અને નવા પાઠ/કવિતાઓ મેળવવા માટે ઇન્ટરનેટ ચાલુ કરવું પડશે.',
          },
        ]
      : language === 'hi'
      ? [
          {
            icon: '✨',
            bg: '#DCFCE7',
            title: 'सभी 3D चित्र, आवाज़ें और कहानियाँ चलेंगी',
            desc: 'डाउनलोड किए गए सभी नए 3D पाठ, जानवरों की आवाज़ें, कहानियाँ और कविताएँ बिना इंटरनेट के चलेंगी।',
          },
          {
            icon: '🎮',
            bg: '#FEF3C7',
            title: 'रोज़ाना 5 गेम्स की सीमा',
            desc: 'Offline Mode में बच्चा प्रतिदिन अधिकतम 5 गेम्स ही खेल सकेगा।',
          },
          {
            icon: '☁️',
            bg: '#FEE2E2',
            title: 'Cloud Sync और बैकअप बंद रहेगा',
            desc: 'स्टार्स, सिक्के और प्रगति केवल इसी फ़ोन में सेव होंगे; दूसरे डिवाइस पर सिंक नहीं होंगे।',
          },
          {
            icon: '👨‍👩‍👧',
            bg: '#EEE6FA',
            title: 'Parent Login और नए अपडेट नहीं मिलेंगे',
            desc: 'अकाउंट लॉगिन और नए पाठ पाने के लिए इंटरनेट चालू करना होगा।',
          },
        ]
      : [
          {
            icon: '✨',
            bg: '#DCFCE7',
            title: 'All 3D Pictures, Sounds & Stories Work!',
            desc: 'Every downloaded 3D lesson, animal sound, story & rhyme works smoothly without internet.',
          },
          {
            icon: '🎮',
            bg: '#FEF3C7',
            title: 'Daily Limit: 5 Games per Day',
            desc: 'In Offline Mode, kids can play up to 5 educational games per day.',
          },
          {
            icon: '☁️',
            bg: '#FEE2E2',
            title: 'Cloud Sync & Backup Paused',
            desc: 'Stars, coins & progress are saved only on this device and will not sync across devices.',
          },
          {
            icon: '👨‍👩‍👧',
            bg: '#EEE6FA',
            title: 'Parent Login & Updates Unavailable',
            desc: 'Connect to the internet anytime to sign in to your parent account or get new lessons.',
          },
        ];

  return (
    <SafeAreaView style={styles.safeContainer} edges={['top', 'bottom']}>
      <AppGlobalBackground id="offlineBgGrad" />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <View style={styles.offlineBadge}>
            <CloudIcon name="wifiOff" size={18} color={cloudColors.goldInk} />
            <CloudText variant="buttonSm" color={cloudColors.goldInk}>
              {language === 'gu'
                ? 'ઇન્ટરનેટ બંધ છે'
                : language === 'hi'
                ? 'इंटरनेट बंद है'
                : 'No Internet'}
            </CloudText>
          </View>

          <CloudPressable
            style={styles.langPill}
            onPress={cycleLanguage}
            accessibilityRole="button"
            hitSlop={{ top: 4, bottom: 4, left: 6, right: 6 }}
          >
            <CloudIcon name="globe" size={18} color={cloudColors.indigo} />
            <CloudText variant="buttonSm">
              {language === 'gu' ? 'ગુજરાતી' : language === 'hi' ? 'हिन्दी' : 'English'}
            </CloudText>
          </CloudPressable>
        </View>

        <CloudEntrance style={styles.hero}>
          <CloudFloat style={styles.cloudWrap}>
            <View style={styles.cloudHalo} />
            <View style={styles.cloudBump} />
            <View style={styles.cloudBody}>
              <CloudIcon name="wifiOff" size={46} color={cloudColors.indigo} />
            </View>
          </CloudFloat>

          <CloudText variant="h1" align="center" accessibilityRole="header">
            {language === 'gu'
              ? 'Offline Mode ચેતવણી'
              : language === 'hi'
              ? 'Offline Mode चेतावनी'
              : 'Offline Mode Notice'}
          </CloudText>

          <CloudText variant="body" align="center">
            {language === 'gu'
              ? 'તમે ઇન્ટરનેટ વગર આગળ વધી રહ્યા છો. Offline Mode માં નીચે મુજબની મર્યાદાઓ રહેશે:'
              : language === 'hi'
              ? 'आप बिना इंटरनेट के आगे बढ़ रहे हैं। Offline Mode में नीचे दी गई सीमाएँ रहेंगी:'
              : 'You are continuing without internet. Here is what to know about Offline Mode:'}
          </CloudText>
        </CloudEntrance>

        <GlassCard padding={8} style={styles.pointsCard}>
          {points.map((pt, idx) => {
            const look = POINT_ICONS[idx % POINT_ICONS.length];
            return (
              <View key={idx} style={[styles.pointRow, idx < points.length - 1 && styles.pointDivider]}>
                <View style={[styles.pointIconWrap, { backgroundColor: look.bg }]}>
                  <CloudIcon name={look.icon} size={20} color={look.fg} />
                </View>
                <View style={styles.pointTextCol}>
                  <CloudText variant="bodyStrong" size={16} weight="bold">
                    {pt.title}
                  </CloudText>
                  <CloudText variant="body">{pt.desc}</CloudText>
                </View>
              </View>
            );
          })}
        </GlassCard>

        {stillOfflineMsg && (
          <View style={styles.stillOffline} accessibilityRole="alert">
            <CloudIcon name="alert" size={20} color={cloudColors.heart} />
            <CloudText variant="bodyStrong" color="#C8364F" style={styles.pointTextCol}>
              {language === 'gu'
                ? 'હજુ પણ ઇન્ટરનેટ મળતું નથી — કૃપા કરીને Wi-Fi/Data ચેક કરો.'
                : language === 'hi'
                ? 'अभी भी इंटरनेट नहीं मिला — कृपया Wi-Fi/Data जाँचें।'
                : 'Still offline — please check your Wi-Fi or mobile data.'}
            </CloudText>
          </View>
        )}

        <View style={styles.actions}>
          <PeachButton
            fullWidth
            icon="play"
            onPress={handleEnterOfflineMode}
            label={
              language === 'gu'
                ? 'Offline Mode માં શરૂ કરો'
                : language === 'hi'
                ? 'Offline Mode में शुरू करें'
                : 'Offline Mode'
            }
          />

          <GhostButton
            fullWidth
            icon="refresh"
            onPress={handleRetryInternet}
            disabled={checkingNet}
            loading={checkingNet}
            label={
              checkingNet
                ? language === 'gu'
                  ? 'તપાસી રહ્યા છીએ...'
                  : language === 'hi'
                    ? 'जाँच हो रही है…'
                    : 'Checking...'
                : language === 'gu'
                ? 'ઇન્ટરનેટ ચાલુ છે? Login પર જાઓ'
                : language === 'hi'
                ? 'इंटरनेट चालू है? Login पर जाएँ'
                : 'Back Online? Go to Login'
            }
          />
        </View>
      </ScrollView>

      <GuestNameModal
        visible={showGuestModal}
        language={language}
        onConfirm={handleConfirmGuest}
        onCancel={() => setShowGuestModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: cloudColors.bgMid,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: cloudSpace.screen,
    paddingTop: 12,
    paddingBottom: 28,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    gap: 16,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: cloudColors.sun,
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: cloudColors.glassChip,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.chip,
  },
  hero: { alignItems: 'center', gap: 8, paddingTop: 6 },
  cloudWrap: { width: 170, height: 130, alignItems: 'center', justifyContent: 'flex-end', marginBottom: 6 },
  cloudHalo: {
    position: 'absolute',
    width: 170,
    height: 130,
    borderRadius: 85,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  cloudBump: {
    position: 'absolute',
    top: 14,
    left: 46,
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#F4F2FF',
  },
  cloudBody: {
    width: 150,
    height: 78,
    marginBottom: 14,
    borderRadius: 39,
    backgroundColor: '#F4F2FF',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.card,
  },
  pointsCard: { paddingHorizontal: 14 },
  pointRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingVertical: 12 },
  pointDivider: { borderBottomWidth: 1.5, borderBottomColor: cloudColors.divider },
  pointIconWrap: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  pointTextCol: {
    flex: 1,
    gap: 2,
  },
  stillOffline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: cloudColors.errorTint,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  actions: { gap: 12, marginTop: 'auto' },
});
