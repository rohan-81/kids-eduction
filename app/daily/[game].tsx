import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { DAILY_MAP_SHAPES } from '../../src/data/dailyMapData';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { AppIcon } from '../../src/components/AppIcon';
import { AppGlobalBackground } from '../../src/components/common/AppGlobalBackground';
import { Header } from '../../src/components/Header';
import { ClayButton } from '../../src/components/clay';
import { StoryOrderBoard } from '../../src/components/daily/StoryOrderBoard';
import { Glyph } from '../../src/components/fun/KidIcons';
import { useApp } from '../../src/context/AppContext';
import { dailyAnswerKey, dailyCopy, dailyGameTitle, dailyLoadError, dailyQuestion, dailyQuestionSpeech } from '../../src/data/dailyGameContent';
import { dailyAlias, dailyBoardCopy, dailyLeagueLevels, dailyUiCopy } from '../../src/data/dailyBoardCopy';
import { audioService } from '../../src/services/audioService';
import { soundEffects } from '../../src/services/soundEffects';
import { readDailyMeta, readDailyResults, saveDailyResult, type DailyGameMeta } from '../../src/services/dailyGameStorage';
import { availableDailyGames, COINS_PER_DAILY_STAR, DAILY_COIN_LEDGER, dailyClock, dailyUserOffset, goldenGame, nextDailyGame, scoreDailyGame, type DailyGame } from '../../src/utils/dailyGames';
import { mergeBoardWithLocal } from '../../src/utils/dailyBoardLocal';
import { getDailyBoard, markDailyStart, syncDailyResults, type DailyBoard } from '../../src/services/dailyGameApi';
import { formatNumberDigits } from '../../src/utils/languageData';
import { dailyGameTheme, goldenGameTheme } from '../../src/theme/dailyGameTheme';
import { ICON_3D_STAR, REWARD_ART } from '../../src/utils/imageHelper';
import { DailyVisual3D } from '../../src/components/daily/DailyVisual3D';
import { clayInk, clayTones } from '../../src/theme/clayTheme';
import { answerTileFace, answerPlate } from '../../src/components/games/gameTiles';
import { FestivalSeekBoard } from '../../src/components/daily/FestivalSeekBoard';
import { AppleArt, BallArt, BananaArt, BearCubArt, CarArt, FishArt, FlowerArt, StarArt, SunArt } from '../../src/components/art3d/Art3D';

const BULB_3D = require('../../assets/images/3d_style/new_icon_bulb.webp');
const CROWN_3D = require('../../assets/images/magic/ui_crown.webp');

const countArt = {
  '🍎': AppleArt, '⚽': BallArt, '🍌': BananaArt, '🧸': BearCubArt, '🚗': CarArt,
  '🐟': FishArt, '🌸': FlowerArt, '⭐': StarArt, '☀️': SunArt,
};
const answerHeading = { en: 'Choose an answer', gu: 'જવાબ પસંદ કરો', hi: 'जवाब चुनो' };
const ROUND_SECONDS = 60;
const finishCopy = {
  gu: { result: 'શાબાશ!', zeroResult: 'કોઈ વાંધો નહીં!', all: 'આજની બધી રમતો પૂરી!', next: 'આગલી રમત', hub: 'આજની રમત પર પાછા જાઓ', sequence: 'વાર્તાનો સાચો ક્રમ', picked: 'ચિત્રો પસંદ કર્યાં' },
  hi: { result: 'शाबाश!', zeroResult: 'अच्छी कोशिश!', all: 'आज के सभी खेल पूरे!', next: 'अगला खेल', hub: 'आज के खेलों पर वापस जाएँ', sequence: 'कहानी का सही क्रम', picked: 'चित्र चुने' },
  en: { result: 'Well Done!', zeroResult: 'Good Try!', all: 'Today’s games are complete!', next: 'Next Game', hub: 'Back to today’s games', sequence: 'The story in order', picked: 'Pictures selected' },
};

function formatStopwatch(ms: number) {
  const clamped = Math.max(0, ms);
  const mins = String(Math.floor(clamped / 60_000)).padStart(2, '0');
  const secs = String(Math.floor((clamped % 60_000) / 1000)).padStart(2, '0');
  const tenths = String(Math.floor((clamped % 1000) / 100));
  return `${mins}:${secs}.${tenths}`;
}

export default function DailyGameRoute() {
  const { game } = useLocalSearchParams<{ game: string }>();
  const { currentUser, activeProfileId, ageGroup, isLoading } = useApp();
  const scope = `${currentUser?.id ?? 'guest'}:${activeProfileId}`;
  const selected = availableDailyGames(ageGroup).find(item => item === game);
  if (isLoading) return null;
  return selected ? <Game key={`${scope}:${selected}`} game={selected} scope={scope} /> : <Redirect href="/daily" />;
}

function Game({ game, scope }: { game: DailyGame; scope: string }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const ultraCompact = width < 330;
  const wide = width >= 680;
  const { language, ageGroup, soundEnabled, speak, claimLocalCoinReward, currentUser, activeProfileId, progress } = useApp();
  const copy = dailyCopy[language];
  const boardCopy = dailyBoardCopy[language];
  const ui = dailyUiCopy[language];
  const child = currentUser ? Number(activeProfileId) || undefined : undefined;
  const endCopy = finishCopy[language];
  const [day] = useState(() => dailyClock().day);
  const [load, setLoad] = useState({ attempt: 0, status: 'loading' as 'loading' | 'ready' | 'error' });
  const [stars, setStars] = useState<number>();
  const [todayResults, setTodayResults] = useState<Partial<Record<DailyGame, number>>>({});
  const dailyMetaRef = useRef<Partial<Record<DailyGame, DailyGameMeta>>>({});
  const [feedback, setFeedback] = useState('');
  const [remainingSeconds, setRemainingSeconds] = useState(ROUND_SECONDS);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [finalTimeMs, setFinalTimeMs] = useState<number>();
  const [timedOut, setTimedOut] = useState(false);
  const [board, setBoard] = useState<DailyBoard>();
  const [hints, setHints] = useState(0);
  const [hasRetried, setHasRetried] = useState(false);
  const [reveal, setReveal] = useState(0);
  const [highlightedCount, setHighlightedCount] = useState(-1);
  const retry = useRef(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [storyReset, setStoryReset] = useState(0);
  const [draggingStory, setDraggingStory] = useState(false);
  const selection = useRef<string[]>([]);
  const [pending, setPending] = useState(false);
  const saving = useRef(false);
  const spoken = useRef(false);
  const mounted = useRef(false);
  const answerStartedAt = useRef<number | undefined>(undefined);
  const questionOpenedAt = useRef(Date.now());
  const timeoutHandled = useRef(false);
  const questionVariant = dailyUserOffset(child ?? scope);
  const question = dailyQuestion(game, day + questionVariant, language, ageGroup);
  const golden = goldenGame(day, ageGroup) === game;
  const tone = golden ? goldenGameTheme : dailyGameTheme[game];
  const count = question.count ?? 0;
  const CountArt = countArt[question.visual as keyof typeof countArt];
  const ready = load.status === 'ready';
  const showTimer = ageGroup === '6-8' && ready && stars === undefined;

  useFocusEffect(useCallback(() => {
    let active = true;
    const refresh = () => getDailyBoard(ageGroup, 'world', 'today', child, game)
      .then(value => { if (active) setBoard(value); }).catch(() => {});
    void refresh();
    const timer = setInterval(refresh, 30_000);
    return () => { active = false; clearInterval(timer); };
  }, [ageGroup, child, game]));

  useEffect(() => {
    if (!ready || stars !== undefined) return;
    const tick = () => {
      const now = Date.now();
      if (answerStartedAt.current === undefined && now - questionOpenedAt.current >= 12_000) {
        answerStartedAt.current = now;
      }
      if (answerStartedAt.current !== undefined) {
        if (showTimer) {
          setRemainingSeconds(Math.max(0, ROUND_SECONDS - Math.floor((now - answerStartedAt.current) / 1000)));
        }
        setElapsedMs(Math.max(0, now - answerStartedAt.current));
      } else {
        setElapsedMs(0);
      }
    };
    const interval = setInterval(tick, 150);
    return () => clearInterval(interval);
  }, [ready, stars, showTimer]);

  useFocusEffect(useCallback(() => {
    const checkDay = () => {
      if (dailyClock().day !== day) router.replace('/daily');
    };
    checkDay();
    const timer = setInterval(checkDay, 1000);
    return () => clearInterval(timer);
  }, [day, router]));

  useEffect(() => {
    if (!soundEnabled) answerStartedAt.current ??= Date.now();
  }, [soundEnabled]);

  function playSpeech(text: string, done?: () => void) {
    if (!soundEnabled) {
      done?.();
      return;
    }
    speak(text, language, done);
  }

  useEffect(() => {
    let active = true;
    mounted.current = true;
    const attempt = load.attempt;
    Promise.all([readDailyResults(scope), readDailyMeta(scope)]).then(([results, allMeta]) => {
      if (active) {
        const dayResults = results[day] ?? {};
        const dayMeta = allMeta[day] ?? {};
        dailyMetaRef.current = dayMeta;
        setStars(dayResults[game]);
        setTodayResults(dayResults);
        if (dayResults[game] !== undefined) {
          setBoard(prev => prev ?? mergeBoardWithLocal(
            { entries: [], players: 0, my_place: null, level: null, my_points: null, would_place: null },
            { todayDay: day, ageGroup, period: 'today', game, results: { [day]: dayResults }, meta: { [day]: dayMeta } },
          ).board);
        }
        questionOpenedAt.current = Date.now();
        if (child && results[day]?.[game] === undefined) void markDailyStart(child, day, game);
        setLoad({ attempt, status: 'ready' });
      }
    }).catch(() => { if (active) setLoad({ attempt, status: 'error' }); });
    return () => { active = false; mounted.current = false; void audioService.stop(); };
  }, [scope, day, game, ageGroup, load.attempt, child]);

  useEffect(() => {
    if (game !== 'picture' || !ready || stars !== undefined) return;
    const timer = setInterval(() => setReveal(value => Math.min(8, value + 1)), 900);
    return () => clearInterval(timer);
  }, [game, ready, stars]);

  useEffect(() => {
    if (!hints || !count || stars !== undefined) return;
    let index = 0;
    const timer = setInterval(() => {
      setHighlightedCount(index);
      index += 1;
      if (index === count) clearInterval(timer);
    }, 350);
    return () => clearInterval(timer);
  }, [hints, count, stars]);

  function readQuestion() {
    playSpeech(dailyQuestionSpeech(question, ageGroup), () => {
      answerStartedAt.current ??= Date.now();
    });
  }

  useEffect(() => {
    if (ready && stars === undefined && !spoken.current) {
      spoken.current = true;
      readQuestion();
    }
  });

  async function finish(answer: string | null) {
    if (saving.current || stars !== undefined) return;
    if (dailyClock().day !== day) {
      router.replace('/daily');
      return;
    }
    const timeMs = Math.min(86_400_000, Math.max(0, Date.now() - (answerStartedAt.current ?? questionOpenedAt.current)));
    const correct = answer === question.answer;
    const wrongLabel = language === 'gu' ? 'ખોટો જવાબ' : language === 'hi' ? 'गलत जवाब' : 'Wrong answer';
    if (answer !== null && !correct && !retry.current) {
      retry.current = true;
      setHasRetried(true);
      selection.current = [];
      setSelected([]);
      setStoryReset(value => value + 1);
      const retryMsg = `${wrongLabel}! ${copy.retry}`;
      setFeedback(retryMsg);
      soundEffects.playWrongSound();
      playSpeech(retryMsg);
      return;
    }
    const speedBonus = ageGroup === '6-8' && timeMs < 20_000;
    const score = scoreDailyGame(correct, hints, retry.current, golden, speedBonus);
    const speed = ageGroup === '6-8' ? Math.max(0, 20 - Math.floor((timeMs * 20) / 30_000)) : 20;
    const estimatedPoints = correct ? (60 + (2 - hints) * 10 + speed) * (golden ? 2 : 1) : (answer !== null ? 10 : 0);
    const answerLabel = question.options.find(option => option.id === question.answer)?.label;
    const message = correct
      ? copy.correct
      : answer === null
        ? (answerLabel ? [copy.answer, answerLabel].join(' · ') : endCopy.zeroResult)
        : [wrongLabel, [copy.answer, answerLabel].filter(Boolean).join(' · ')].filter(Boolean).join('. ');
    saving.current = true;
    setPending(true);
    try {
      const metaEntry: DailyGameMeta = { stars: score, points: estimatedPoints, time_ms: timeMs, hints };
      const saved = await saveDailyResult(scope, day, game, score, child ? {
        answer: dailyAnswerKey(game, answer), hints, retry: retry.current, time_ms: timeMs, variant: questionVariant,
      } : undefined, metaEntry);
      if (!mounted.current) return;
      if (saved) {
        const nextDayResults = { ...todayResults, [game]: score };
        const nextDayMeta = { ...dailyMetaRef.current, [game]: metaEntry };
        dailyMetaRef.current = nextDayMeta;
        setFinalTimeMs(timeMs);
        setStars(score);
        setTodayResults(nextDayResults);
        setFeedback(message);
        setBoard(prev => mergeBoardWithLocal(
          prev ?? { entries: [], players: 0, my_place: null, level: null, my_points: null, would_place: null },
          { todayDay: day, ageGroup, period: 'today', game, results: { [day]: nextDayResults }, meta: { [day]: nextDayMeta } },
        ).board);
        if (correct) soundEffects.playCorrectSound();
        else if (answer !== null) soundEffects.playWrongSound();
        playSpeech(message);
        if (score) {
          void claimLocalCoinReward(DAILY_COIN_LEDGER, `${scope}:${day}:${game}`, score * COINS_PER_DAILY_STAR, score).catch(() => {});
        }
        if (child) {
          void syncDailyResults(scope, child).then(async results => {
            if (mounted.current) {
              setTodayResults(results[day] ?? {});
              setStars(results[day]?.[game] ?? score);
            }
            const value = await getDailyBoard(ageGroup, 'world', 'today', child, game);
            if (mounted.current) setBoard(value);
          }).catch(() => {});
        }
      } else {
        router.replace('/daily');
      }
    } catch {
      if (mounted.current) {
        setFeedback(copy.error);
        selection.current = [];
        setSelected([]);
      }
    } finally {
      saving.current = false;
      if (mounted.current) setPending(false);
    }
  }

  // When the bonus timer runs out the child can still answer; only the speed bonus is lost.
  useEffect(() => {
    if (!showTimer || remainingSeconds > 0 || timeoutHandled.current) return;
    timeoutHandled.current = true;
    setTimedOut(true);
  }, [showTimer, remainingSeconds]);

  function pick(id: string) {
    if (saving.current || stars !== undefined || selection.current.includes(id)) return;
    if (!question.sequence) {
      void finish(id);
      return;
    }
    const next = [...selection.current, id];
    selection.current = next;
    setSelected(next);
    if (next.length === question.options.length) void finish(next.join(','));
  }

  const allAllowed = availableDailyGames(ageGroup);
  const doneCount = allAllowed.filter(item => todayResults[item] !== undefined).length;
  const nextGame = nextDailyGame(game, todayResults, ageGroup);
  const gameTitle = dailyGameTitle(game, language);
  const leader = board?.entries[0];
  const leaderAlias = leader ? dailyAlias(leader.alias, language) : undefined;
  const leaderTargetMs = leader?.time_ms ?? 15_000;
  const raceRatio = Math.min(1, elapsedMs / Math.max(3000, leaderTargetMs));
  const isAheadOfLeader = leader?.time_ms != null ? elapsedMs <= leader.time_ms : elapsedMs <= 12_000;
  const boardLink = () => router.push({ pathname: '/daily/leaderboard', params: { view: 'podium', game } });
  const storyFrames = question.options.filter(option => 'image' in option)
    .sort((a, b) => Number(a.id) - Number(b.id));

  const correctOption = question.options.find(option => option.id === question.answer);
  const earnableStars = hasRetried ? 1 : Math.max(1, 3 - hints);
  const shownStarsCount = stars === undefined ? 0 : Math.min(3, Math.max(0, Math.round(stars / (golden ? 2 : 1))));
  const shownSpeedPoints = ageGroup === '6-8' ? Math.max(0, 20 - Math.floor(((finalTimeMs ?? 0) * 20) / 30_000)) : 20;
  const displayPoints = board?.my_points ?? (stars ? (60 + (2 - hints) * 10 + shownSpeedPoints) * (golden ? 2 : 1) : 10);
  const displayTimeSec = ((board?.my_time_ms ?? finalTimeMs ?? elapsedMs) / 1000).toFixed(1);
  const displayHints = board?.my_hints ?? hints;
  const topFiveEntries = (board?.entries ?? []).slice(0, 5);
  const myAlias = board?.my_entry ? dailyAlias(board.my_entry.alias, language) : undefined;
  const myRank = board?.my_place ?? board?.would_place ?? null;
  const leagueName = dailyLeagueLevels[language][board?.level ?? 0];

  return (
    <SafeAreaView style={styles.screen}>
      <AppGlobalBackground id="dailyGameBgGrad" />
      <View style={styles.header}><Header title={gameTitle} backHref="/daily" showStars /></View>
      <ScrollView key={stars === undefined ? 'play' : 'result'} scrollEnabled={!draggingStory} contentContainerStyle={styles.content}>
        <View style={[styles.board, wide && styles.boardWide]}>
          {load.status === 'loading' && <ActivityIndicator color={clayTones.coral.d} />}
          {load.status === 'error' && <>
            <Text accessibilityRole="alert">{dailyLoadError[language]}</Text>
            <Pressable accessibilityRole="button" style={styles.option} onPress={() =>
              setLoad(current => ({ attempt: current.attempt + 1, status: 'loading' }))}>
              <Text style={styles.buttonText}>{copy.retry}</Text>
            </Pressable>
          </>}

          {/* PLAY MODE (Imgs 2 & 3) */}
          {ready && stars === undefined ? <>
            {/* Live Challenger & Race HUD (Img 3) */}
            {(leaderAlias || showTimer || elapsedMs > 0) && (
              <View style={styles.raceHud}>
                <View style={styles.raceRow}>
                  <Pressable accessibilityRole="button" onPress={boardLink} style={styles.raceLeaderBox}>
                    {leaderAlias ? (
                      <>
                        <Image source={leaderAlias.art} style={styles.raceAvatarImg} contentFit="contain" />
                        <View style={styles.raceLeaderMeta}>
                          <Text style={styles.raceLeaderLabel} numberOfLines={1}>
                            {ui.todayFirst}: {leader?.time_ms != null ? `${formatNumberDigits((leader.time_ms / 1000).toFixed(1), language)} ${boardCopy.seconds}` : '—'}
                          </Text>
                          <Text style={styles.raceLeaderName} numberOfLines={1}>{leaderAlias.name}</Text>
                        </View>
                      </>
                    ) : (
                      <>
                        <Image source={REWARD_ART.trophy} style={styles.raceAvatarImg} contentFit="contain" />
                        <View style={styles.raceLeaderMeta}>
                          <Text style={styles.raceLeaderLabel}>{ui.chaseLeader}</Text>
                          <Text style={styles.raceLeaderName}>{boardCopy.winner}</Text>
                        </View>
                      </>
                    )}
                  </Pressable>

                  <View style={styles.raceTimerPill}>
                    <Glyph name="clock" size={16} color="#FFFFFF" strokeWidth={2.5} />
                    <View>
                      <Text style={styles.raceTimerCaption}>{ui.yourTime}</Text>
                      <Text style={styles.raceTimerValue}>
                        {formatNumberDigits(showTimer && remainingSeconds <= 15
                          ? `${remainingSeconds} ${boardCopy.seconds}`
                          : formatStopwatch(elapsedMs), language)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.racePlaceBox}>
                    <Text style={styles.racePlaceLabel}>{ui.yourPlace}</Text>
                    <Text style={styles.racePlaceVal}>—</Text>
                  </View>
                </View>

                {leader && (
                  <View style={styles.raceBarWrap}>
                    <View style={styles.raceTrack}>
                      <View style={[styles.raceFill, { width: `${Math.max(12, Math.round(raceRatio * 100))}%`, backgroundColor: isAheadOfLeader ? clayTones.green.c : clayTones.orange.c }]} />
                    </View>
                    {isAheadOfLeader && (
                      <View style={styles.aheadPill}>
                        <Text style={styles.aheadText}>{ui.aheadOfLeader}</Text>
                      </View>
                    )}
                  </View>
                )}
              </View>
            )}

            {/* Golden Question Floating Pill + Lightbulb Question Card (Imgs 2 & 3) */}
            <View style={styles.questionSection}>
              {golden && (
                <View style={styles.golden}>
                  <Glyph name="star" size={14} color="#FFFFFF" strokeWidth={2.5} />
                  <Text style={styles.goldenText}>{copy.golden} • {formatNumberDigits(2, language)}× {ui.starsSuffix}</Text>
                  <Glyph name="star" size={14} color="#FFFFFF" strokeWidth={2.5} />
                </View>
              )}

              <View style={[styles.questionCard, golden && styles.questionCardGolden, wide && styles.questionCardWide]}>
                <View style={styles.questionOrb}>
                  <Image source={golden ? ICON_3D_STAR : BULB_3D} style={styles.questionOrbImg} contentFit="contain" />
                </View>
                {(() => {
                  const rawPrompt = question.storyTitle ?? question.prompt;
                  const dotIdx = !question.storyTitle ? rawPrompt.indexOf(' · ') : -1;
                  if (dotIdx !== -1) {
                    const heading = rawPrompt.slice(0, dotIdx).trim();
                    const target = rawPrompt.slice(dotIdx + 3).trim();
                    return (
                      <View style={styles.questionSplitWrap}>
                        <Text accessibilityRole="header" style={[styles.questionText, wide && styles.questionTextWide]}>
                          {heading}
                        </Text>
                        {!!target && (
                          <View style={styles.targetWordPill}>
                            <Text style={[styles.targetWordText, wide && styles.targetWordTextWide]}>
                              {target}
                            </Text>
                          </View>
                        )}
                      </View>
                    );
                  }
                  return (
                    <Text accessibilityRole="header" style={[styles.questionText, wide && styles.questionTextWide]}>
                      {rawPrompt}
                    </Text>
                  );
                })()}
                {question.storyTitle && <Text style={styles.questionInstruction}>{copy.storyPrompt}</Text>}
                {question.scene && <Text style={styles.questionInstruction}>{question.scene}</Text>}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={copy.listen}
                  onPress={readQuestion}
                  style={({ pressed }) => [styles.listenPill, pressed && styles.highlight]}
                >
                  <AppIcon name="speaker" size={18} />
                  <Text style={styles.listenPillText}>{copy.listen}</Text>
                </Pressable>
              </View>
            </View>

            {question.image && (
              <Image source={question.image} style={styles.picture} contentFit="contain"
                blurRadius={stars === undefined ? Math.max(0, 8 - reveal - hints * 4) : 0} />
            )}

            {count ? (
              <View style={[styles.stage, { borderColor: tone.border }]}>
                <View style={styles.awning} aria-hidden>
                  {Array.from({ length: 10 }, (_, index) => (
                    <View key={index} style={[styles.stripe, { backgroundColor: index % 2 ? '#FFF7DF' : tone.lip }]} />
                  ))}
                </View>
                <View style={[styles.items, styles.countBoard, wide && styles.countBoardWide, { backgroundColor: '#FFF8EE' }]}>
                  {Array.from({ length: count }, (_, i) => (
                    <View key={i} style={[styles.countItem, wide && styles.countItemWide, stars === undefined && i === highlightedCount && styles.highlight]}>
                      {CountArt ? <CountArt size={wide ? 75 : 53} /> : <Text style={styles.item}>{question.visual}</Text>}
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {game !== 'story' && <Text style={styles.answerHeading}>{answerHeading[language]}</Text>}

            {game === 'story' ? (
              <StoryOrderBoard key={storyReset} frames={question.options} language={language}
                highlightedId={hints > 0 ? '1' : undefined} disabled={pending || remainingSeconds === 0}
                onDragChange={setDraggingStory} onSubmit={answer => void finish(answer)} />
            ) : question.sceneIndex !== undefined ? (
              <FestivalSeekBoard sceneIndex={question.sceneIndex} options={question.options}
                highlightedId={hints > 0 ? question.answer : undefined}
                disabled={pending || remainingSeconds === 0} onPick={pick} />
            ) : question.mapRegion ? (
              <View style={[styles.map, compact && styles.mapCompact, wide && styles.mapWide]}>
                <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <Path d={DAILY_MAP_SHAPES[question.mapRegion]} fill="#A5E496" stroke={clayTones.green.d} strokeWidth="0.9" />
                </Svg>
                {question.options.map((option, index) => option.position && (
                  <Pressable key={option.id} accessibilityRole="button"
                    accessibilityLabel={gameTitle + ' ' + formatNumberDigits(index + 1, language)}
                    disabled={pending} onPress={() => pick(option.id)}
                    style={[styles.mapPin, { left: `${option.position[0]}%`, top: `${option.position[1]}%` },
                      hints > 0 && option.id === question.answer && styles.highlight]}>
                    <Text style={styles.mapPinText}>{formatNumberDigits(index + 1, language)}</Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <View style={[styles.gridOptions, game === 'scale' && styles.scaleScene]}>
                {game === 'scale' && (
                  <View aria-hidden pointerEvents="none" style={styles.scaleStand}>
                    <View style={[styles.scaleBeam, hints > 0 && !question.sequence && {
                      transform: [{ rotate: question.options[0]?.id === question.answer ? '-5deg' : '5deg' }],
                    }]} />
                    <View style={styles.scaleFulcrum} />
                  </View>
                )}
                {question.options.map((option, index) => {
                  const isPicked = selected.includes(option.id);
                  return (
                    <Pressable key={option.id}
                      accessibilityRole="button"
                      accessibilityLabel={option.label || `${gameTitle} ${formatNumberDigits(index + 1, language)}`}
                      disabled={pending || stars !== undefined || isPicked}
                      onPress={() => pick(option.id)}
                      style={({ pressed }) => [
                        styles.optionGridCard,
                        ultraCompact && styles.optionGridCardFull,
                        answerTileFace(index, isPicked ? 'picked' : 'idle', 26),
                        pressed && styles.optionPressed,
                      ]}>
                      <View style={[answerPlate(isPicked ? 'picked' : 'idle', 20), styles.optionPlate]}>
                      {'image' in option && option.image ? <Image source={option.image} style={styles.scene} contentFit="cover" /> : null}
                      {option.visual ? (
                        <View style={styles.option3dWrap}>
                          <DailyVisual3D visual={option.visual} size={compact ? 52 : 64} />
                        </View>
                      ) : null}
                      {option.label ? (
                        <Text style={game === 'count' ? styles.numberOption : styles.buttonText} numberOfLines={2}>
                          {game === 'count' ? option.label.replace(/[^0-9૦-૯०-९]/g, '') || option.label : option.label}
                        </Text>
                      ) : null}
                      </View>
                      {isPicked && (
                        <View style={styles.selectionBadge}>
                          <Text style={styles.stepNumber}>{formatNumberDigits(selected.indexOf(option.id) + 1, language)}</Text>
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            )}

            {!!hints && !!question.hints?.length && (
              <View style={styles.hintBubble}>
                <Text accessibilityLiveRegion="polite" style={styles.hintBubbleText}>💡 {question.hints[hints - 1]}</Text>
              </View>
            )}

            {/* Orange Glossy Hint CTA + Skip (Imgs 2 & 3) */}
            <View style={styles.toolbar}>
              <Pressable accessibilityRole="button" style={[styles.hintCta, hints === 2 && styles.disabled]} disabled={pending || hints === 2}
                onPress={() => {
                  if (question.hints?.[hints]) playSpeech(question.hints[hints]);
                  setHints(value => Math.min(2, value + 1));
                }}>
                <Image source={BULB_3D} style={styles.hintCtaImg} contentFit="contain" />
                <Text style={styles.hintCtaText}>{ui.getHint}</Text>
                <View style={styles.hintCountPill}>
                  <Text style={styles.hintCountText}>{formatNumberDigits(2 - hints, language)} {ui.left}</Text>
                </View>
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.skipBtn} disabled={pending} onPress={() => void finish(null)}>
                <Text style={styles.skipBtnText}>{copy.skip}</Text>
                <Glyph name="next" size={16} color={clayInk.sub} strokeWidth={2.3} />
              </Pressable>
            </View>
          </> : null}

          {stars === undefined && !!feedback && (
            <Text accessibilityLiveRegion="polite" style={[styles.buttonText, styles.feedback]}>{feedback}</Text>
          )}

          {/* RESULT VIEW — Img 4 ("શાબાશ!" Celebratory Modal Card) */}
          {stars !== undefined && <>
            <View style={styles.resultTop}>
              <View style={styles.resultStarsRow}>
                {[1, 2, 3].map(idx => (
                  <View key={idx} style={idx === 2 ? styles.centerResultStar : styles.sideResultStar}>
                    <Image
                      source={ICON_3D_STAR}
                      style={[styles.resultStarImg, idx === 2 && styles.resultCenterStarImg, idx > shownStarsCount && styles.resultStarMuted]}
                      contentFit="contain"
                    />
                  </View>
                ))}
              </View>
              <Text accessibilityRole="header" style={styles.resultHeadline}>
                {stars > 0 ? endCopy.result : endCopy.zeroResult}
              </Text>
              {timedOut && <Text style={styles.timeoutNote}>{boardCopy.outOfTime}</Text>}
              {game !== 'story' && (
                <View style={styles.answerPill}>
                  {correctOption?.visual ? <DailyVisual3D visual={correctOption.visual} size={24} /> : null}
                  <Text style={styles.answerPillText} numberOfLines={2}>
                    {ui.rightAnswer}: {correctOption?.label || gameTitle} ✓
                  </Text>
                </View>
              )}
            </View>

            {/* 3-Column Stats Row: Points, Time, Hints (Img 4) */}
            <View style={styles.statsRow}>
              <View style={styles.statCell}>
                <Text style={styles.statLabel}>{ui.points}</Text>
                <Text style={styles.statValue}>{formatNumberDigits(displayPoints, language)}</Text>
                {golden && (
                  <View style={styles.goldenTag}><Text style={styles.goldenTagText}>{ui.golden2x}</Text></View>
                )}
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCell}>
                <Text style={styles.statLabel}>{ui.time}</Text>
                <Text style={styles.statValue}>{formatNumberDigits(displayTimeSec, language)} {boardCopy.seconds}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCell}>
                <Text style={styles.statLabel}>{ui.hints}</Text>
                <Text style={styles.statValue}>{formatNumberDigits(displayHints, language)}</Text>
              </View>
            </View>

            {/* Purple Rank Banner with Top Players Link */}
            <Pressable accessibilityRole="button" style={styles.rankBanner} onPress={boardLink}>
              <Image source={CROWN_3D} style={styles.rankCrown} contentFit="contain" />
              <View style={styles.rankBannerCopy}>
                <Text style={styles.rankBannerTitle}>
                  {myRank != null ? `${ui.yourPlaceToday} #${formatNumberDigits(myRank, language)}` : boardCopy.view}
                </Text>
                <Text style={styles.rankBannerSub}>
                  {board?.players
                    ? `${formatNumberDigits(board.players, language)} ${ui.outOfKids} • ${leagueName} ${ui.leagueSuffix}`
                    : `${leagueName} ${ui.leagueSuffix}`}
                </Text>
              </View>
              <View style={styles.rankBannerLinkPill}>
                <Text style={styles.rankBannerLinkText}>{ui.viewTopPlayers} ›</Text>
              </View>
            </Pressable>

            {/* Embedded Today's Top 5 Mini-Leaderboard */}
            {topFiveEntries.length > 0 && (
              <View style={styles.topFiveCard}>
                <View style={styles.topFiveHeader}>
                  <Text style={styles.topFiveTitle}>{gameTitle} • {ui.topFiveTitle}</Text>
                  <View style={styles.topFiveRight}>
                    <Text style={styles.topFiveCols}>{ui.ptsShort}</Text>
                    <Pressable accessibilityRole="link" onPress={boardLink} style={styles.topFiveLinkBtn}>
                      <Text style={styles.topFiveLinkText}>{ui.viewTopPlayers} →</Text>
                    </Pressable>
                  </View>
                </View>
                {topFiveEntries.map(entry => {
                  const alias = dailyAlias(entry.alias, language);
                  const isMine = myAlias ? entry.alias === board?.my_entry?.alias : false;
                  const playerName = (isMine && (progress.childName || entry.display_name)) || entry.display_name || alias.name;
                  return (
                    <View key={`${entry.rank}:${entry.alias}`} style={[styles.topFiveRow, isMine && styles.topFiveRowMine]}>
                      <View style={[styles.miniRankBadge, entry.rank === 1 && styles.miniRankGold]}>
                        <Text style={[styles.miniRankText, entry.rank === 1 && styles.miniRankGoldText]}>
                          {formatNumberDigits(entry.rank, language)}
                        </Text>
                      </View>
                      <Image source={alias.art} style={styles.miniAvatarImg} contentFit="contain" />
                      <View style={styles.miniNameWrap}>
                        {isMine && <View style={styles.youTag}><Text style={styles.youTagText}>{ui.youBadge}</Text></View>}
                        <Text style={styles.miniName} numberOfLines={1}>{playerName}</Text>
                        {isMine && entry.rank === 1 && (
                          <View style={styles.recordTag}><Text style={styles.recordTagText}>{ui.newRecord}</Text></View>
                        )}
                      </View>
                      <Text style={styles.miniPoints}>{formatNumberDigits(entry.points, language)}</Text>
                      <Text style={styles.miniTime}>
                        {entry.time_ms != null ? `${formatNumberDigits((entry.time_ms / 1000).toFixed(1), language)} ${boardCopy.seconds}` : '—'}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Status Chips Row (Img 4) */}
            <View style={styles.chipsRow}>
              <View style={styles.leagueChip}>
                <Text style={styles.leagueChipText}>⬆ {leagueName} {ui.leagueSuffix}{myRank != null ? ` (#${formatNumberDigits(myRank, language)})` : ''}</Text>
              </View>
              <View style={styles.countChip}>
                <Text style={styles.countChipText}>🎮 {formatNumberDigits(doneCount, language)}/{formatNumberDigits(allAllowed.length, language)} {ui.gamesTodayChip}</Text>
              </View>
            </View>

            {/* Story Sequence Recap */}
            {question.storyTitle && (
              <View style={styles.storyRecap}>
                <Text style={styles.recapTitle}>{question.storyTitle}</Text>
                <Text style={styles.recapCaption}>{endCopy.sequence}</Text>
                <View style={styles.filmstrip}>
                  {storyFrames.map((frame, index) => (
                    <View key={frame.id} style={styles.filmFrame}>
                      <Image source={'image' in frame && typeof frame.image === 'number' ? frame.image : undefined} contentFit="cover" style={styles.filmImage} />
                      <View style={styles.stepBadge}><Text style={styles.stepNumber}>{formatNumberDigits(index + 1, language)}</Text></View>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Gold Next Game CTA */}
            <View style={styles.resultActions}>
              <View>
                {nextGame ? (
                  <ClayButton tone="sun" size="lg" numberOfLines={2}
                    title={`${ui.nextGameCta} · ${dailyGameTitle(nextGame, language)}`}
                    icon={<Glyph name="next" size={19} color="#5D3202" strokeWidth={2.6} />}
                    onPress={() => {
                      if (dailyClock().day !== day) {
                        router.dismissTo('/daily');
                        return;
                      }
                      router.replace({ pathname: '/daily/[game]', params: { game: nextGame } });
                    }} />
                ) : (
                  <ClayButton tone="mint" size="lg" numberOfLines={2}
                    title={endCopy.hub}
                    icon={<Glyph name="home" size={18} color="#153A2D" strokeWidth={2.3} />}
                    onPress={() => router.dismissTo('/daily')} />
                )}
              </View>
            </View>
          </>}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: 'transparent' },
  header: { width: '100%', maxWidth: 844, alignSelf: 'center' },
  content: { paddingHorizontal: 14, paddingBottom: 28, width: '100%', maxWidth: 844, alignSelf: 'center' },
  board: { padding: 2, paddingBottom: 18, gap: 14 },
  boardWide: { padding: 6, paddingBottom: 24, gap: 18 },
  raceHud: {
    backgroundColor: '#FFFFFF', borderRadius: 24, borderTopWidth: 2, borderTopColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: '#DCE6F7',
    padding: 8, gap: 7, shadowColor: '#32235A', shadowOffset: { width: 2, height: 8 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 3,
  },
  raceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  raceLeaderBox: {
    flex: 1, minWidth: 130, flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#FFF6E6', borderRadius: 18, padding: 7, borderBottomWidth: 3, borderBottomColor: '#F2DFC2',
  },
  raceAvatarImg: { width: 28, height: 28, borderRadius: 14 },
  raceLeaderMeta: { flex: 1, minWidth: 0 },
  raceLeaderLabel: { fontSize: 13, fontWeight: '800', color: clayInk.sub },
  raceLeaderName: { fontSize: 15, fontWeight: '900', color: clayInk.ink },
  raceTimerPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: clayTones.sky.c, borderTopWidth: 2, borderTopColor: clayTones.sky.hi, borderBottomWidth: 4, borderBottomColor: clayTones.sky.d,
    borderRadius: 18, paddingHorizontal: 10, paddingVertical: 6,
  },
  raceTimerCaption: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  raceTimerValue: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', fontVariant: ['tabular-nums'], textShadowColor: clayTones.sky.d, textShadowOffset: { width: 0, height: 1.5 }, textShadowRadius: 1 },
  racePlaceBox: { alignItems: 'center', paddingHorizontal: 8 },
  racePlaceLabel: { fontSize: 13, fontWeight: '800', color: clayInk.sub },
  racePlaceVal: { fontSize: 17, fontWeight: '900', color: clayInk.ink },
  raceBarWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  raceTrack: { flex: 1, height: 14, borderRadius: 99, backgroundColor: '#EEF2FA', overflow: 'hidden' },
  raceFill: { height: '100%', borderRadius: 99 },
  aheadPill: { backgroundColor: clayTones.green.c, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2, borderBottomWidth: 3, borderBottomColor: clayTones.green.d },
  aheadText: { color: clayTones.green.ink, fontSize: 13, fontWeight: '900' },
  questionSection: { alignItems: 'center', gap: 6, paddingTop: 2 },
  golden: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 5,
    borderRadius: 99, backgroundColor: clayTones.button.c, borderTopWidth: 2, borderTopColor: clayTones.button.hi, borderBottomWidth: 4, borderBottomColor: clayTones.button.d,
  },
  goldenText: { fontSize: 15, fontWeight: '900', color: clayTones.button.ink },
  questionCard: {
    width: '100%', marginTop: 14, borderRadius: 30, borderTopWidth: 2, borderTopColor: '#FFFFFF', borderBottomWidth: 7, borderBottomColor: '#DCE6F7',
    backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingTop: 30, paddingBottom: 14,
    alignItems: 'center', gap: 8,
    shadowColor: '#32235A', shadowOffset: { width: 3, height: 10 }, shadowOpacity: 0.12, shadowRadius: 14, elevation: 5,
  },
  questionCardGolden: { borderBottomColor: clayTones.button.d, backgroundColor: '#FFFBEA' },
  questionCardWide: { paddingHorizontal: 28, paddingTop: 30 },
  questionOrb: {
    position: 'absolute', top: -24, width: 52, height: 52, borderRadius: 26,
    backgroundColor: clayTones.button.c, borderTopWidth: 2, borderTopColor: clayTones.button.hi, borderBottomWidth: 5, borderBottomColor: clayTones.button.d,
    alignItems: 'center', justifyContent: 'center',
  },
  questionOrbImg: { width: 32, height: 32 },
  questionText: { fontSize: 22, fontWeight: '900', color: clayInk.ink, textAlign: 'center', lineHeight: 31 },
  questionTextWide: { fontSize: 28, lineHeight: 38 },
  questionSplitWrap: { alignItems: 'center', gap: 6, width: '100%' },
  targetWordPill: {
    backgroundColor: clayTones.purple.c, borderTopWidth: 2, borderTopColor: clayTones.purple.hi, borderBottomWidth: 4, borderBottomColor: clayTones.purple.d,
    borderRadius: 18, paddingHorizontal: 16, paddingVertical: 5, maxWidth: '100%',
  },
  targetWordText: { fontSize: 21, fontWeight: '900', color: '#FFFFFF', textAlign: 'center', lineHeight: 29, textShadowColor: clayTones.purple.d, textShadowOffset: { width: 0, height: 1.5 }, textShadowRadius: 1 },
  targetWordTextWide: { fontSize: 24, lineHeight: 34 },
  questionInstruction: { color: clayInk.sub, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  listenPill: {
    marginTop: 2, flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: clayTones.coral.c, borderTopWidth: 2, borderTopColor: clayTones.coral.hi,
    borderBottomWidth: 5, borderBottomColor: clayTones.coral.d, borderRadius: 99,
    paddingHorizontal: 16, paddingVertical: 8, minHeight: 44,
  },
  listenPillText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  buttonText: { fontSize: 17, color: clayInk.ink, fontWeight: '900', textAlign: 'center' },
  picture: { width: '100%', height: 230, borderRadius: 26 },
  scene: { width: 108, height: 80, borderRadius: 10 },
  items: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  stage: {
    borderRadius: 26, overflow: 'hidden', backgroundColor: '#FFFFFF',
    borderBottomWidth: 7, borderBottomColor: '#E3D9F5',
    shadowColor: '#32235A', shadowOffset: { width: 2, height: 8 }, shadowOpacity: 0.12, shadowRadius: 10, elevation: 4,
  },
  awning: { height: 18, flexDirection: 'row' },
  stripe: { flex: 1 },
  countBoard: { paddingHorizontal: 8, paddingVertical: 15, minHeight: 124, alignItems: 'center' },
  countBoardWide: { minHeight: 175, paddingVertical: 20, gap: 12 },
  countItem: { width: 57, height: 65, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: '#FFFFFF', borderBottomWidth: 3, borderBottomColor: 'rgba(43,39,87,0.08)' },
  countItemWide: { width: 91, height: 98, borderRadius: 21 },
  item: { fontSize: 35 },
  answerHeading: { textAlign: 'center', fontWeight: '900', color: clayInk.sub, fontSize: 16 },
  gridOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  optionGridCard: {
    flexBasis: '46%', flexGrow: 1, minHeight: 100,
    alignItems: 'stretch', justifyContent: 'center',
  },
  optionGridCardFull: { flexBasis: '100%' },
  numberOption: { fontSize: 32, color: clayInk.ink, fontWeight: '900', fontVariant: ['tabular-nums'] },
  option: { padding: 12, minWidth: 100, minHeight: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: '#F1ECFF', borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 5, borderBottomColor: '#DCD2F7' },
  highlight: { backgroundColor: clayTones.button.hi, borderColor: clayTones.button.d },
  disabled: { opacity: 0.5 },
  hintBubble: { backgroundColor: '#FFFFFF', borderTopWidth: 2, borderTopColor: '#FFFFFF', borderBottomWidth: 5, borderBottomColor: clayTones.yellow.d, borderRadius: 22, padding: 12 },
  hintBubbleText: { color: clayInk.ink, fontWeight: '800', fontSize: 15, textAlign: 'center' },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 4 },
  hintCta: {
    flex: 1, minWidth: 180, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    minHeight: 48, borderRadius: 99, paddingHorizontal: 16, backgroundColor: clayTones.button.c, borderTopWidth: 2, borderTopColor: clayTones.button.hi,
    borderBottomWidth: 6, borderBottomColor: clayTones.button.d,
  },
  hintCtaImg: { width: 22, height: 22 },
  hintCtaText: { color: clayTones.button.ink, fontSize: 15, fontWeight: '900' },
  hintCountPill: { backgroundColor: '#FFFFFF', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 },
  hintCountText: { color: clayTones.button.ink, fontSize: 14, fontWeight: '900' },
  skipBtn: {
    minHeight: 48, paddingHorizontal: 16, borderRadius: 99, backgroundColor: '#FFFFFF',
    borderTopWidth: 2, borderTopColor: '#FFFFFF', borderBottomWidth: 5, borderBottomColor: clayTones.white.d, flexDirection: 'row', alignItems: 'center', gap: 4,
  },
  skipBtnText: { color: clayInk.sub, fontSize: 15, fontWeight: '900' },
  starMeter: { alignItems: 'center', gap: 4, paddingTop: 4 },
  starMeterRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  starMeterHint: { fontSize: 14, fontWeight: '700', color: clayInk.sub },
  selectionBadge: {
    position: 'absolute', top: 2, right: 2, minWidth: 28, height: 28, borderRadius: 14,
    backgroundColor: clayTones.green.d, borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
  },
  resultTop: {
    alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 30,
    padding: 18, borderTopWidth: 2, borderTopColor: '#FFFFFF', borderBottomWidth: 8, borderBottomColor: '#F2DFC2',
    shadowColor: '#32235A', shadowOffset: { width: 3, height: 10 }, shadowOpacity: 0.12, shadowRadius: 14, elevation: 5,
  },
  resultStarsRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  sideResultStar: { marginBottom: 2 },
  centerResultStar: { marginBottom: 10 },
  resultStarImg: { width: 42, height: 42 },
  resultCenterStarImg: { width: 58, height: 58 },
  resultStarMuted: { opacity: 0.28 },
  resultHeadline: { fontSize: 32, fontWeight: '900', color: clayTones.coral.d, textAlign: 'center' },
  timeoutNote: { fontSize: 15, fontWeight: '800', color: clayTones.orange.d },
  answerPill: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#ECFBE6',
    borderBottomWidth: 4, borderBottomColor: clayTones.green.c, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 7,
  },
  answerPillText: { color: clayTones.green.ink, fontSize: 15, fontWeight: '900' },
  statsRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF',
    borderRadius: 24, borderTopWidth: 2, borderTopColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: clayTones.white.d, paddingVertical: 12,
  },
  statCell: { flex: 1, alignItems: 'center', gap: 3 },
  statDivider: { width: 1, height: 34, backgroundColor: '#EDE6F8' },
  statLabel: { fontSize: 14, fontWeight: '800', color: clayInk.sub },
  statValue: { fontSize: 20, fontWeight: '900', color: clayInk.ink, fontVariant: ['tabular-nums'] },
  goldenTag: { backgroundColor: clayTones.button.d, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 },
  goldenTagText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  rankBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: clayTones.sky.c, borderTopWidth: 2, borderTopColor: clayTones.sky.hi, borderBottomWidth: 7, borderBottomColor: clayTones.sky.d,
    borderRadius: 26, paddingHorizontal: 14, paddingVertical: 12,
    shadowColor: '#32235A', shadowOffset: { width: 2, height: 8 }, shadowOpacity: 0.12, shadowRadius: 10, elevation: 4,
  },
  rankCrown: { width: 38, height: 38 },
  rankBannerCopy: { flex: 1, gap: 2 },
  rankBannerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', textShadowColor: clayTones.sky.d, textShadowOffset: { width: 0, height: 1.5 }, textShadowRadius: 1 },
  rankBannerSub: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  rankBannerLinkPill: {
    backgroundColor: '#FFFFFF', borderRadius: 99,
    paddingHorizontal: 10, paddingVertical: 5, borderBottomWidth: 3, borderBottomColor: 'rgba(43,39,87,0.14)',
  },
  rankBannerLinkText: { color: clayTones.sky.ink, fontSize: 13, fontWeight: '900' },
  topFiveCard: {
    backgroundColor: '#FFFFFF', borderRadius: 26, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: clayTones.white.d,
    padding: 12, gap: 7,
  },
  topFiveHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  topFiveTitle: { fontSize: 16, fontWeight: '900', color: clayInk.ink },
  topFiveRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  topFiveCols: { fontSize: 13, fontWeight: '700', color: clayInk.muted },
  topFiveLinkBtn: { backgroundColor: clayTones.sky.c, borderBottomWidth: 3, borderBottomColor: clayTones.sky.d, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 },
  topFiveLinkText: { fontSize: 13, fontWeight: '900', color: clayTones.sky.ink },
  topFiveRow: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 12 },
  topFiveRowMine: { backgroundColor: '#FFE0DA', borderWidth: 2, borderColor: clayTones.coral.c },
  miniRankBadge: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F4FB' },
  miniRankGold: { backgroundColor: clayTones.button.d },
  miniRankText: { fontSize: 13, fontWeight: '900', color: clayInk.sub },
  miniRankGoldText: { color: '#FFFFFF' },
  miniAvatarImg: { width: 24, height: 24, borderRadius: 12 },
  miniNameWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 0 },
  miniName: { flexShrink: 1, fontSize: 15, fontWeight: '800', color: clayInk.ink },
  youTag: { backgroundColor: clayTones.coral.d, borderRadius: 99, paddingHorizontal: 6, paddingVertical: 1 },
  youTagText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  recordTag: { backgroundColor: clayTones.button.d, borderRadius: 99, paddingHorizontal: 6, paddingVertical: 1 },
  recordTagText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  miniPoints: { fontSize: 15, fontWeight: '900', color: clayTones.orange.d, fontVariant: ['tabular-nums'] },
  miniTime: { fontSize: 13, fontWeight: '700', color: clayInk.muted, minWidth: 42, textAlign: 'right' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  leagueChip: { backgroundColor: clayTones.green.c, borderBottomColor: clayTones.green.d, borderBottomWidth: 3, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 5 },
  leagueChipText: { color: clayTones.green.ink, fontSize: 15, fontWeight: '800' },
  countChip: { backgroundColor: clayTones.sky.c, borderBottomColor: clayTones.sky.d, borderBottomWidth: 3, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 5 },
  countChipText: { color: clayTones.sky.ink, fontSize: 15, fontWeight: '800' },
  resultActions: { gap: 10 },
  resultActionsWide: { flexDirection: 'row' },
  resultActionFlex: { flex: 1 },
  storyRecap: { gap: 6, backgroundColor: '#FFFFFF', borderTopWidth: 2, borderTopColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: clayTones.green.c, borderRadius: 26, padding: 12 },
  recapTitle: { color: clayInk.ink, fontSize: 19, fontWeight: '900' },
  recapCaption: { color: clayInk.sub, fontSize: 15, fontWeight: '700' },
  filmstrip: { flexDirection: 'row', gap: 5, marginTop: 4 },
  filmFrame: { flex: 1, minWidth: 0, borderWidth: 3, borderColor: '#FFFFFF', borderRadius: 12, overflow: 'hidden' },
  filmImage: { width: '100%', aspectRatio: 1.27 },
  stepBadge: { position: 'absolute', bottom: 3, left: 3, minWidth: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: clayTones.green.d },
  stepNumber: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  optionPlate: { gap: 4, paddingVertical: 8 },
  optionPressed: { transform: [{ scale: 0.96 }] },
  option3dWrap: { alignItems: 'center', justifyContent: 'center' },
  scaleScene: { paddingBottom: 34 },
  scaleStand: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' },
  scaleBeam: {
    width: '72%', height: 8, borderRadius: 6, backgroundColor: '#E2A93B',
    borderBottomWidth: 2, borderBottomColor: '#A16207',
  },
  scaleFulcrum: {
    width: 0, height: 0, marginTop: -1,
    borderLeftWidth: 14, borderRightWidth: 14, borderBottomWidth: 20,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: '#B45309',
  },
  map: { width: '100%', height: 300, backgroundColor: '#DDF3FF', borderRadius: 26, overflow: 'hidden', borderBottomWidth: 7, borderBottomColor: clayTones.sky.c },
  mapCompact: { height: 240 },
  mapWide: { height: 360 },
  mapPin: {
    position: 'absolute', marginLeft: -18, marginTop: -18, width: 36, height: 36, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center', backgroundColor: clayTones.coral.c, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 4, borderBottomColor: clayTones.coral.d,
  },
  mapPinText: { color: '#FFFFFF', fontWeight: '900' },
  feedback: { textAlign: 'center', color: clayTones.orange.d },
});
