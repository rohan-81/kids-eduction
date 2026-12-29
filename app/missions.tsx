import React, { useState, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { spacing, radii, shadows } from '../src/theme/spacing';
import { Header } from '../src/components/Header';
import { useApp } from '../src/context/AppContext';
import { soundEffects } from '../src/services/soundEffects';
import { getTodayDateKey } from '../src/services/storageService';
import { getScopedStorageKey } from '../src/utils/dailyLocks';
import { getDailyMissionActivity, type DailyMissionActivity } from '../src/utils/dailyMissionTracker';
import { Glyph, KidModal } from '../src/components/fun';
import { ClayButton } from '../src/components/clay';
import { kidTones, kidPalette } from '../src/theme/kidTheme';
import { formatNumberDigits } from '../src/utils/languageData';
import { GoldCoinIcon, GoldCoinStack, CoinLabel } from '../src/components/common/GoldCoinIcon';
import * as Art from '../src/components/art3d/Art3D';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import type { AppRoute } from '../src/utils/navigationHelper';
import { REWARD_ART } from '../src/utils/imageHelper';

/** Mission / reward emoji ids -> 3D vector art (no raw emoji on screen). */
const MISSION_ART: Record<string, React.FC<{ size?: number }>> = {
  '✖️': Art.TimesArt,
  '🎮': Art.GamepadArt,
  '🌱': Art.SproutArt,
  '✍️': Art.PencilArt,
  '💧': Art.DropArt,
  '⭐': Art.StarArt,
};

/** Daily Missions treasure chest reward (single source for the grant and the popup). */
const CHEST_REWARD = { coins: 50, water: 5, stars: 3 };
const MISSIONS_TO_UNLOCK = 2;
const MISSION_COLORS = [
  { fill: '#DDF3FF', edge: '#5CC6FF', ink: '#0B4A75', btn: '#2D93D6', btnLip: '#1F6FA8' },
  { fill: '#FFE1EA', edge: '#FF8DB0', ink: '#7A1840', btn: '#F57FA3', btnLip: '#D95C86' },
  { fill: '#E3F7DE', edge: '#7FD86C', ink: '#1F5A14', btn: '#46A835', btnLip: '#2F7F22' },
  { fill: '#FFEBCB', edge: '#FFB547', ink: '#6B3300', btn: '#D98318', btnLip: '#A85F08' },
];

interface MissionItem {
  id: string;
  icon: string;
  titleGu: string;
  titleHi: string;
  titleEn: string;
  target: number;
  current: number;
  rewardCoins: number;
  route: AppRoute;
}

export default function MissionsScreen() {
  const router = useRouter();
  const wide = useWindowDimensions().width >= 760;
  const { progress, claimMissionRewards, claimMissionChest, speak, language, currentUser, activeProfileId } = useApp();
  const activeLang = language || 'en';

  const today = getTodayDateKey();
  const [dailyActivity, setDailyActivity] = useState<DailyMissionActivity>({
    ghadiya: false,
    game: false,
    garden: false,
    tracing: false,
  });

  React.useEffect(() => {
    let active = true;
    void getDailyMissionActivity(today).then((act) => {
      if (active) setDailyActivity(act);
    });
    return () => {
      active = false;
    };
  }, [today, currentUser?.id, activeProfileId, progress.completedLessons.length, progress.gameStats, progress.water]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void getDailyMissionActivity(today).then((act) => {
        if (active) setDailyActivity(act);
      });
      return () => {
        active = false;
      };
    }, [today])
  );

  const missions = useMemo<MissionItem[]>(() => [
    {
      id: 'm-1',
      icon: '✖️',
      titleGu: '૧ ઘડિયો પૂરો સાંભળો',
      titleHi: '१ पहाड़ा पूरा सुनें',
      titleEn: 'Listen to 1 full math table',
      target: 1,
      current: dailyActivity.ghadiya ? 1 : 0,
      rewardCoins: 15,
      route: '/lessons?categoryId=ghadiya',
    },
    {
      id: 'm-2',
      icon: '🎮',
      titleGu: 'કોઈપણ ૧ રમત રમો',
      titleHi: 'कोई भी १ खेल खेलें',
      titleEn: 'Play 1 learning game',
      target: 1,
      current: dailyActivity.game ? 1 : 0,
      rewardCoins: 15,
      route: '/games',
    },
    {
      id: 'm-3',
      icon: '🌱',
      titleGu: 'બગીચામાં છોડને પાણી આપો',
      titleHi: 'बगीचे में पौधों को पानी दें',
      titleEn: 'Water plants in garden',
      target: 1,
      current: dailyActivity.garden ? 1 : 0,
      rewardCoins: 20,
      route: '/garden',
    },
    {
      id: 'm-4',
      icon: '✍️',
      titleGu: 'અક્ષર ટ્રેસિંગ પ્રેક્ટિસ કરો',
      titleHi: 'अक्षर ट्रेसिंग का अभ्यास करें',
      titleEn: 'Practice letter tracing',
      target: 1,
      current: dailyActivity.tracing ? 1 : 0,
      rewardCoins: 10,
      route: '/drawing',
    },
  ], [dailyActivity]);

  // Persisted per day (was local state, so leaving and re-entering the screen let the
  // chest be opened again for another +50 coins).
  const chestOpened = progress.lastMissionChestDate === today;
  const [chestModal, setChestModal] = useState(false);
  const chestBusyRef = useRef(false);

  React.useEffect(() => {
    const rewards = missions
      .filter(mission => mission.current >= mission.target)
      .map(mission => ({ id: mission.id, coins: mission.rewardCoins }));
    if (!rewards.length) return;
    const legacyKey = getScopedStorageKey('@kidszone_mission_rewards', today);
    let active = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const claim = () => {
      if (!active || getTodayDateKey() !== today) return;
      void claimMissionRewards(today, rewards, legacyKey).catch(() => {
        if (active) retry = setTimeout(claim, 20000);
      });
    };
    claim();
    return () => {
      active = false;
      clearTimeout(retry);
    };
  }, [missions, today, currentUser?.id, activeProfileId, claimMissionRewards]);

  const completedCount = missions.filter((m) => m.current >= m.target).length;
  const canOpenChest = completedCount >= MISSIONS_TO_UNLOCK;

  const handleOpenChest = async () => {
    if (chestOpened || chestBusyRef.current) return;
    if (!canOpenChest) {
      speak(
        activeLang === 'en'
          ? 'Complete at least 2 missions first!'
          : activeLang === 'hi'
          ? 'पहले कम से कम २ मिशन पूरे करें!'
          : 'પહેલાં ઓછામાં ઓછા ૨ મિશન પૂરા કરો!',
        activeLang
      );
      return;
    }

    chestBusyRef.current = true;
    try {
      if (!(await claimMissionChest(today, CHEST_REWARD))) return;
      soundEffects.playTadaaa();
      setChestModal(true);
      speak(
        activeLang === 'en'
          ? 'Woohoo! Secret treasure chest opened! You earned 50 coins!'
          : activeLang === 'hi'
          ? 'वाह! जादुई संदूक खुल गया! आपको ५० सिक्के मिले!'
          : 'અરે વાહ! સરપ્રાઈઝ તિજોરી ખુલી ગઈ! તમને ૫૦ સિક્કા મળ્યા!',
        activeLang
      );
    } catch {
      speak(activeLang === 'gu' ? 'ફરીથી પ્રયત્ન કરો.' : activeLang === 'hi' ? 'फिर से कोशिश करें।' : 'Please try again.', activeLang);
    } finally {
      chestBusyRef.current = false;
    }
  };

  const getMissionTitle = (m: MissionItem) => {
    if (activeLang === 'hi') return m.titleHi;
    if (activeLang === 'en') return m.titleEn;
    return m.titleGu;
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="missionsBgGrad" />
      <View style={styles.header}><Header
        title={
          activeLang === 'en'
            ? 'Daily Missions'
            : activeLang === 'hi'
            ? 'दैनिक मिशन'
            : 'દૈનિક મિશન્સ'
        }
        showBack={true}
        backHref="/home"
      /></View>

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Surprise Treasure Chest Hero Card */}
        <View style={[styles.chestHeroCard, wide && styles.chestHeroWide, shadows.card]}>
          <View style={[styles.chestArt, wide && styles.chestArtWide]} pointerEvents="none">
            <View style={styles.chestHalo} />
            <Image source={REWARD_ART.gift} style={styles.gift} contentFit="contain" />
            <View style={styles.chestKey}>
              {canOpenChest || chestOpened ? <Art.StarArt size={50} /> : <Art.KeyArt size={50} />}
            </View>
          </View>
          <View style={[styles.chestCopy, wide && styles.chestCopyWide]}>
            <Text accessibilityRole="header" style={[styles.chestTitle, wide && styles.chestTitleWide]}>
              {chestOpened
                ? (activeLang === 'en' ? 'Treasure Chest Opened!' : activeLang === 'hi' ? 'जादुई संदूक खुल गया!' : 'તિજોરી ખૂલી ગઈ!')
                : canOpenChest
                ? (activeLang === 'en' ? 'Ready to Open Chest!' : activeLang === 'hi' ? 'संदूक खोलने के लिए तैयार!' : 'તિજોરી ખોલવા માટે તૈયાર!')
                : (activeLang === 'en' ? 'Magic Treasure Chest' : activeLang === 'hi' ? 'जादुई गुप्त संदूक' : 'જાદુઈ સરપ્રાઈઝ તિજોરી')}
            </Text>
            <Text style={styles.chestSubtitle}>
              {chestOpened
                ? (activeLang === 'en'
                    ? "You unlocked today's big treasure!"
                    : activeLang === 'hi'
                    ? 'आपने आज का बड़ा खजाना पा लिया है!'
                    : 'તમે આજનો મોટો ખજાનો મેળવી લીધો છે!')
                : canOpenChest
                ? (activeLang === 'en'
                    ? 'Congratulations! Tap to open the chest!'
                    : activeLang === 'hi'
                    ? 'बधाई हो! संदूक खोलने के लिए टैप करें!'
                    : 'અભિનંદન! તિજોરી ખોલવા માટે ટેપ કરો!')
                : (activeLang === 'en'
                    ? 'Complete 2 missions to unlock the mystery treasure!'
                    : activeLang === 'hi'
                    ? '२ मिशन पूरे करें और रहस्यमयी खजाना खोलें!'
                    : '૨ મિશન્સ પૂરા કરો અને અંદર રહેલો ખજાનો અનલોક કરો!')}
            </Text>

            <View style={styles.unlockProgress}
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: MISSIONS_TO_UNLOCK, now: Math.min(completedCount, MISSIONS_TO_UNLOCK) }}>
              {Array.from({ length: MISSIONS_TO_UNLOCK }, (_, index) => (
                <View key={index} style={[styles.unlockSegment, (chestOpened || completedCount > index) && styles.unlockSegmentFilled]} />
              ))}
              <Text style={styles.unlockCount}>{formatNumberDigits(Math.min(completedCount, MISSIONS_TO_UNLOCK), activeLang)}/{formatNumberDigits(MISSIONS_TO_UNLOCK, activeLang)}</Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              style={[
                styles.openChestBtn,
                !canOpenChest && !chestOpened && styles.openChestBtnDisabled,
                chestOpened && styles.openChestBtnCompleted,
              ]}
              onPress={handleOpenChest}
              disabled={chestOpened || !canOpenChest}
              activeOpacity={0.8}
            >
              <Glyph name={chestOpened ? 'check' : canOpenChest ? 'sparkle' : 'lock'} size={18}
                color={!canOpenChest && !chestOpened ? '#F9E3A3' : '#502C17'} strokeWidth={2.3} />
              <Text style={[styles.openChestBtnText, !canOpenChest && !chestOpened && styles.openChestBtnTextLocked]}>
                {chestOpened
                  ? (activeLang === 'en' ? 'Treasure Claimed (+50 coins)' : activeLang === 'hi' ? 'खजाना मिला (+५० सिक्के)' : 'ખજાનો મેળવી લીધો (+૫૦ સિક્કા)')
                  : canOpenChest
                  ? (activeLang === 'en' ? 'Open Chest!' : activeLang === 'hi' ? 'संदूक खोलें!' : 'તિજોરી ખોલો!')
                  : (activeLang === 'en' ? 'Still Locked' : activeLang === 'hi' ? 'अभी बंद है' : 'હજી લોક છે')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Progress Tracker */}
        <View style={styles.progressHeader}>
          <Text style={styles.progressTitle}>
            {activeLang === 'en'
              ? "Today's Missions:"
              : activeLang === 'hi'
              ? 'आज के मिशन:'
              : 'આજના મિશન્સ:'}
          </Text>
          <Text style={styles.progressCounter}>
            {activeLang === 'en'
              ? `${completedCount}/${missions.length} Done`
              : activeLang === 'hi'
              ? `${formatNumberDigits(completedCount, 'hi')}/${formatNumberDigits(missions.length, 'hi')} पूर्ण`
              : `${formatNumberDigits(completedCount, 'gu')}/${formatNumberDigits(missions.length, 'gu')} પૂર્ણ`}
          </Text>
        </View>

        {/* Missions List */}
        <View style={[styles.missionsList, wide && styles.missionsGrid]}>
          {missions.map((m, index) => {
            const isDone = m.current >= m.target;
            const tone = MISSION_COLORS[index % MISSION_COLORS.length];

            return (
              <View key={m.id} style={[styles.missionCard, wide && styles.missionCardWide,
                { backgroundColor: '#FFFFFF', borderBottomColor: tone.edge }, isDone && styles.missionCardDone]}>
                <View style={styles.missionLeftCol}>
                  <View style={[styles.missionIcon, { backgroundColor: isDone ? '#ECFBE6' : tone.fill }]}>{React.createElement(MISSION_ART[m.icon] ?? Art.StarArt, { size: 44 })}</View>
                  <View style={styles.missionTexts}>
                    <Text style={[styles.missionCardTitle, { color: '#2B2757' }]}>
                      {getMissionTitle(m)}
                    </Text>
                    <CoinLabel size={16} iconAfter textStyle={styles.missionRewardText}>
                      {activeLang === 'en'
                        ? `Reward: +${m.rewardCoins}`
                        : activeLang === 'hi'
                        ? `इनाम: +${formatNumberDigits(m.rewardCoins, 'hi')}`
                        : `ઇનામ: +${formatNumberDigits(m.rewardCoins, 'gu')}`}
                    </CoinLabel>
                  </View>
                </View>

                {isDone ? (
                  <View style={styles.doneBadge}>
                    <Glyph name="check" size={15} color="#FFFFFF" strokeWidth={2.5} />
                    <Text style={styles.doneText}>
                      {activeLang === 'en' ? 'Done' : activeLang === 'gu' ? 'પૂર્ણ' : 'पूर्ण'}
                    </Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={getMissionTitle(m)}
                    style={[styles.goBtn, { backgroundColor: tone.btn, borderBottomColor: tone.btnLip }]}
                    onPress={() => router.push(m.route)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.goBtnText}>
                      {activeLang === 'en' ? 'Start' : activeLang === 'hi' ? 'शुरू करें' : 'શરૂ કરો'}
                    </Text>
                    <Glyph name="next" size={15} strokeWidth={2.5} />
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Chest celebration modal */}
      <KidModal
        visible={chestModal}
        onClose={() => setChestModal(false)}
        emblemIcon={<GoldCoinStack size={30} />}
        tone="sun"
        sparkles
        title={activeLang === 'en' ? 'Secret Chest Opened!' : activeLang === 'hi' ? 'जादुई संदूक खुला!' : 'જાદુઈ તિજોરી ખૂલી!'}
        subtitle={
          activeLang === 'en'
            ? "You completed today's missions with flying colors!"
            : activeLang === 'hi'
            ? 'आपने आज के मिशन बहुत अच्छे से पूरे किए!'
            : 'તમે આજના મિશન્સ ખૂબ સરસ રીતે પૂરા કર્યા!'
        }
      >
        <View style={styles.chestTokens}>
          {[
            { emoji: 'coin', n: CHEST_REWARD.coins, label: activeLang === 'en' ? 'Coins' : activeLang === 'hi' ? 'सिक्के' : 'સિક્કા', tone: kidTones.sun },
            { emoji: '💧', n: CHEST_REWARD.water, label: activeLang === 'en' ? 'Water' : activeLang === 'hi' ? 'पानी' : 'પાણી', tone: kidTones.sky },
            { emoji: '⭐', n: CHEST_REWARD.stars, label: activeLang === 'en' ? 'Stars' : activeLang === 'hi' ? 'सितारे' : 'તારા', tone: kidTones.lavender },
          ].map((r) => (
            <View key={r.emoji} style={[styles.chestToken, { backgroundColor: '#FFFFFF', borderTopColor: '#FFFFFF', borderBottomColor: r.tone.fill }]}>
              {r.emoji === 'coin' ? <GoldCoinIcon size={34} /> : React.createElement(MISSION_ART[r.emoji] ?? Art.StarArt, { size: 38 })}
              <Text style={[styles.chestTokenValue, { color: '#2B2757' }]}>+{formatNumberDigits(r.n, activeLang)}</Text>
              <Text style={styles.chestTokenLabel}>{r.label}</Text>
            </View>
          ))}
        </View>
        <ClayButton
          tone="sun"
          size="lg"
          style={{ width: '100%' }}
          onPress={() => setChestModal(false)}
          title={activeLang === 'en' ? 'Collect Treasure!' : activeLang === 'hi' ? 'खजाना प्राप्त करें!' : 'ખજાનો સ્વીકારો!'}
        />
      </KidModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: { width: '100%', maxWidth: 1080, alignSelf: 'center' },
  container: {
    width: '100%', maxWidth: 1080, alignSelf: 'center',
    paddingHorizontal: 14, paddingBottom: 34,
  },
  chestTokens: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  chestToken: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 22,
    borderTopWidth: 2,
    borderBottomWidth: 6,
  },
  chestTokenValue: {
    fontSize: 20,
    fontWeight: '900',
  },
  chestTokenLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: kidPalette.inkMuted,
  },
  chestHeroCard: {
    backgroundColor: '#5CC6FF',
    borderRadius: 32,
    padding: 17,
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 2,
    borderTopColor: '#8ED7FF',
    borderBottomWidth: 9,
    borderBottomColor: '#2D93D6',
    marginBottom: 22,
    shadowColor: '#32235A',
    shadowOffset: { width: 4, height: 14 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 6,
  },
  chestHeroWide: { flexDirection: 'row', minHeight: 244, padding: 24, gap: 34 },
  chestArt: { width: 144, height: 116, justifyContent: 'center', alignItems: 'center' },
  chestArtWide: { width: 229, height: 200 },
  chestHalo: { position: 'absolute', width: '82%', aspectRatio: 1, borderRadius: 130, borderWidth: 3, borderColor: 'rgba(255,255,255,0.7)', backgroundColor: 'rgba(255,255,255,0.28)' },
  gift: { width: '89%', height: '100%' },
  chestKey: { position: 'absolute', bottom: 0, right: 0, padding: 1, borderRadius: 30, backgroundColor: '#FFE7AA' },
  chestCopy: { alignItems: 'center', gap: 10, minWidth: 0, alignSelf: 'stretch' },
  chestCopyWide: { flex: 1, alignSelf: 'center', alignItems: 'flex-start' },
  chestTitle: {
    fontSize: 25,
    fontWeight: '900',
    color: '#FFFFFF',
    textShadowColor: '#2D93D6',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 1,
  },
  chestTitleWide: { fontSize: 34 },
  chestSubtitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  unlockProgress: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  unlockSegment: { width: 48, height: 14, borderRadius: 7, backgroundColor: 'rgba(255,255,255,0.55)', borderBottomWidth: 3, borderBottomColor: 'rgba(11,74,117,0.18)' },
  unlockSegmentFilled: { backgroundColor: '#FFD84A' },
  unlockCount: { fontSize: 15, color: '#FFFFFF', fontWeight: '800' },
  openChestBtn: {
    backgroundColor: '#FFD84A',
    paddingHorizontal: 16,
    paddingVertical: 7,
    minHeight: 48,
    borderRadius: 22,
    borderTopWidth: 2,
    borderTopColor: '#FFE88A',
    borderBottomWidth: 5,
    borderBottomColor: '#D9A000',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  openChestBtnDisabled: {
    backgroundColor: '#FFFFFF',
    borderTopColor: '#FFFFFF',
    borderBottomColor: '#B9DDF5',
  },
  openChestBtnCompleted: {
    backgroundColor: '#A5E496',
    borderTopColor: '#C9F0BF',
    borderBottomColor: '#46A835',
  },
  openChestBtnText: {
    color: '#6B3300',
    fontSize: 17,
    fontWeight: '900',
  },
  openChestBtnTextLocked: { color: '#0B4A75' },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  progressTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#2B2757',
  },
  progressCounter: {
    fontSize: 15,
    fontWeight: '900',
    color: '#1F5A14',
    backgroundColor: '#A5E496',
    borderRadius: 18,
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  missionsList: {
    gap: 12,
  },
  missionsGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  missionCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 26,
    padding: 12,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 7,
    minHeight: 86,
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  missionCardWide: { flexBasis: '47%', flexGrow: 1, minHeight: 105, padding: 15 },
  missionCardDone: {
    backgroundColor: '#F4FDF0',
    borderBottomColor: '#46A835',
  },
  missionLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  missionIcon: {
    width: 56,
    height: 56,
    flexShrink: 0,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(43,39,87,0.1)',
  },
  missionTexts: {
    flex: 1,
    minWidth: 0,
  },
  missionCardTitle: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '900',
  },
  missionRewardText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#77430A',
    marginTop: 2,
  },
  doneBadge: {
    backgroundColor: '#7FD86C',
    borderTopWidth: 2,
    borderTopColor: '#A5E496',
    borderBottomWidth: 4,
    borderBottomColor: '#46A835',
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.full,
    flexShrink: 0,
  },
  doneText: {
    color: '#1F5A14',
    fontSize: 15,
    fontWeight: '900',
  },
  goBtn: {
    paddingHorizontal: 12,
    minHeight: 46,
    borderRadius: 20,
    borderBottomWidth: 5,
    flexShrink: 0,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
  },
  goBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
});
