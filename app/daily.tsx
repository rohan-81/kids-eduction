import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import Svg, { Circle, Defs, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';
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
import { dailyGameTheme } from '../src/theme/dailyGameTheme';
import { dailyClayTheme, goldenClayTheme } from '../src/components/daily/dailyClayTheme';
import { ICON_3D_STAR, REWARD_ART } from '../src/utils/imageHelper';
import { DailyVisual3D } from '../src/components/daily/DailyVisual3D';
import { SunArt } from '../src/components/art3d/Art3D';
import { useScreenActive } from '../src/hooks/useScreenActive';
import { useReduceMotion } from '../src/hooks/useReduceMotion';
import { cloudColors, cloudFont, cloudShadow, cloudSpace } from '../src/theme/cloudTheme';
import { useCloudStyles } from '../src/components/games/useCloudStyles';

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
  const styles = useCloudStyles(baseStyles);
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
  const styles = useCloudStyles(baseStyles);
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
    { view: 'podium', icon: <Image source={REWARD_ART.trophy} style={styles.boardChipImg} contentFit="contain" />, title: ui.podiumTitle, sub: ui.thisWeekTab, tone: cloudColors.sun, border: '#FFFFFF', lip: cloudColors.sun, ink: cloudColors.navy },
    { view: 'world', icon: <Image source={GLOBE_3D} style={styles.boardChipImg} contentFit="contain" />, title: ui.worldTitle, sub: ui.countryRace, tone: cloudColors.blue, border: '#FFFFFF', lip: cloudColors.blue, ink: cloudColors.navy },
    { view: 'winners', icon: <Image source={CROWN_3D} style={styles.boardChipImg} contentFit="contain" />, title: ui.winnersTitle, sub: ui.todayWinners, tone: cloudColors.lav, border: '#FFFFFF', lip: cloudColors.lav, ink: cloudColors.navy },
    { view: 'league', icon: <SunArt size={26} />, title: ui.leagueSuffix, sub: ui.promoZone, tone: cloudColors.mint, border: '#FFFFFF', lip: cloudColors.mint, ink: cloudColors.navy },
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

        {/* P3 indigo featured banner (07_daily): soft gradient + two light circles in one static SVG */}
        <View style={[styles.hero, wide && styles.heroWide, compact && styles.heroCompact]}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 230">
              <Defs>
                <LinearGradient id="dailyHeroGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor={cloudColors.indigoTop} />
                  <Stop offset="1" stopColor={cloudColors.indigoBottom} />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="400" height="230" fill="url(#dailyHeroGrad)" />
              <Circle cx="352" cy="40" r="78" fill="#FFFFFF" opacity="0.1" />
              <Circle cx="40" cy="214" r="46" fill="#FFFFFF" opacity="0.07" />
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
          <ClayPressCard accessibilityLabel={extraLabels[language].sticker} colors={goldenClayTheme} lip={0}
            faceStyle={styles.mission} onPress={() => {
              void unlockDailyStreakSticker(sticker.id).then(granted => { if (granted) router.push('/stickers'); });
            }}>
            <View style={styles.stickerBadge}><Text style={styles.stickerEmoji}>{sticker.emoji}</Text></View>
            <View style={styles.flexOne}>
              <Text style={styles.label}>{extraLabels[language].sticker}</Text>
              <Text style={styles.stickerName}>{getStickerName(sticker, language)}</Text>
            </View>
            <Glyph name="next" size={21} color={goldenClayTheme.ink} />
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
        ) : !results && <ActivityIndicator color={cloudColors.indigo} />}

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
            const tone = isGolden ? goldenClayTheme : dailyClayTheme[game];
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
                lip={0}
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
                      <Circle cx="100" cy="64" r="56" fill="#FFFFFF" opacity="0.3" />
                      <Polygon points="100,8 122,64 78,64" fill="#FFFFFF" opacity="0.3" />
                      <Polygon points="36,64 100,48 100,80" fill="#FFFFFF" opacity="0.22" />
                      <Polygon points="164,64 100,48 100,80" fill="#FFFFFF" opacity="0.22" />
                    </Svg>
                  ) : isFestival ? (
                    <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 110">
                      <Path d="M0,0 Q50,24 100,0 Q150,24 200,0 Q250,24 300,0 Q350,24 400,0" fill="none" stroke="#FFFFFF" strokeWidth="2.5" opacity="0.7" />
                      <Polygon points="24,6 34,6 29,20" fill="#F59E0B" opacity="0.7" />
                      <Polygon points="70,8 80,8 75,22" fill="#EC4899" opacity="0.7" />
                      <Polygon points="120,6 130,6 125,20" fill="#10B981" opacity="0.7" />
                      <Polygon points="172,8 182,8 177,22" fill="#8B5CF6" opacity="0.7" />
                      <Polygon points="222,6 232,6 227,20" fill="#3B82F6" opacity="0.7" />
                      <Polygon points="274,8 284,8 279,22" fill="#F43F5E" opacity="0.7" />
                    </Svg>
                  ) : (
                    <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 200 200">
                      <Circle cx="165" cy="28" r="34" fill="#FFFFFF" opacity="0.22" />
                      <Circle cx="28" cy="150" r="24" fill="#FFFFFF" opacity="0.16" />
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
                  <Text style={[styles.gameTitle, isFestival && styles.festivalTextLeft]} numberOfLines={1}>{dailyGameTitle(game, language)}</Text>
                  <Text style={[styles.gameSubtitle, isFestival && styles.festivalTextLeft]} numberOfLines={2}>{subtitles[game]}</Text>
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
                      : null,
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
                { backgroundColor: item.tone, borderColor: item.border },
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
                      <View style={[styles.familyBarFill, { width: `${barPct}%`, backgroundColor: idx === 0 ? cloudColors.peach : cloudColors.indigo }]} />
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
        <ClayPressCard accessibilityLabel={copy.missions} colors={dailyClayTheme.story} lip={0}
          faceStyle={styles.mission} onPress={() => router.push('/missions')}>
          <View style={styles.stickerBadge}>
            <Image source={REWARD_ART.trophy} style={styles.missionArt} contentFit="contain" />
          </View>
          <Text style={[styles.label, styles.missionTitle]}>{copy.missions}</Text>
          <Glyph name="next" size={21} color={cloudColors.navy} strokeWidth={2.5} />
        </ClayPressCard>
        <DailyMysteryBox language={language} />
      </ScrollView>
      <BottomNav activeTab="games" />
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: 'transparent' },
  flexOne: { flex: 1, minWidth: 0 },
  header: { width: '100%', maxWidth: 980, alignSelf: 'center' },
  back: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingRight: 12 },
  content: { gap: 16, paddingHorizontal: cloudSpace.screen, paddingBottom: 132, width: '100%', maxWidth: 980, alignSelf: 'center' },
  contentCompact: { gap: 12, paddingHorizontal: 14 },
  questStrip: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    backgroundColor: cloudColors.glass, borderRadius: 24, paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1.5, borderColor: '#FFFFFF', ...cloudShadow.small,
  },
  questLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 180 },
  questWave: { fontSize: 18 },
  questHello: { flex: 1, fontSize: 15, lineHeight: 20, ...cloudFont('bold'), color: cloudColors.navy },
  questHelloCompact: { fontSize: 15 },
  questAgeBadge: {
    backgroundColor: cloudColors.navy, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 6,
    flexShrink: 0, minWidth: 72, alignItems: 'center',
  },
  questAgeText: { color: '#FFFFFF', fontSize: 14, lineHeight: 19, ...cloudFont('bold') },
  hero: {
    backgroundColor: cloudColors.indigo, borderRadius: 32, padding: 20, gap: 14, overflow: 'hidden', position: 'relative',
    ...cloudShadow.banner,
  },
  heroCompact: { padding: 15, borderRadius: 28, gap: 11 },
  heroWide: { padding: 26, borderRadius: 36 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  heroCopy: { flex: 1, gap: 5, minWidth: 0 },
  heroCopyWide: { gap: 7 },
  hubTagPill: {
    alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 99, paddingHorizontal: 12, paddingVertical: 5,
  },
  hubTagStar: { width: 16, height: 16 },
  hubTagText: { color: '#FFFFFF', fontSize: 14, lineHeight: 19, ...cloudFont('bold') },
  title: { fontSize: 28, lineHeight: 35, color: '#FFFFFF', ...cloudFont('extrabold'), letterSpacing: -0.4 },
  titleCompact: { fontSize: 24, lineHeight: 30 },
  titleWide: { fontSize: 36, lineHeight: 44 },
  heroSub: { color: 'rgba(255,255,255,0.88)', fontSize: 15, lineHeight: 21, ...cloudFont('semibold') },
  clockHeading: { color: '#FFFFFF', fontSize: 14, lineHeight: 19, ...cloudFont('bold'), marginTop: 6 },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  timerGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  timerBox: {
    minWidth: 44, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center',
  },
  timerBoxCompact: { minWidth: 36, paddingVertical: 5, paddingHorizontal: 6, borderRadius: 12 },
  timerDigit: { color: cloudColors.navy, fontSize: 19, lineHeight: 24, ...cloudFont('extrabold'), fontVariant: ['tabular-nums'] },
  timerDigitCompact: { fontSize: 16, lineHeight: 21 },
  timerColon: { color: '#FFFFFF', fontSize: 18, ...cloudFont('extrabold') },
  heroMascotCol: { alignItems: 'center', justifyContent: 'center' },
  heroOuterHalo: {
    width: 112, height: 112, borderRadius: 56, backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center', justifyContent: 'center',
  },
  heroOuterHaloCompact: { width: 84, height: 84, borderRadius: 42 },
  heroOuterHaloWide: { width: 148, height: 148, borderRadius: 74 },
  heroArtWell: {
    width: 94, height: 94, borderRadius: 47, backgroundColor: 'rgba(255,255,255,0.9)',
    padding: 8, alignItems: 'center', justifyContent: 'center',
  },
  heroArtWellCompact: { width: 70, height: 70, borderRadius: 35, padding: 5 },
  heroArtWellWide: { width: 130, height: 130, borderRadius: 65 },
  heroArt: { width: '100%', height: '100%' },
  trailWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  trailSteps: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  trailSegment: { flexDirection: 'row', alignItems: 'center' },
  trailSegmentFlex: { flex: 1 },
  trailBridge: { flex: 1, height: 6, backgroundColor: 'rgba(255,255,255,0.3)', borderRadius: 3, marginHorizontal: 2 },
  trailBridgeHalf: { backgroundColor: '#FFD7B8' },
  trailBridgeDone: { backgroundColor: cloudColors.peach },
  trailStepDot: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center', justifyContent: 'center',
  },
  trailStepDotCompact: { width: 24, height: 24, borderRadius: 12 },
  trailStepDone: { backgroundColor: cloudColors.success },
  trailStepGold: { backgroundColor: cloudColors.peach },
  trailStepText: { color: cloudColors.navy, fontSize: 13, lineHeight: 17, ...cloudFont('extrabold') },
  heroProgressPill: {
    backgroundColor: cloudColors.peach, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 5,
  },
  heroProgressLabel: { color: cloudColors.navy, fontSize: 14, lineHeight: 19, ...cloudFont('extrabold') },
  streak: {
    padding: 16, gap: 12, borderRadius: 28, backgroundColor: cloudColors.glass, borderColor: '#FFFFFF', borderWidth: 1.5,
    ...cloudShadow.card,
  },
  streakHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  streakTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  flameCircle: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: cloudColors.peachTint,
    alignItems: 'center', justifyContent: 'center',
  },
  streakTitle: { fontSize: 19, lineHeight: 25, ...cloudFont('extrabold'), color: cloudColors.navy, flexShrink: 1 },
  streakTitleCompact: { fontSize: 16, lineHeight: 22 },
  streakCountPill: {
    backgroundColor: cloudColors.navy, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 6,
  },
  streakCountText: { color: '#FFFFFF', fontSize: 14, lineHeight: 18, ...cloudFont('bold') },
  weekWrap: { position: 'relative', justifyContent: 'center' },
  weekConnector: {
    position: 'absolute', top: 18, left: '7%', right: '7%', height: 4,
    borderRadius: 2, backgroundColor: cloudColors.track,
  },
  week: { flexDirection: 'row', gap: 4, justifyContent: 'space-between' },
  dayCol: { flex: 1, alignItems: 'center', gap: 6 },
  dayCircle: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFFFFF',
    borderWidth: 1.5, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
  },
  dayCircleCompact: { width: 30, height: 30, borderRadius: 15 },
  dayPlayed: { backgroundColor: cloudColors.success, borderColor: cloudColors.success },
  dayToday: { backgroundColor: cloudColors.navy, borderColor: cloudColors.navy },
  dayLeave: { backgroundColor: cloudColors.lav, borderColor: cloudColors.indigo },
  emptyDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: cloudColors.track },
  dayLabel: { fontSize: 13, lineHeight: 17, ...cloudFont('semibold'), color: cloudColors.hint },
  dayLabelToday: { color: cloudColors.navy, ...cloudFont('extrabold') },
  streakBottomRow: { gap: 8 },
  streakFooter: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: cloudColors.sun, borderRadius: 18, paddingVertical: 9, paddingHorizontal: 12,
  },
  footerGiftImg: { width: 22, height: 22 },
  streakFooterText: { color: cloudColors.navy, fontSize: 14, lineHeight: 19, ...cloudFont('semibold'), textAlign: 'center', flexShrink: 1 },
  bestPill: {
    alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: cloudColors.lav, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 6,
  },
  bestText: { color: cloudColors.navy, fontSize: 14, lineHeight: 19, ...cloudFont('bold') },
  medal: { width: 20, height: 20 },
  leaveBtn: {
    alignSelf: 'flex-start', backgroundColor: cloudColors.indigo, borderRadius: 24, paddingHorizontal: 18, minHeight: 48,
    justifyContent: 'center', ...cloudShadow.banner,
  },
  leaveBtnText: { color: '#FFFFFF', ...cloudFont('bold'), fontSize: 15 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2, marginTop: 4 },
  sectionTitle: { fontSize: 22, lineHeight: 28, ...cloudFont('extrabold'), color: cloudColors.navy, letterSpacing: -0.3 },
  sectionTitleCompact: { fontSize: 19, lineHeight: 25 },
  sectionBadge: {
    backgroundColor: cloudColors.navy, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 6,
  },
  sectionBadgeText: { color: '#FFFFFF', fontSize: 14, lineHeight: 18, ...cloudFont('bold') },
  gamesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  gamesGridWide: { gap: 14 },
  gridCard: { flexBasis: '47%', flexGrow: 1, minWidth: 140 },
  gridCardTwoWide: { flexBasis: '47%', maxWidth: '50%' },
  gridCardFourWide: { flexBasis: '22.5%', maxWidth: '25%' },
  gridCardThreeWide: { flexBasis: '30.5%', maxWidth: '33.3%' },
  gridCardFull: { flexBasis: '100%', maxWidth: '100%' },
  gameFace: {
    padding: 12, paddingTop: 16, gap: 8, alignItems: 'center', minHeight: 214,
    justifyContent: 'space-between', overflow: 'hidden', position: 'relative',
    borderWidth: 1.5, ...cloudShadow.card,
  },
  gameFaceCompact: { padding: 10, paddingTop: 12, minHeight: 194, gap: 6 },
  goldenCardFace: { paddingTop: 34 },
  festivalFace: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start',
    minHeight: 114, gap: 14, paddingTop: 18, paddingHorizontal: 16,
  },
  goldenRibbon: {
    position: 'absolute', top: 10, alignSelf: 'center', backgroundColor: cloudColors.navy,
    borderRadius: 99, paddingVertical: 4, paddingHorizontal: 12, alignItems: 'center',
  },
  goldenRibbonText: { color: '#FFE08A', fontSize: 13, lineHeight: 17, ...cloudFont('extrabold') },
  familyRibbon: {
    position: 'absolute', top: 12, right: 12, backgroundColor: cloudColors.heart,
    borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4,
  },
  familyRibbonBelowGold: { top: 34 },
  familyRibbonWithCheck: { right: 44 },
  familyRibbonText: { color: '#FFFFFF', fontSize: 13, lineHeight: 17, ...cloudFont('extrabold') },
  doneCheck: {
    position: 'absolute', top: 10, right: 10, width: 26, height: 26, borderRadius: 13,
    backgroundColor: cloudColors.success, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#FFFFFF',
  },
  doneCheckBelowGold: { top: 32 },
  gameArtPedestal: {
    width: 96, height: 88, alignItems: 'center', justifyContent: 'center', padding: 2,
  },
  gameArtPedestalCompact: { width: 72, height: 66 },
  goldenArtPedestal: {},
  festivalArtBox: { width: 84, height: 84 },
  gameImage: { width: '100%', height: '100%' },
  gameCopy: {
    width: '100%', alignItems: 'center', gap: 4,
  },
  festivalCopy: { flex: 1, alignItems: 'flex-start', gap: 5 },
  festivalTextLeft: { textAlign: 'left' },
  gameTitle: { fontSize: 17, lineHeight: 23, ...cloudFont('extrabold'), textAlign: 'center', color: cloudColors.navy },
  gameSubtitle: { fontSize: 14, lineHeight: 19, ...cloudFont('medium'), textAlign: 'center', color: cloudColors.grey },
  earnedStarsRow: { flexDirection: 'row', gap: 3, alignItems: 'center' },
  miniStarPip: { fontSize: 16, color: cloudColors.gold },
  miniStarMuted: { color: '#D9D6F2' },
  cardCta: {
    marginTop: 4, borderRadius: 99, paddingHorizontal: 14, alignSelf: 'stretch', alignItems: 'center',
    minHeight: 44, justifyContent: 'center', backgroundColor: cloudColors.peach, ...cloudShadow.peach,
  },
  festivalCta: {
    alignSelf: 'flex-start', minWidth: 136, paddingHorizontal: 22,
  },
  cardCtaDone: {
    backgroundColor: 'rgba(255,255,255,0.85)', boxShadow: 'none',
  },
  cardCtaText: { color: cloudColors.navy, fontSize: 15, lineHeight: 20, ...cloudFont('extrabold') },
  cardCtaDoneText: { color: '#23935F' },
  boardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  boardChipCard: {
    flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 12, paddingVertical: 12, borderRadius: 24, minHeight: 64,
    borderWidth: 1.5, minWidth: 140, ...cloudShadow.small,
  },
  boardChipCardFull: { flexBasis: '100%' },
  boardChipCardWide: { flexBasis: '22.5%' },
  boardEmojiOrb: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center',
  },
  boardChipImg: { width: 28, height: 28 },
  boardChipTitle: { fontSize: 15, lineHeight: 20, ...cloudFont('extrabold') },
  boardChipSub: { fontSize: 13, lineHeight: 17, ...cloudFont('semibold'), opacity: 0.8 },
  familyCard: {
    backgroundColor: cloudColors.glass, borderRadius: 28, borderWidth: 1.5,
    borderColor: '#FFFFFF', padding: 16, gap: 10, ...cloudShadow.card,
  },
  familyHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  familyTrophy: { width: 30, height: 30 },
  familyHeaderTitle: { fontSize: 18, lineHeight: 24, ...cloudFont('extrabold'), color: cloudColors.navy },
  familyRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.8)',
  },
  familyRowActive: { backgroundColor: cloudColors.lav },
  familyRankBadge: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  rankGold: { backgroundColor: cloudColors.gold },
  rankSilver: { backgroundColor: '#B7B9D3' },
  familyRankText: { color: '#FFFFFF', fontSize: 14, ...cloudFont('extrabold') },
  familyBarWrap: { flex: 1, gap: 4 },
  familyChildName: { fontSize: 15, lineHeight: 20, ...cloudFont('bold'), color: cloudColors.navy },
  familyBarTrack: { height: 10, borderRadius: 99, backgroundColor: cloudColors.track, overflow: 'hidden' },
  familyBarFill: { height: '100%', borderRadius: 99 },
  familyStarCount: { fontSize: 15, ...cloudFont('extrabold'), color: cloudColors.indigo },
  familyPrivacy: { fontSize: 13, lineHeight: 17, ...cloudFont('semibold'), color: cloudColors.grey, textAlign: 'center', marginTop: 2 },
  label: { fontSize: 16, lineHeight: 21, color: cloudColors.navy, ...cloudFont('bold') },
  stickerBadge: {
    width: 48, height: 48, borderRadius: 16, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center',
  },
  stickerEmoji: { fontSize: 26 },
  stickerName: { fontSize: 14, lineHeight: 19, color: cloudColors.grey, ...cloudFont('semibold') },
  mission: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, minHeight: 68, borderWidth: 1.5, ...cloudShadow.small },
  missionArt: { width: 34, height: 34 },
  missionTitle: { flex: 1, color: cloudColors.navy, ...cloudFont('extrabold') },
  card: { padding: 16, backgroundColor: cloudColors.glass, borderRadius: 24, borderWidth: 1.5, borderColor: '#FFFFFF', gap: 8 },
});
