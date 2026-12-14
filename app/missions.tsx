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
  { fill: '#E6F6FF', edge: '#A9D8F1', ink: '#164D75' },
  { fill: '#F2E9FF', edge: '#D9BFF4', ink: '#5D328A' },
  { fill: '#E6F8EC', edge: '#AFE0C2', ink: '#235D46' },
  { fill: '#FFF0D9', edge: '#F3CD94', ink: '#764610' },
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
                { backgroundColor: tone.fill, borderColor: tone.edge }, isDone && styles.missionCardDone]}>
                <View style={styles.missionLeftCol}>
                  <View style={styles.missionIcon}>{React.createElement(MISSION_ART[m.icon] ?? Art.StarArt, { size: 44 })}</View>
                  <View style={styles.missionTexts}>
                    <Text style={[styles.missionCardTitle, { color: tone.ink }]}>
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
                    style={[styles.goBtn, { backgroundColor: tone.ink }]}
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
            <View key={r.emoji} style={[styles.chestToken, { backgroundColor: r.tone.tint, borderColor: r.tone.tintBorder, borderBottomColor: r.tone.fill }]}>
              {r.emoji === 'coin' ? <GoldCoinIcon size={34} /> : React.createElement(MISSION_ART[r.emoji] ?? Art.StarArt, { size: 38 })}
              <Text style={[styles.chestTokenValue, { color: r.tone.text }]}>+{formatNumberDigits(r.n, activeLang)}</Text>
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
    borderRadius: 20,
    borderWidth: 2,
    borderBottomWidth: 6,
  },
  chestTokenValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  chestTokenLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: kidPalette.inkMuted,
  },
  chestHeroCard: {
    backgroundColor: '#352055',
    borderRadius: 30,
    padding: 17,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#684594',
    marginBottom: 22,
  },
  chestHeroWide: { flexDirection: 'row', minHeight: 244, padding: 24, gap: 34 },
  chestArt: { width: 144, height: 116, justifyContent: 'center', alignItems: 'center' },
  chestArtWide: { width: 229, height: 200 },
  chestHalo: { position: 'absolute', width: '82%', aspectRatio: 1, borderRadius: 130, borderWidth: 1, borderColor: '#9472BB', backgroundColor: '#56347C' },
  gift: { width: '89%', height: '100%' },
  chestKey: { position: 'absolute', bottom: 0, right: 0, padding: 1, borderRadius: 30, backgroundColor: '#FFE7AA' },
  chestCopy: { alignItems: 'center', gap: 10, minWidth: 0, alignSelf: 'stretch' },
  chestCopyWide: { flex: 1, alignSelf: 'center', alignItems: 'flex-start' },
  chestTitle: {
    fontSize: 25,
    fontWeight: '900',
    color: '#FFF7E3',
  },
  chestTitleWide: { fontSize: 34 },
  chestSubtitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F2E6FF',
  },
  unlockProgress: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  unlockSegment: { width: 48, height: 8, borderRadius: 5, backgroundColor: '#6A498D' },
  unlockSegmentFilled: { backgroundColor: '#F6CF65' },
  unlockCount: { fontSize: 13, color: '#FFFFFF', fontWeight: '800' },
  openChestBtn: {
    backgroundColor: '#FFD778',
    paddingHorizontal: 13,
    paddingVertical: 7,
    minHeight: 44,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  openChestBtnDisabled: {
    backgroundColor: '#533572',
  },
  openChestBtnCompleted: {
    backgroundColor: '#B5EACB',
  },
  openChestBtnText: {
    color: '#451A03',
    fontSize: 16,
    fontWeight: '800',
  },
  openChestBtnTextLocked: { color: '#FFF1D6' },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  progressTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#352055',
  },
  progressCounter: {
    fontSize: 14,
    fontWeight: '700',
    color: '#255D46',
    backgroundColor: '#DFF5E8',
    borderRadius: 14,
    paddingHorizontal: 10,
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
    borderRadius: 23,
    padding: 12,
    borderWidth: 1,
    borderBottomWidth: 4,
    minHeight: 83,
  },
  missionCardWide: { flexBasis: '47%', flexGrow: 1, minHeight: 105, padding: 15 },
  missionCardDone: {
    backgroundColor: '#EAFAF1',
    borderColor: '#A9DFBF',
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
    width: 53,
    height: 53,
    flexShrink: 0,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 15,
    backgroundColor: '#FFFFFFC9',
  },
  missionTexts: {
    flex: 1,
    minWidth: 0,
  },
  missionCardTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  missionRewardText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#77430A',
    marginTop: 2,
  },
  doneBadge: {
    backgroundColor: '#236C4B',
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.full,
    flexShrink: 0,
  },
  doneText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  goBtn: {
    paddingHorizontal: 9,
    minHeight: 43,
    borderRadius: 13,
    flexShrink: 0,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
  },
  goBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});
