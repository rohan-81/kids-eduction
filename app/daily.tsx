import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';
import { DailyMysteryBox } from '../src/components/home/DailyMysteryBox';
import { DailyChallengeCard } from '../src/components/home/HomeSubjectCardsGrid';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { Header } from '../src/components/Header';
import { BottomNav } from '../src/components/BottomNav';
import { Glyph } from '../src/components/fun/KidIcons';
import { ClayPressCard } from '../src/components/home/ClayPressCard';
import { useApp } from '../src/context/AppContext';
import { dailyCopy, dailyGameTitle, dailyLoadError } from '../src/data/dailyGameContent';
import { dailyGameSubtitles, dailyUiCopy } from '../src/data/dailyBoardCopy';
import { DAILY_STREAK_STICKERS, getStickerName } from '../src/data/stickersData';
import { backendService } from '../src/services/backendService';
import { readDailyResults, readLeaveDays, redeemDailyLeaveCard, type DailyResults } from '../src/services/dailyGameStorage';
import { availableDailyGames, completedDailyWeeks, COINS_PER_DAILY_STAR, DAILY_COIN_LEDGER, dailyClock, DAILY_GAMES, eligibleLeaveDay, goldenGame, questionIndex, type DailyGame, weekStart } from '../src/utils/dailyGames';
import { getDailyFamilyStars, syncDailyResults } from '../src/services/dailyGameApi';
import { formatNumberDigits } from '../src/utils/languageData';
import { dailyGameTheme, goldenGameTheme } from '../src/theme/dailyGameTheme';
import { ICON_3D_STAR, REWARD_ART } from '../src/utils/imageHelper';
import { DailyVisual3D } from '../src/components/daily/DailyVisual3D';
import { SunArt } from '../src/components/art3d/Art3D';
import { useScreenActive } from '../src/hooks/useScreenActive';
import { useReduceMotion } from '../src/hooks/useReduceMotion';
import { clayInk, clayTones } from '../src/theme/clayTheme';

const DISPLAY_ORDER: DailyGame[] = ['scale', 'count', 'picture', 'riddle', 'story', 'map', 'festival'];
const LION_MASCOT = require('../assets/images/3d_style/avatar_3d_lion.webp');
const GLOBE_3D = require('../assets/images/3d_style/new_icon_globe.webp');
const CROWN_3D = require('../assets/images/magic/ui_crown.webp');

const extraLabels = {
  gu: { leave: 'રજા કાર્ડ વાપરો', best: 'તમારું શ્રેષ્ઠ અઠવાડિયું', sticker: 'સાપ્તાહિક સ્ટિકર મેળવો' },
  hi: { leave: 'छुट्टी कार्ड लगाओ', best: 'तुम्हारा सबसे अच्छा हफ़्ता', sticker: 'साप्ताहिक स्टिकर पाओ' },
  en: { leave: 'Use leave card', best: 'Your best week', sticker: 'Claim weekly sticker' },
};

interface FamilyResult {
  id: number | string;
  nickname: string;
  results: DailyResults;
}

function sumWeek(results: DailyResults, start: number) {
  let total = 0;
  for (let day = start; day < start + 7; day += 1) {
    total += Object.values(results[day] ?? {}).reduce((sum, stars) => sum + stars, 0);
  }
  return total;
}

const DailyCountdownClock = memo(function DailyCountdownClock({ language, compact }: { language: 'gu' | 'hi' | 'en'; compact: boolean }) {
  const [remainingSeconds, setRemainingSeconds] = useState(() => dailyClock().remainingSeconds);
  useFocusEffect(useCallback(() => {
    setRemainingSeconds(dailyClock().remainingSeconds);
    const interval = setInterval(() => setRemainingSeconds(dailyClock().remainingSeconds), 1000);
    return () => clearInterval(interval);
  }, []));
  const hours = String(Math.floor(remainingSeconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor(remainingSeconds / 60) % 60).padStart(2, '0');
  const seconds = String(remainingSeconds % 60).padStart(2, '0');
  return (
    <View style={styles.timerRow}>
      {[hours, minutes, seconds].map((part, idx) => (
        <View key={idx} style={styles.timerGroup}>
          <View style={[styles.timerBox, compact && styles.timerBoxCompact]}>
            <Text style={[styles.timerDigit, compact && styles.timerDigitCompact]}>{formatNumberDigits(part, language)}</Text>
          </View>
          {idx < 2 && <Text style={styles.timerColon}>:</Text>}
        </View>
      ))}
    </View>
  );
});

export default function DailyScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const ultraCompact = width < 340;
  const wide = width >= 680;
  const desktop = width >= 920;
  const { language, ageGroup, activeProfileId, currentUser, isLoading, progress: wallet, claimLocalCoinReward, unlockDailyStreakSticker } = useApp();
  const scope = `${currentUser?.id ?? 'guest'}:${activeProfileId}`;
  const parentId = currentUser?.id;
  const copy = dailyCopy[language];
  const ui = dailyUiCopy[language];
  const subtitles = dailyGameSubtitles[language];
  const [clock, setClock] = useState(dailyClock);
  const [progress, setProgress] = useState<{ scope: string; revision: number; results: DailyResults; leaveDays: number[] }>();
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [family, setFamily] = useState<{ parentId: typeof parentId; children: FamilyResult[] }>();
  const [cloudFamily, setCloudFamily] = useState<{ parentId: typeof parentId; children: { id: number; nickname: string; stars: number }[] }>();
  const recoveredClaims = useRef(new Set<string>());
  const prevDayRef = useRef(clock.day);
  const mascotFloat = useRef(new Animated.Value(0)).current;
  const isScreenActive = useScreenActive();
  const reduceMotion = useReduceMotion();

  useEffect(() => {
    if (prevDayRef.current !== clock.day) {
      prevDayRef.current = clock.day;
      setReload(value => value + 1);
    }
  }, [clock.day]);

  useEffect(() => {
    if (!isScreenActive || reduceMotion) {
      mascotFloat.setValue(0);
      return;
    }
    const useNative = Platform.OS !== 'web';
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(mascotFloat, { toValue: -6, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
        Animated.timing(mascotFloat, { toValue: 2, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [mascotFloat, isScreenActive, reduceMotion]);

  useFocusEffect(useCallback(() => {
    const syncDay = () => {
      const next = dailyClock();
      setClock(prev => prev.day === next.day && prev.weekday === next.weekday ? prev : next);
      return next.remainingSeconds;
    };
    const rem = syncDay();
    const midnightTimer = setTimeout(syncDay, Math.max(1000, (rem + 2) * 1000));
    return () => clearTimeout(midnightTimer);
  }, []));

  useFocusEffect(useCallback(() => {
    if (isLoading) return;
    let active = true;
    const refresh = () => syncDailyResults(scope, parentId ? Number(activeProfileId) : 0).then(results => {
      if (active) setProgress(previous => previous?.scope === scope ? { ...previous, results } : previous);
      if (parentId) {
        return getDailyFamilyStars().then(({ children }) => {
          if (active) setCloudFamily({ parentId, children });
        });
      }
    }).catch(() => {});
    Promise.all([readDailyResults(scope), readLeaveDays(scope)]).then(([results, leaveDays]) => {
      if (active) {
        setProgress({ scope, revision: reload, results, leaveDays });
        setFailed(false);
        void refresh();
      }
    }).catch(() => {
      if (active) {
        setProgress(undefined);
        setFailed(true);
      }
    });
    const timer = parentId ? setInterval(refresh, 30_000) : undefined;
    return () => { active = false; if (timer) clearInterval(timer); };
  }, [scope, isLoading, reload, activeProfileId, parentId]));

  useFocusEffect(useCallback(() => {
    if (!parentId) return;
    let active = true;
    backendService.getProfiles().then(profiles => Promise.all(profiles.map(async profile => ({
      id: profile.id,
      nickname: profile.nickname,
      results: await readDailyResults(`${parentId}:${profile.id}`),
    })))).then(children => {
      if (active) setFamily({ parentId, children });
    }).catch(() => { if (active) setFamily(undefined); });
    return () => { active = false; };
  }, [parentId]));

  const results = progress?.scope === scope && progress.revision === reload ? progress.results : undefined;
  useEffect(() => {
    if (!results) return;
    for (const game of DAILY_GAMES) {
      const score = results[clock.day]?.[game];
      const key = `${scope}:${clock.day}:${game}`;
      if (score && !recoveredClaims.current.has(key)) {
        recoveredClaims.current.add(key);
        void claimLocalCoinReward(DAILY_COIN_LEDGER, key, score * COINS_PER_DAILY_STAR);
      }
    }
  }, [scope, clock.day, results, claimLocalCoinReward]);

  const leaveDays = progress?.scope === scope ? progress.leaveDays : [];
  const today = results?.[clock.day] ?? {};
  const start = weekStart(clock.day);
  const localFamily = parentId && family?.parentId === parentId
    ? family.children.map(child => ({
      ...child,
      stars: sumWeek(String(child.id) === String(activeProfileId) && results ? results : child.results, start),
    })).sort((a, b) => b.stars - a.stars)
    : [];
  const familyBoard = (cloudFamily?.parentId === parentId && cloudFamily
    ? cloudFamily.children.map(child => ({
      ...child, stars: Math.max(child.stars, localFamily.find(local => String(local.id) === String(child.id))?.stars ?? 0),
    }))
    : localFamily).sort((a, b) => b.stars - a.stars);

  const canUseLeave = results && !leaveDays.some(day => weekStart(day) === start) &&
    eligibleLeaveDay(clock.day, day => !!results[day]) !== undefined;

  const weeklyStars = new Map<number, number>();
  for (const [day, scores] of Object.entries(results ?? {})) {
    const week = weekStart(Number(day));
    const stars = Object.values(scores).reduce((sum, value) => sum + value, 0);
    weeklyStars.set(week, (weeklyStars.get(week) ?? 0) + stars);
  }

  const playedDays = Object.keys(results ?? {}).map(Number);
  const firstDay = playedDays.length ? Math.min(...playedDays) : clock.day;
  const sticker = completedDailyWeeks(clock.day, day => !!results?.[day] || leaveDays.includes(day), firstDay)
    .map(week => DAILY_STREAK_STICKERS[questionIndex(week, DAILY_STREAK_STICKERS.length)])
    .find(item => !wallet.unlockedStickers?.includes(item.id));

  const allowed = availableDailyGames(ageGroup);
  const games = DISPLAY_ORDER.filter(item => allowed.includes(item));
  const regularGamesCount = games.filter(item => item !== 'festival').length;
  const doneCount = games.filter(game => today[game] !== undefined).length;
  const golden = goldenGame(clock.day, ageGroup);

  const weekDoneDays = Array.from({ length: 7 }, (_, i) => {
    const d = start + i;
    return !!(results?.[d] && Object.keys(results[d] ?? {}).length > 0) || leaveDays.includes(d);
  }).filter(Boolean).length;

  const topFamilyStars = Math.max(1, familyBoard[0]?.stars ?? 1);
  const boardLinks = [
    { view: 'podium', icon: <Image source={REWARD_ART.trophy} style={styles.boardChipImg} contentFit="contain" />, title: ui.podiumTitle, sub: ui.thisWeekTab, tone: '#FFF6D8', border: '#F5C451', lip: '#D99E1F', ink: '#6F4004' },
    { view: 'world', icon: <Image source={GLOBE_3D} style={styles.boardChipImg} contentFit="contain" />, title: ui.worldTitle, sub: ui.countryRace, tone: '#E8F4FF', border: '#93C5FD', lip: '#3B82F6', ink: '#174878' },
    { view: 'winners', icon: <Image source={CROWN_3D} style={styles.boardChipImg} contentFit="contain" />, title: ui.winnersTitle, sub: ui.todayWinners, tone: '#F3EAFF', border: '#C4B5FD', lip: '#8B5CF6', ink: '#4C2582' },
    { view: 'league', icon: <SunArt size={26} />, title: ui.leagueSuffix, sub: ui.promoZone, tone: '#E6FAEF', border: '#86EFAC', lip: '#16A34A', ink: '#155B41' },
  ] as const;

  const dayUnit = weekDoneDays === 1 ? ui.streakDayOne : ui.streakDays;

  return (
    <SafeAreaView style={styles.screen}>
      <AppGlobalBackground id="dailyBgGrad" />
      <View style={styles.header}><Header backHref="/home" showStars /></View>
      <ScrollView contentContainerStyle={[styles.content, compact && styles.contentCompact]}>
        {/* Explorer Greeting + Age Quest Pill */}
        <View style={styles.questStrip}>
          <View style={styles.questLeft}>
            <Text style={styles.questWave}>🌟</Text>
            <Text style={[styles.questHello, compact && styles.questHelloCompact]} numberOfLines={2}>{ui.helloExplorer}</Text>
          </View>
          <View style={styles.questAgeBadge}>
            <Text style={styles.questAgeText} numberOfLines={1}>🎓 {ui.ageLabels[ageGroup] ?? ui.ageLabels['2-4']}</Text>
          </View>
        </View>

        {/* Royal Plum-Indigo Aurora Hero Banner (Explicit dark theme background + safe layered SVG shapes) */}
        <View style={[styles.hero, wide && styles.heroWide, compact && styles.heroCompact]}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 230">
              <Path d="M0,120 Q120,70 250,145 T400,115 L400,230 L0,230 Z" fill="#2A125E" opacity="0.65" />
              <Path d="M180,0 L400,0 L400,140 Q310,120 265,65 Q235,28 180,0 Z" fill="#6D28D9" opacity="0.52" />
              <Circle cx="352" cy="40" r="88" fill="#A855F7" opacity="0.28" />
              <Circle cx="34" cy="196" r="66" fill="#0EA5E9" opacity="0.2" />
              <Circle cx="234" cy="26" r="10" fill="#FDE047" opacity="0.35" />
              <Circle cx="272" cy="148" r="6" fill="#FFFFFF" opacity="0.3" />
              <Polygon points="212,48 215,55 222,56 217,61 218,68 212,64 206,68 207,61 202,56 209,55" fill="#FDE047" opacity="0.65" />
            </Svg>
          </View>

          <View style={styles.heroTop}>
            <View style={[styles.heroCopy, wide && styles.heroCopyWide]}>
              <View style={styles.hubTagPill}>
                <Image source={ICON_3D_STAR} style={styles.hubTagStar} contentFit="contain" />
                <Text style={styles.hubTagText}>{ui.hubTag}</Text>
              </View>
              <Text accessibilityRole="header" style={[styles.title, compact && styles.titleCompact, wide && styles.titleWide]}>
                {copy.title}
              </Text>
              <Text style={styles.heroSub}>{formatNumberDigits(games.length, language)} {ui.hubSub}</Text>
              <Text style={styles.clockHeading}>⏳ {ui.newGamesIn}</Text>
              <DailyCountdownClock language={language} compact={compact} />
            </View>

            <Animated.View style={[styles.heroMascotCol, { transform: [{ translateY: mascotFloat }] }]} pointerEvents="none">
              <View style={[styles.heroOuterHalo, compact && styles.heroOuterHaloCompact, wide && styles.heroOuterHaloWide]}>
                <View style={[styles.heroArtWell, compact && styles.heroArtWellCompact, wide && styles.heroArtWellWide]}>
                  <Image source={LION_MASCOT} style={styles.heroArt} contentFit="contain" />
                </View>
              </View>
            </Animated.View>
          </View>

          {/* Evenly Spaced Stepping-Stone Treasure Trail */}
          <View style={styles.trailWrap}>
            <View style={styles.trailSteps}>
              {games.map((g, idx) => {
                const finished = today[g] !== undefined;
                const isLast = idx === games.length - 1;
                const nextFinished = idx < games.length - 1 && today[games[idx + 1]] !== undefined;
                return (
                  <View key={g} style={[styles.trailSegment, idx < games.length - 1 && styles.trailSegmentFlex]}>
                    <View style={[
                      styles.trailStepDot,
                      compact && styles.trailStepDotCompact,
                      finished && styles.trailStepDone,
                      g === golden && !finished && styles.trailStepGold,
                    ]}>
                      <Text style={styles.trailStepText}>
                        {finished ? '✓' : isLast ? '🏆' : formatNumberDigits(idx + 1, language)}
                      </Text>
                    </View>
                    {idx < games.length - 1 && (
                      <View style={[styles.trailBridge, (finished && nextFinished) && styles.trailBridgeDone, finished && !nextFinished && styles.trailBridgeHalf]} />
                    )}
                  </View>
                );
              })}
            </View>
            <View style={styles.heroProgressPill}>
              <Text style={styles.heroProgressLabel}>
                {formatNumberDigits(doneCount, language)}/{formatNumberDigits(games.length, language)} {ui.completed}
              </Text>
            </View>
          </View>
        </View>

        {/* Weekly Sticker Reward Banner */}
        {sticker && (
          <ClayPressCard accessibilityLabel={extraLabels[language].sticker} colors={goldenGameTheme} lip={5}
            faceStyle={styles.mission} onPress={() => {
              void unlockDailyStreakSticker(sticker.id).then(granted => { if (granted) router.push('/stickers'); });
            }}>
            <View style={styles.stickerBadge}><Text style={styles.stickerEmoji}>{sticker.emoji}</Text></View>
            <View style={styles.flexOne}>
              <Text style={styles.label}>{extraLabels[language].sticker}</Text>
              <Text style={styles.stickerName}>{getStickerName(sticker, language)}</Text>
            </View>
            <Glyph name="next" size={21} color={goldenGameTheme.ink} />
          </ClayPressCard>
        )}

        {/* Connected Weekly Streak Chain */}
        <View style={styles.streak}>
          <View style={styles.streakHeader}>
            <View style={styles.streakTitleRow}>
              <View style={styles.flameCircle}><DailyVisual3D visual="🔥" size={22} /></View>
              <Text style={[styles.streakTitle, compact && styles.streakTitleCompact]}>{ui.streakTitle}</Text>
            </View>
            <View style={styles.streakCountPill}>
              <Text style={styles.streakCountText}>
                {formatNumberDigits(weekDoneDays, language)} {dayUnit}
              </Text>
            </View>
          </View>

          <View style={styles.weekWrap}>
            <View style={styles.weekConnector} pointerEvents="none" />
            <View style={styles.week}>
              {copy.week.map((label, index) => {
                const targetDay = start + index;
                const isPlayed = !!(results?.[targetDay] && Object.keys(results[targetDay] ?? {}).length > 0);
                const isLeave = leaveDays.includes(targetDay);
                const isToday = index === clock.weekday;
                return (
                  <View key={index} style={styles.dayCol}>
                    <View style={[
                      styles.dayCircle,
                      compact && styles.dayCircleCompact,
                      isPlayed && styles.dayPlayed,
                      isToday && !isPlayed && styles.dayToday,
                      isLeave && styles.dayLeave,
                    ]}>
                      {isPlayed ? <Glyph name="check" size={compact ? 13 : 16} color="#FFFFFF" strokeWidth={3} />
                        : isToday ? <Glyph name="star" size={compact ? 14 : 17} color="#FFFFFF" strokeWidth={2.4} />
                          : isLeave ? <Glyph name="page" size={compact ? 13 : 15} color="#5C3D99" strokeWidth={2.3} />
                            : <View style={styles.emptyDot} />}
                    </View>
                    <Text style={[styles.dayLabel, isToday && styles.dayLabelToday]}>{label}</Text>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={styles.streakBottomRow}>
            <View style={styles.streakFooter}>
              <Image source={REWARD_ART.gift} style={styles.footerGiftImg} contentFit="contain" />
              <Text style={styles.streakFooterText}>{ui.streakHint}</Text>
            </View>
            {!familyBoard.length && results && (
              <View style={styles.bestPill}>
                <Image source={REWARD_ART.medal} style={styles.medal} contentFit="contain" />
                <Text style={styles.bestText}>
                  {extraLabels[language].best}: {formatNumberDigits(Math.max(0, ...weeklyStars.values()), language)} ⭐
                </Text>
              </View>
            )}
          </View>
        </View>

        {canUseLeave && (
          <Pressable style={styles.leaveBtn} onPress={() => {
            redeemDailyLeaveCard(scope, clock.day).then(days => {
              if (days) setProgress(previous => previous?.scope === scope ? { ...previous, leaveDays: days } : previous);
            }).catch(() => setFailed(true));
          }}>
            <Text style={styles.leaveBtnText}>🛡️ {extraLabels[language].leave}</Text>
          </Pressable>
        )}

        {failed ? (
          <View style={styles.card}>
            <Text accessibilityRole="alert">{results ? copy.error : dailyLoadError[language]}</Text>
            <Pressable accessibilityRole="button" style={styles.back} onPress={() => {
              setFailed(false);
              setReload(value => value + 1);
            }}>
              <Text style={styles.label}>{copy.retry}</Text>
            </Pressable>
          </View>
        ) : !results && <ActivityIndicator color="#6743a1" />}

        {/* Responsive Symmetrical Diorama Game Cards */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, compact && styles.sectionTitleCompact]}>{ui.todayGames}</Text>
          {results && (
            <View style={styles.sectionBadge}>
              <Text style={styles.sectionBadgeText}>
                {formatNumberDigits(doneCount, language)}/{formatNumberDigits(games.length, language)}
              </Text>
            </View>
          )}
        </View>

        <View style={[styles.gamesGrid, wide && styles.gamesGridWide]}>
          {games.map(game => {
            const isGolden = game === golden;
            const isFestival = game === 'festival';
            const tone = isGolden ? goldenGameTheme : dailyGameTheme[game];
            const stars = today[game];
            const done = stars !== undefined;
            const starLabel = stars === 1 ? ui.starOneSuffix : ui.starsSuffix;
            const colStyle = ultraCompact && !isFestival
              ? styles.gridCardFull
              : desktop && !isFestival
                ? (regularGamesCount === 4 ? styles.gridCardFourWide : styles.gridCardThreeWide)
                : wide && !isFestival
                  ? styles.gridCardTwoWide
                  : undefined;
            const shownStarPips = done ? (stars > 0 ? Math.min(3, Math.max(1, stars)) : 0) : 0;

            return (
              <ClayPressCard
                key={game}
                colors={tone}
                lip={6}
                style={[styles.gridCard, colStyle, isFestival && styles.gridCardFull]}
                faceStyle={[
                  styles.gameFace,
                  compact && styles.gameFaceCompact,
                  isFestival && styles.festivalFace,
                  isGolden && styles.goldenCardFace,
                ]}
                disabled={!results || done}
                accessibilityLabel={[dailyGameTitle(game, language), isGolden ? copy.golden : '', done ? copy.done : ''].filter(Boolean).join(', ')}
                onPress={() => router.push({ pathname: '/daily/[game]', params: { game } })}
              >
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  {isGolden ? (
                    <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 200 200">
                      <Circle cx="100" cy="64" r="56" fill="#FDE047" opacity="0.28" />
                      <Polygon points="100,8 122,64 78,64" fill="#FEF08A" opacity="0.35" />
                      <Polygon points="100,120 122,64 78,64" fill="#FEF08A" opacity="0.25" />
                      <Polygon points="36,64 100,48 100,80" fill="#FEF08A" opacity="0.25" />
                      <Polygon points="164,64 100,48 100,80" fill="#FEF08A" opacity="0.25" />
                    </Svg>
                  ) : isFestival ? (
                    <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 110">
                      <Path d="M0,0 Q50,24 100,0 Q150,24 200,0 Q250,24 300,0 Q350,24 400,0" fill="none" stroke="#F472B6" strokeWidth="2.5" opacity="0.45" />
                      <Polygon points="24,6 34,6 29,20" fill="#F59E0B" opacity="0.7" />
                      <Polygon points="70,8 80,8 75,22" fill="#EC4899" opacity="0.7" />
                      <Polygon points="120,6 130,6 125,20" fill="#10B981" opacity="0.7" />
                      <Polygon points="172,8 182,8 177,22" fill="#8B5CF6" opacity="0.7" />
                      <Polygon points="222,6 232,6 227,20" fill="#3B82F6" opacity="0.7" />
                      <Polygon points="274,8 284,8 279,22" fill="#F43F5E" opacity="0.7" />
                    </Svg>
                  ) : (
                    <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 200 200">
                      <Circle cx="165" cy="28" r="34" fill="#FFFFFF" opacity="0.45" />
                      <Circle cx="28" cy="168" r="24" fill="#FFFFFF" opacity="0.35" />
                    </Svg>
                  )}
                </View>

                {isGolden && (
                  <View style={styles.goldenRibbon}>
                    <Text style={styles.goldenRibbonText} numberOfLines={1}>★ {ui.goldenChip} ★</Text>
                  </View>
                )}
                {isFestival && (
                  <View style={[
                    styles.familyRibbon,
                    isGolden && styles.familyRibbonBelowGold,
                    done && styles.familyRibbonWithCheck,
                  ]}>
                    <Text style={styles.familyRibbonText}>{ui.familyBadge}</Text>
                  </View>
                )}
                {done && (
                  <View style={[styles.doneCheck, isFestival && isGolden && styles.doneCheckBelowGold]}>
                    <Glyph name="check" size={13} color="#FFFFFF" strokeWidth={3} />
                  </View>
                )}

                <View style={[
                  styles.gameArtPedestal,
                  compact && styles.gameArtPedestalCompact,
                  isGolden && styles.goldenArtPedestal,
                  isFestival && styles.festivalArtBox,
                ]}>
                  <Image source={dailyGameTheme[game].art} contentFit="contain" style={styles.gameImage} />
                </View>

                <View style={[styles.gameCopy, isFestival && styles.festivalCopy]}>
                  <Text style={[styles.gameTitle, isFestival && styles.festivalTextLeft, { color: tone.ink }]} numberOfLines={1}>{dailyGameTitle(game, language)}</Text>
                  <Text style={[styles.gameSubtitle, isFestival && styles.festivalTextLeft, { color: tone.ink }]} numberOfLines={2}>{subtitles[game]}</Text>
                  {done && (
                    <View style={styles.earnedStarsRow}>
                      {[1, 2, 3].map(n => (
                        <Text key={n} style={[styles.miniStarPip, n > shownStarPips && styles.miniStarMuted]}>★</Text>
                      ))}
                    </View>
                  )}
                  <View style={[
                    styles.cardCta,
                    isFestival && styles.festivalCta,
                    done
                      ? styles.cardCtaDone
                      : {
                        backgroundColor: isGolden ? goldenGameTheme.cta : dailyGameTheme[game].cta,
                        borderBottomColor: isGolden ? goldenGameTheme.ctaLip : dailyGameTheme[game].ctaLip,
                      },
                  ]}>
                    <Text style={[styles.cardCtaText, done && styles.cardCtaDoneText]} numberOfLines={1}>
                      {done
                        ? `✓ ${formatNumberDigits(stars, language)} ${starLabel}`
                        : `▶ ${ui.play}`}
                    </Text>
                  </View>
                </View>
              </ClayPressCard>
            );
          })}
        </View>

        {/* 4 Tactile Competition Hub Tiles */}
        <View style={styles.boardGrid}>
          {boardLinks.map(item => (
            <Pressable
              key={item.view}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/daily/leaderboard', params: { view: item.view } })}
              style={[
                styles.boardChipCard,
                ultraCompact && styles.boardChipCardFull,
                desktop && styles.boardChipCardWide,
                { backgroundColor: item.tone, borderColor: item.border, borderBottomColor: item.lip },
              ]}
            >
              <View style={styles.boardEmojiOrb}>
                {item.icon}
              </View>
              <View style={styles.flexOne}>
                <Text style={[styles.boardChipTitle, { color: item.ink }]} numberOfLines={1}>{item.title}</Text>
                <Text style={[styles.boardChipSub, { color: item.ink }]} numberOfLines={1}>{item.sub}</Text>
              </View>
            </Pressable>
          ))}
        </View>

        {/* Family Stars Card */}
        {familyBoard.length > 0 && (
          <View style={styles.familyCard}>
            <View style={styles.familyHeader}>
              <Image source={REWARD_ART.trophy} style={styles.familyTrophy} contentFit="contain" />
              <Text style={styles.familyHeaderTitle}>{ui.familyThisWeek}</Text>
            </View>
            {familyBoard.map((child, idx) => {
              const barPct = Math.max(12, Math.round((child.stars / topFamilyStars) * 100));
              const active = String(child.id) === String(activeProfileId);
              return (
                <View key={child.id} style={[styles.familyRow, active && styles.familyRowActive]}>
                  <View style={[styles.familyRankBadge, idx === 0 ? styles.rankGold : styles.rankSilver]}>
                    <Text style={styles.familyRankText}>{formatNumberDigits(idx + 1, language)}</Text>
                  </View>
                  <View style={styles.familyBarWrap}>
                    <Text style={styles.familyChildName} numberOfLines={1}>{child.nickname}</Text>
                    <View style={styles.familyBarTrack}>
                      <View style={[styles.familyBarFill, { width: `${barPct}%`, backgroundColor: idx === 0 ? '#F5A623' : '#7C3AED' }]} />
                    </View>
                  </View>
                  <Text style={styles.familyStarCount}>⭐ {formatNumberDigits(child.stars, language)}</Text>
                </View>
              );
            })}
            <Text style={styles.familyPrivacy}>🔒 {ui.familyPrivateNote}</Text>
          </View>
        )}

        <DailyChallengeCard language={language} />
        <ClayPressCard accessibilityLabel={copy.missions} colors={dailyGameTheme.story} lip={5}
          faceStyle={styles.mission} onPress={() => router.push('/missions')}>
          <View style={styles.stickerBadge}>
            <Image source={REWARD_ART.trophy} style={styles.missionArt} contentFit="contain" />
          </View>
          <Text style={[styles.label, styles.missionTitle]}>{copy.missions}</Text>
          <Glyph name="next" size={21} color={dailyGameTheme.story.ink} strokeWidth={2.5} />
        </ClayPressCard>
        <DailyMysteryBox language={language} />
      </ScrollView>
      <BottomNav activeTab="games" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: 'transparent' },
  flexOne: { flex: 1, minWidth: 0 },
  header: { width: '100%', maxWidth: 980, alignSelf: 'center' },
  back: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingRight: 12 },
  content: { gap: 15, paddingHorizontal: 14, paddingBottom: 132, width: '100%', maxWidth: 980, alignSelf: 'center' },
  contentCompact: { gap: 12, paddingHorizontal: 10 },
  questStrip: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    backgroundColor: '#FFFFFF', borderRadius: 22, paddingHorizontal: 13, paddingVertical: 9,
    borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 5, borderBottomColor: clayTones.white.d,
  },
  questLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 180 },
  questWave: { fontSize: 18 },
  questHello: { flex: 1, fontSize: 16, fontWeight: '900', color: clayInk.ink },
  questHelloCompact: { fontSize: 15 },
  questAgeBadge: {
    backgroundColor: clayTones.green.c, borderBottomColor: clayTones.green.d, borderBottomWidth: 3,
    borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4, flexShrink: 0, minWidth: 72, alignItems: 'center',
  },
  questAgeText: { color: clayTones.green.ink, fontSize: 13, fontWeight: '900' },
  hero: {
    backgroundColor: clayTones.purple.d, borderRadius: 28, padding: 18, gap: 14, overflow: 'hidden', position: 'relative',
    borderWidth: 2, borderColor: clayTones.purple.c, borderBottomWidth: 9, borderBottomColor: '#5539B8',
    shadowColor: '#32235A', shadowOffset: { width: 4, height: 14 }, shadowOpacity: 0.2, shadowRadius: 18, elevation: 8,
  },
  heroCompact: { padding: 14, borderRadius: 24, gap: 11 },
  heroWide: { padding: 24, borderRadius: 32 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  heroCopy: { flex: 1, gap: 5, minWidth: 0 },
  heroCopyWide: { gap: 7 },
  hubTagPill: {
    alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#FFFFFF2E', borderBottomWidth: 3, borderBottomColor: '#00000022',
    borderRadius: 99, paddingHorizontal: 11, paddingVertical: 4,
  },
  hubTagStar: { width: 15, height: 15 },
  hubTagText: { color: '#FEF08A', fontSize: 13, fontWeight: '900', letterSpacing: 0.3 },
  title: { fontSize: 27, color: '#FFFFFF', fontWeight: '900' },
  titleCompact: { fontSize: 22 },
  titleWide: { fontSize: 38 },
  heroSub: { color: '#F1EBFF', fontSize: 15, fontWeight: '800' },
  clockHeading: { color: '#FDE047', fontSize: 14, fontWeight: '900', marginTop: 4 },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  timerGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  timerBox: {
    minWidth: 44, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 13,
    backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
    borderBottomWidth: 5, borderBottomColor: clayTones.white.d,
  },
  timerBoxCompact: { minWidth: 36, paddingVertical: 5, paddingHorizontal: 6, borderRadius: 10 },
  timerDigit: { color: clayInk.ink, fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
  timerDigitCompact: { fontSize: 16 },
  timerColon: { color: '#FDE047', fontSize: 19, fontWeight: '900' },
  heroMascotCol: { alignItems: 'center', justifyContent: 'center' },
  heroOuterHalo: {
    width: 110, height: 110, borderRadius: 55, backgroundColor: '#FDE0472E',
    alignItems: 'center', justifyContent: 'center',
  },
  heroOuterHaloCompact: { width: 82, height: 82, borderRadius: 41 },
  heroOuterHaloWide: { width: 148, height: 148, borderRadius: 74 },
  heroArtWell: {
    width: 94, height: 94, borderRadius: 47, backgroundColor: clayTones.button.c,
    borderWidth: 3, borderColor: clayTones.button.hi, borderBottomWidth: 7, borderBottomColor: clayTones.button.d, padding: 8, alignItems: 'center', justifyContent: 'center',
  },
  heroArtWellCompact: { width: 70, height: 70, borderRadius: 35, padding: 5 },
  heroArtWellWide: { width: 130, height: 130, borderRadius: 65 },
  heroArt: { width: '100%', height: '100%' },
  trailWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  trailSteps: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  trailSegment: { flexDirection: 'row', alignItems: 'center' },
  trailSegmentFlex: { flex: 1 },
  trailBridge: { flex: 1, height: 4, backgroundColor: '#FFFFFF33', borderRadius: 2, marginHorizontal: 2 },
  trailBridgeHalf: { backgroundColor: '#FACC1590' },
  trailBridgeDone: { backgroundColor: clayTones.button.c },
  trailStepDot: {
    width: 24, height: 24, borderRadius: 12, backgroundColor: '#5539B8',
    borderWidth: 1.5, borderColor: '#FFFFFF66', alignItems: 'center', justifyContent: 'center',
  },
  trailStepDotCompact: { width: 21, height: 21, borderRadius: 11 },
  trailStepDone: { backgroundColor: clayTones.green.c, borderColor: clayTones.green.hi },
  trailStepGold: { backgroundColor: clayTones.button.c, borderColor: clayTones.button.hi },
  trailStepText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  heroProgressPill: {
    backgroundColor: '#3E2A9AB0', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4,
    borderWidth: 1, borderColor: '#FFFFFF38',
  },
  heroProgressLabel: { color: '#FEF08A', fontSize: 13, fontWeight: '900' },
  streak: {
    padding: 14, gap: 12, borderColor: '#FFFFFF', borderWidth: 2, borderBottomWidth: 7,
    borderBottomColor: clayTones.white.d, borderRadius: 28, backgroundColor: '#FFFFFF',
  },
  streakHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  streakTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  flameCircle: {
    width: 30, height: 30, borderRadius: 15, backgroundColor: '#FFF0E0',
    alignItems: 'center', justifyContent: 'center',
  },
  streakTitle: { fontSize: 19, fontWeight: '900', color: clayInk.ink, flexShrink: 1 },
  streakTitleCompact: { fontSize: 15 },
  streakCountPill: {
    backgroundColor: clayTones.coral.c, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 5,
    borderBottomWidth: 4, borderBottomColor: clayTones.coral.d,
  },
  streakCountText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  weekWrap: { position: 'relative', justifyContent: 'center' },
  weekConnector: {
    position: 'absolute', top: 18, left: '7%', right: '7%', height: 4,
    borderRadius: 2, backgroundColor: '#EDE6FA',
  },
  week: { flexDirection: 'row', gap: 4, justifyContent: 'space-between' },
  dayCol: { flex: 1, alignItems: 'center', gap: 5 },
  dayCircle: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: '#F4F0FF',
    borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 4, borderBottomColor: '#DCD2F7', alignItems: 'center', justifyContent: 'center',
  },
  dayCircleCompact: { width: 30, height: 30, borderRadius: 15 },
  dayPlayed: { backgroundColor: clayTones.green.c, borderColor: clayTones.green.hi, borderBottomColor: clayTones.green.d, borderBottomWidth: 4 },
  dayToday: { backgroundColor: clayTones.button.c, borderColor: clayTones.button.hi, borderBottomColor: clayTones.button.d, borderBottomWidth: 4 },
  dayLeave: { backgroundColor: clayTones.purple.hi, borderColor: '#FFFFFF', borderBottomColor: clayTones.purple.d },
  emptyDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#C4B5DC' },
  dayLabel: { fontSize: 13, fontWeight: '800', color: clayInk.sub },
  dayLabelToday: { color: '#B45309', fontWeight: '900' },
  streakBottomRow: { gap: 8 },
  streakFooter: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    backgroundColor: '#FFF8EB', borderRadius: 18, paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: 4, borderBottomColor: '#F5DCA8',
  },
  footerGiftImg: { width: 20, height: 20 },
  streakFooterText: { color: '#6E4609', fontSize: 14, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
  bestPill: {
    alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#F8F4FF', borderRadius: 99, paddingHorizontal: 11, paddingVertical: 5,
    borderBottomWidth: 3, borderBottomColor: '#DCD2F7',
  },
  bestText: { color: '#4B2882', fontSize: 14, fontWeight: '800' },
  medal: { width: 20, height: 20 },
  leaveBtn: {
    alignSelf: 'flex-start', backgroundColor: clayTones.purple.c, borderColor: clayTones.purple.d, borderTopWidth: 2, borderTopColor: clayTones.purple.hi,
    borderBottomWidth: 5, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10,
  },
  leaveBtnText: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  sectionTitle: { fontSize: 22, fontWeight: '900', color: clayInk.ink },
  sectionTitleCompact: { fontSize: 18 },
  sectionBadge: {
    backgroundColor: clayTones.sky.c, borderRadius: 99, paddingHorizontal: 11, paddingVertical: 4,
    borderBottomWidth: 3, borderBottomColor: clayTones.sky.d,
  },
  sectionBadgeText: { color: clayTones.sky.ink, fontSize: 14, fontWeight: '900' },
  gamesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 11 },
  gamesGridWide: { gap: 13 },
  gridCard: { flexBasis: '47%', flexGrow: 1, minWidth: 140 },
  gridCardTwoWide: { flexBasis: '47%', maxWidth: '50%' },
  gridCardFourWide: { flexBasis: '22.5%', maxWidth: '25%' },
  gridCardThreeWide: { flexBasis: '30.5%', maxWidth: '33.3%' },
  gridCardFull: { flexBasis: '100%', maxWidth: '100%' },
  gameFace: {
    padding: 12, paddingTop: 15, gap: 8, alignItems: 'center', minHeight: 206,
    justifyContent: 'space-between', overflow: 'hidden', position: 'relative',
  },
  gameFaceCompact: { padding: 10, paddingTop: 14, minHeight: 186, gap: 6 },
  goldenCardFace: { paddingTop: 32 },
  festivalFace: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start',
    minHeight: 114, gap: 14, paddingTop: 18, paddingHorizontal: 16,
  },
  goldenRibbon: {
    position: 'absolute', top: 0, left: 8, right: 8, backgroundColor: clayTones.button.d,
    borderBottomLeftRadius: 11, borderBottomRightRadius: 11, paddingVertical: 3.5, paddingHorizontal: 6, alignItems: 'center',
  },
  goldenRibbonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  familyRibbon: {
    position: 'absolute', top: 10, right: 12, backgroundColor: clayTones.coral.d,
    borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3,
  },
  familyRibbonBelowGold: { top: 30 },
  familyRibbonWithCheck: { right: 40 },
  familyRibbonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  doneCheck: {
    position: 'absolute', top: 9, right: 9, width: 24, height: 24, borderRadius: 12,
    backgroundColor: clayTones.green.d, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#FFFFFF',
  },
  doneCheckBelowGold: { top: 29 },
  gameArtPedestal: {
    width: 78, height: 74, borderRadius: 22, backgroundColor: '#FFFFFF',
    borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 5, borderBottomColor: 'rgba(43,39,87,0.12)', alignItems: 'center', justifyContent: 'center',
    padding: 7,
  },
  gameArtPedestalCompact: { width: 64, height: 60, borderRadius: 18, padding: 5 },
  goldenArtPedestal: { borderColor: '#FCD34D', backgroundColor: '#FFFDF5' },
  festivalArtBox: { width: 78, height: 78, borderRadius: 22 },
  gameImage: { width: '100%', height: '100%' },
  gameCopy: { width: '100%', alignItems: 'center', gap: 4 },
  festivalCopy: { flex: 1, alignItems: 'flex-start', gap: 5 },
  festivalTextLeft: { textAlign: 'left' },
  gameTitle: { fontSize: 18, fontWeight: '900', textAlign: 'center' },
  gameSubtitle: { fontSize: 14, fontWeight: '700', opacity: 0.85, textAlign: 'center', lineHeight: 16 },
  earnedStarsRow: { flexDirection: 'row', gap: 3, alignItems: 'center' },
  miniStarPip: { fontSize: 14, color: '#F59E0B' },
  miniStarMuted: { color: '#CBD5E1' },
  cardCta: {
    marginTop: 2, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 8,
    alignSelf: 'stretch', alignItems: 'center', borderBottomWidth: 5, minHeight: 44, justifyContent: 'center',
  },
  festivalCta: {
    alignSelf: 'flex-start', minWidth: 136, paddingHorizontal: 22,
  },
  cardCtaDone: {
    backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: clayTones.green.hi, borderBottomWidth: 5, borderBottomColor: clayTones.green.c,
  },
  cardCtaText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  cardCtaDoneText: { color: clayTones.green.ink },
  boardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  boardChipCard: {
    flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 12, paddingVertical: 11, borderRadius: 18,
    borderWidth: 2, borderBottomWidth: 6, minWidth: 140,
  },
  boardChipCardFull: { flexBasis: '100%' },
  boardChipCardWide: { flexBasis: '22.5%' },
  boardEmojiOrb: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFFD8',
    alignItems: 'center', justifyContent: 'center',
  },
  boardChipImg: { width: 26, height: 26 },
  boardChipTitle: { fontSize: 16, fontWeight: '900' },
  boardChipSub: { fontSize: 13, fontWeight: '700', opacity: 0.78 },
  familyCard: {
    backgroundColor: '#FFFFFF', borderRadius: 28, borderWidth: 2, borderBottomWidth: 7,
    borderColor: '#FFFFFF', borderBottomColor: clayTones.white.d, padding: 14, gap: 10,
  },
  familyHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  familyTrophy: { width: 28, height: 28 },
  familyHeaderTitle: { fontSize: 18, fontWeight: '900', color: clayInk.ink },
  familyRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 18, backgroundColor: '#F8F5FF',
  },
  familyRowActive: { backgroundColor: '#F1E8FF', borderWidth: 1, borderColor: '#C4B5FD' },
  familyRankBadge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rankGold: { backgroundColor: clayTones.button.d },
  rankSilver: { backgroundColor: '#94A3B8' },
  familyRankText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  familyBarWrap: { flex: 1, gap: 4 },
  familyChildName: { fontSize: 15, fontWeight: '800', color: clayInk.ink },
  familyBarTrack: { height: 10, borderRadius: 99, backgroundColor: '#E9DFF7', overflow: 'hidden' },
  familyBarFill: { height: '100%', borderRadius: 99 },
  familyStarCount: { fontSize: 15, fontWeight: '900', color: clayTones.purple.d },
  familyPrivacy: { fontSize: 13, fontWeight: '700', color: clayInk.sub, textAlign: 'center', marginTop: 2 },
  label: { fontSize: 16, color: '#40236c', fontWeight: '800' },
  stickerBadge: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFFFFFD8',
    alignItems: 'center', justifyContent: 'center',
  },
  stickerEmoji: { fontSize: 26 },
  stickerName: { fontSize: 14, color: '#6E450A', fontWeight: '700' },
  mission: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, minHeight: 66 },
  missionArt: { width: 34, height: 34 },
  missionTitle: { flex: 1, color: dailyGameTheme.story.ink },
  card: { padding: 16, backgroundColor: '#fff', borderRadius: 24, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: clayTones.white.d, gap: 8 },
});
