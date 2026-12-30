import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  useWindowDimensions,
  Platform,
  Animated,
  Easing,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../src/theme/colors';
import { spacing, radii, shadows } from '../../src/theme/spacing';
import { cloudTones as kidTones } from '../../src/theme/cloudTheme';
import { useApp } from '../../src/context/AppContext';
import { Header } from '../../src/components/Header';
import { AudioSpeakerButton } from '../../src/components/AudioSpeakerButton';
import { GAME_QUESTIONS, PUZZLE_PICTURES } from '../../src/data/gamesData';
import { GameType, GameQuestion, GameOption, AppLanguage } from '../../src/types';
import { soundEffects } from '../../src/services/soundEffects';
import { audioService } from '../../src/services/audioService';
import { apiService } from '../../src/services/apiService';
import { ClayButton } from '../../src/components/clay';
import { Chip, CloudIcon, CoinIcon, GradientFill, GlassEdge, ProgressBar } from '../../src/components/cloud';
import { cloudColors, cloudFont, cloudShadow, cloudTints } from '../../src/theme/cloudTheme';
import { useCloudStyles } from '../../src/components/games/useCloudStyles';
import { GlossyBalloon } from '../../src/components/games/GlossyBalloon';
import { GameHud } from '../../src/components/games/GameHud';
import { GamePromptPill } from '../../src/components/games/GamePromptPill';
import { answerTileState, answerTileFace, answerPlate, answerLabelColor } from '../../src/components/games/gameTiles';
import { accessibilityText } from '../../src/localization/accessibility';
import { BALLOON_COLORS } from '../../src/components/games/gameColors';
import { CoinBurst, KidModal, Glyph } from '../../src/components/fun';
import { getRoundStars, getNextGameRoute } from '../../src/utils/gameRound';
import { formatNumberDigits } from '../../src/utils/languageData';
import { GAMES_LIST } from './index';
import { AppGlobalBackground } from '../../src/components/common/AppGlobalBackground';
import { GameQuestionSkeleton } from '../../src/components/common/SkeletonCard';
import * as Art from '../../src/components/art3d/Art3D';
import { VisualArt, EmojiArt, splitEmojiLabel } from '../../src/components/art3d/ContentArt';
import { useGuestGameGate } from '../../src/components/common/GuestGameGate';
import { resolveOfflineMediaSource } from '../../src/utils/remoteAssets';
import { webStyle } from '../../src/utils/webStyle';
import { stripRedundantAlias } from '../../src/utils/labelCleanup';
import type { TimerHandle } from '../../src/utils/runtime';

/** Balloon Pop pacing (ms): auto-advance after a correct pop, and the burst animation length. */
const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);
const BALLOON_ADVANCE_MS = 1400;
const BALLOON_SPEECH_FALLBACK_MS = 5000;
const BALLOON_AFTER_PRAISE_MS = 200;
const BALLOON_POP_MS = 640;
/** Burst bits fly out from the balloon centre at these angles (deg), up to this distance (px). */
const BALLOON_BURST_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

/** Every quiz mode: a wrong answer is announced, the right option is shown, then the game moves on. */
const WRONG_ANSWER_TEXT: Record<AppLanguage, string> = {
  gu: 'ખોટો જવાબ!',
  hi: 'गलत जवाब!',
  en: 'Wrong answer!',
};
/** Pause after "Wrong answer!" has been spoken, and a fallback if speech never reports done (ms). */
const WRONG_AFTER_SPEECH_MS = 600;
const WRONG_SKIP_FALLBACK_MS = 2200;
/** Zero-scroll balloon grid: 2 x 2 on phones, one row of 4 from this window width up. */
const BALLOON_CELL_W = 108;
const BALLOON_GAP = 12;
const BALLOON_WIDE_MIN = 640;

const MEMORY_EMOJI_BANK = [
  '🦁', '🐰', '🐢', '🦊', '🐯', '🐬', '🐘', '🦄', '🐒', '🐶',
  '🍎', '🥭', '🍓', '🍌', '🍉', '🍇', '🐸', '🦆', '🐄', '🍊',
  '🚗', '🚀', '⭐', '🎈', '🦌', '🍦', '🦋', '🌻', '🎁', '👑',
  '🌙', '☀️', '⚽', '💎', '🐠', '🦕', '🐱', '🏰', '🎨', '🏠',
];

const FRUIT_OBJECT_EMOJI_MAP: Record<string, string> = {
  'संतरा': '🍊',
  'નારંગી': '🍊',
  'orange': '🍊',
  'आम': '🥭',
  'કેરી': '🥭',
  'mango': '🥭',
  'केला': '🍌',
  'કેળું': '🍌',
  'banana': '🍌',
  'सेब': '🍎',
  'સફરજન': '🍎',
  'apple': '🍎',
  'अंगूर': '🍇',
  'દ્રાક્ષ': '🍇',
  'grapes': '🍇',
  'तरबूज': '🍉',
  'તરબૂચ': '🍉',
  'watermelon': '🍉',
  'अनानास': '🍍',
  'અનાનસ': '🍍',
  'pineapple': '🍍',
  'पपीता': '🍈',
  'પપૈયું': '🍈',
  'papaya': '🍈',
  'स्ट्रॉबेरी': '🍓',
  'સ્ટ્રોબેરી': '🍓',
  'strawberry': '🍓',
  'गाजर': '🥕',
  'ગાજર': '🥕',
  'carrot': '🥕',
};

function ensureOptionEmoji(label: string): string {
  if (!label) return '';
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(label)) {
    return label;
  }
  const cleanKey = label.trim().toLowerCase();
  for (const [key, emoji] of Object.entries(FRUIT_OBJECT_EMOJI_MAP)) {
    if (cleanKey === key.toLowerCase() || label.includes(key)) {
      return `${label} ${emoji}`;
    }
  }
  return label;
}

function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = arr[i];
    arr[i] = arr[j];
    arr[j] = temp;
  }
  return arr;
}

/**
 * Distributes correct answers evenly and randomly across all option slots (0..N-1)
 * so the answer does not cluster in slot 1 or 2 during a round.
 */
function shuffleOptionsBalanced(questions: GameQuestion[]): GameQuestion[] {
  const slotSchedule = shuffleArray([0, 1, 2, 3]);
  return questions.map((q, idx) => {
    if (!q.options || q.options.length <= 1) return q;
    const corrId = String(q.correctOptionId || '1');
    const correctOpt = q.options.find((o) => String(o.id) === corrId);
    if (!correctOpt) return { ...q, options: shuffleArray(q.options) };
    const wrongOpts = shuffleArray(q.options.filter((o) => String(o.id) !== corrId));
    const targetSlot = slotSchedule[idx % slotSchedule.length] % q.options.length;
    const result = [...wrongOpts];
    result.splice(targetSlot, 0, correctOpt);
    return { ...q, options: result };
  });
}

function initPuzzlePieces(count: number): Array<{ id: number; correctPos: number }> {
  const pieces = Array.from({ length: count }, (_, i) => ({ id: i, correctPos: i }));
  let shuffled = shuffleArray(pieces);
  if (shuffled.every((p, idx) => p.correctPos === idx)) {
    const temp = shuffled[0];
    shuffled[0] = shuffled[1];
    shuffled[1] = temp;
  }
  return shuffled;
}

export default function GameRunnerScreen() {
  const router = useRouter();
  const { type } = useLocalSearchParams<{ type: string }>();
  const gameType = (type || 'find-letter') as GameType;

  const { language, soundEnabled, speak, recordScore, recordWrongAnswer, clearWrongAnswer, t, ageGroup, addCoins } = useApp();
  const styles = useCloudStyles(baseStyles);
  const { width, height, fontScale } = useWindowDimensions();
  const isCompactViewport = width < 360 || height < 680 || fontScale > 1.25;
  const isTabletViewport = width >= 700;
  /** Standard & tall phones plus tablets expand the play area so the lower screen is not left empty. */
  const isRoomyViewport = !isCompactViewport && (height >= 720 || isTabletViewport);
  // Hero picture stage: big like the P3 boards, but never pushes the answers off a short screen.
  const heroH = Math.round(Math.min(250, Math.max(112, height * 0.26)));
  const heroArt = Math.round(heroH * 0.72);
  const optionArt = isCompactViewport ? 40 : 62;
  const balloonCellW = isTabletViewport
    ? 148
    : isRoomyViewport
      ? Math.min(152, Math.max(126, Math.floor((Math.min(width, 520) - 48) / 2)))
      : BALLOON_CELL_W;
  // Balloon art height is derived inside GlossyBalloon; kept for layout checks.
  const balloonBodyH = Math.round(balloonCellW * 1.12);
  const memoryGap = isTabletViewport ? 14 : 10;
  const memoryAvailW = Math.min(width - spacing.xl * 2, isTabletViewport ? 560 : 420);
  const quizOptionWidth: `${number}%` =
    width < 290 || (width < 370 && fontScale > 1.45) ? '100%' : '47.5%';

  // ---- Game-show HUD: lives, coin awards, correct-answer flash ----
  /** Little learners (2-4) get more hearts; nobody gets a harsh game over. */
  const maxLives = ageGroup === '2-4' ? 5 : 3;
  const isBalloonPop = gameType === 'balloon-pop';
  const COINS_PER_CORRECT = 2;
  /** Only standard quizzes cost a heart; find-object is intentionally gentle and memory/puzzle have no wrong answers. */
  const usesLives = gameType !== 'memory-match' && gameType !== 'picture-puzzle' && gameType !== 'find-object';
  const [lives, setLives] = useState(maxLives);
  const [outOfLives, setOutOfLives] = useState(false);
  const [coinsEarned, setCoinsEarned] = useState(0);
  const [coinBurst, setCoinBurst] = useState(0);
  const flashAnim = useRef(new Animated.Value(0)).current;

  const nextGameRoute = getNextGameRoute(gameType, GAMES_LIST.map((g) => g.route));

  const celebrateCorrect = () => {
    addCoins(COINS_PER_CORRECT);
    setCoinsEarned((c) => c + COINS_PER_CORRECT);
    setCoinBurst((n) => n + 1);
    flashAnim.setValue(1);
    Animated.timing(flashAnim, { toValue: 0, duration: 650, useNativeDriver: Platform.OS !== 'web' }).start();
  };

  const [questions, setQuestions] = useState<GameQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const isAnsweredRef = useRef(false);
  // Balloon Pop: one pop per question; the tapped balloon bursts (scale-up, fade, flying bits).
  const popAnim = useRef(new Animated.Value(0)).current;
  /** Tapped quiz card: 0 -> 1 runs a pop (correct) or a shake (wrong). */
  const answerAnim = useRef(new Animated.Value(0)).current;
  /** Finger-down squish on the quiz card being pressed (one card at a time). */
  const pressAnim = useRef(new Animated.Value(0)).current;
  const [pressedOptionId, setPressedOptionId] = useState<string | null>(null);
  const pressCard = (id: string | null) => {
    if (id) setPressedOptionId(id);
    Animated.spring(pressAnim, {
      toValue: id ? 1 : 0,
      friction: id ? 7 : 4,
      tension: 180,
      useNativeDriver: Platform.OS !== 'web',
    }).start(({ finished }) => {
      if (finished && !id) setPressedOptionId(null);
    });
  };
  const [score, setScoreState] = useState(0);
  // Timers and speech callbacks run with the closure of the render that scheduled them, so the
  // final result is read from this ref; the state copy (one tap behind) undercounted by one.
  const scoreRef = useRef(0);
  const setScore = (next: number | ((prev: number) => number)) => {
    scoreRef.current = typeof next === 'function' ? next(scoreRef.current) : next;
    setScoreState(scoreRef.current);
  };
  const [feedback, setFeedback] = useState<{ isCorrect: boolean; text: string } | null>(null);
  const [isGameOver, setIsGameOver] = useState(false);

  // For Memory Match specific game state
  const [memoryCards, setMemoryCards] = useState<
    Array<{ id: number; val: string; isFlipped: boolean; isMatched: boolean }>
  >([]);
  const memoryRows = Math.max(1, Math.ceil((memoryCards.length || 12) / 4));
  const memoryCardW = Math.min(132, Math.floor((memoryAvailW - memoryGap * 3) / 4));
  const memoryGridWidth = memoryCardW * 4 + memoryGap * 3;
  const memoryCardH = Math.min(
    Math.round(memoryCardW * 1.24),
    Math.max(56, Math.floor((height - 290 - memoryGap * (memoryRows - 1)) / memoryRows))
  );
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);

  // For Picture Puzzle specific game state
  const [puzzleIndex, setPuzzleIndex] = useState(0);
  const [puzzlePieceMode, setPuzzlePieceMode] = useState<4 | 6 | 9>(6);
  const [puzzlePieces, setPuzzlePieces] = useState<Array<{ id: number; correctPos: number }>>([]);
  const [selectedPieceSlot, setSelectedPieceSlot] = useState<number | null>(null);
  const [isPuzzleSolved, setIsPuzzleSolved] = useState(false);
  const [showPuzzlePeek, setShowPuzzlePeek] = useState(false);
  const [puzzleMoveCount, setPuzzleMoveCount] = useState(0);
  const [questionsReady, setQuestionsReady] = useState(false);
  const awardedPuzzlesRef = useRef<Set<string>>(new Set());
  const promptTimerRef = useRef<TimerHandle | null>(null);
  const advanceTimerRef = useRef<TimerHandle | null>(null);
  const speechTimerRef = useRef<TimerHandle | null>(null);
  const memoryTimerRef = useRef<TimerHandle | null>(null);
  const isMountedRef = useRef(true);
  const loadIdRef = useRef(0);
  const questionEpochRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      questionEpochRef.current += 1;
    };
  }, []);

  // Guests: 5 finished games a day. Blocking cancels the round being loaded and its spoken prompt.
  const guestGate = useGuestGameGate(gameType, () => {
    loadIdRef.current += 1;
    questionEpochRef.current += 1;
    setIsGameOver(false);
    audioService.stop();
  });

  // Cheerful praise audio once when a round ends (stars match the popup).
  useEffect(() => {
    if (!isGameOver) return;
    const total =
      gameType === 'memory-match' ? Math.floor(memoryCards.length / 2) : gameType === 'picture-puzzle' ? 10 : questions.length;
    const stars = getRoundStars(score, total, outOfLives);
    const praise = outOfLives
      ? language === 'gu'
        ? 'સરસ પ્રયત્ન! ફરી રમીએ!'
        : language === 'hi'
          ? 'बहुत अच्छी कोशिश! फिर से खेलें!'
          : 'Great try! Let us play again!'
      : stars === 3
        ? language === 'gu'
          ? 'વાહ! તમે ત્રણ તારા જીત્યા!'
          : language === 'hi'
            ? 'वाह! आपने तीन तारे जीते!'
            : 'Wow! You won three stars!'
        : stars === 2
          ? language === 'gu'
            ? 'શાબાશ! તમે બે તારા જીત્યા!'
            : language === 'hi'
              ? 'शाबाश! आपने दो तारे जीते!'
              : 'Great job! You won two stars!'
          : stars === 1
            ? language === 'gu'
              ? 'શાબાશ! તમને એક તારો મળ્યો!'
              : language === 'hi'
                ? 'शाबाश! आपको एक तारा मिला!'
                : 'Well done! You won one star!'
            : language === 'gu'
              ? 'સરસ પ્રયત્ન! ફરી રમીએ!'
              : language === 'hi'
                ? 'बहुत अच्छी कोशिश! फिर से खेलें!'
                : 'Great try! Let us play again!';
    const id = setTimeout(() => speak(praise, language), 700);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGameOver]);

  // Load questions
  useEffect(() => {
    initGame();
    return () => {
      if (promptTimerRef.current) {
        clearTimeout(promptTimerRef.current);
      }
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
      }
      if (speechTimerRef.current) {
        clearTimeout(speechTimerRef.current);
      }
      if (memoryTimerRef.current) {
        clearTimeout(memoryTimerRef.current);
      }
      audioService.stop();
      soundEffects.stopAnimalSound();
      popAnim.stopAnimation();
      answerAnim.stopAnimation();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameType, language, ageGroup]);

  // Silence all audio immediately when this screen loses focus or user navigates to another page
  useFocusEffect(
    useCallback(() => {
      return () => {
        questionEpochRef.current += 1;
        if (promptTimerRef.current) {
          clearTimeout(promptTimerRef.current);
        }
        if (advanceTimerRef.current) {
          clearTimeout(advanceTimerRef.current);
        }
        if (speechTimerRef.current) {
          clearTimeout(speechTimerRef.current);
        }
        if (memoryTimerRef.current) {
          clearTimeout(memoryTimerRef.current);
        }
        audioService.stop();
        soundEffects.stopAnimalSound();
        popAnim.stopAnimation();
        answerAnim.stopAnimation();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  const initGame = () => {
    const thisLoadId = ++loadIdRef.current;
    questionEpochRef.current += 1;
    if (promptTimerRef.current) {
      clearTimeout(promptTimerRef.current);
      promptTimerRef.current = null;
    }
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (speechTimerRef.current) {
      clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    if (memoryTimerRef.current) {
      clearTimeout(memoryTimerRef.current);
      memoryTimerRef.current = null;
    }
    setQuestionsReady(false);
    isAnsweredRef.current = false;
    setSelectedOptionId(null);
    setIsAnswered(false);
    setFeedback(null);
    setLives(maxLives);
    setOutOfLives(false);
    setIsGameOver(false);
    popAnim.setValue(0);
    answerAnim.setValue(0);
    setCoinsEarned(0);
    setCoinBurst(0);

    if (gameType === 'picture-puzzle') {
      setPuzzlePieces(initPuzzlePieces(puzzlePieceMode));
      setSelectedPieceSlot(null);
      setIsPuzzleSolved(false);
      setShowPuzzlePeek(false);
      setPuzzleMoveCount(0);
      setScore(0);
      setQuestionsReady(true);
      const curPuz = PUZZLE_PICTURES[puzzleIndex];
      const puzTitle = language === 'gu' ? curPuz.titleGu : language === 'hi' ? curPuz.titleHi : curPuz.titleEn;
      promptTimerRef.current = setTimeout(() => {
        if (!isMountedRef.current || thisLoadId !== loadIdRef.current) return;
        speak(puzTitle, language);
      }, 500);
      return;
    }

    // Initialize Memory Match locally without hitting question API (prevents mid-round score reset & Play Again modal flicker)
    if (gameType === 'memory-match') {
      const pairCount = ageGroup === '2-4' ? 6 : 8; // 12 cards (6 pairs) or 16 cards (8 pairs: 4x4)
      const shuffledBank = shuffleArray(MEMORY_EMOJI_BANK);
      const chosenSymbols = shuffledBank.slice(0, pairCount);
      const deck = shuffleArray([...chosenSymbols, ...chosenSymbols]).map((val, idx) => ({
        id: Date.now() + idx,
        val,
        isFlipped: false,
        isMatched: false,
      }));
      setMemoryCards(deck);
      setFlippedIndices([]);
      setScore(0);
      setQuestions([]);
      setQuestionsReady(true);
      return;
    }

    apiService.fetchGameQuestions(gameType, language, ageGroup)
      .then((fetchedQuestions) => {
        if (!isMountedRef.current || thisLoadId !== loadIdRef.current) return;

        // 1. Validate questions: must have valid options array with >= 2 options
        const validServerQuestions = (fetchedQuestions || []).filter((q) => {
          if (!q || !q.prompt) return false;
          if (!Array.isArray(q.options) || q.options.length < 2) return false;
          const hasValidOpts = q.options.every((o) => o && Boolean(o.id) && (o.label || o.visual));
          if (!hasValidOpts) return false;
          const corrId = String(q.correctOptionId || '1');
          return q.options.some((o) => String(o.id) === corrId);
        });

        // 2. Bundled fallback pool for this specific game & language
        const bundledPool: GameQuestion[] =
          GAME_QUESTIONS[gameType]?.[language] ||
          GAME_QUESTIONS[gameType]?.en ||
          [];

        // 3. Merge server questions and top-up from bundled pool to reach at least 10.
        // Keyed by prompt + picture + answer: several games reuse one prompt for every question.
        const questionKey = (q: GameQuestion) =>
          [q.prompt, q.displayVisual ?? '', q.options.find((o) => String(o.id) === String(q.correctOptionId))?.label ?? ''].join('|');
        // The API has no bundled photo; reuse it when the server question is the same picture.
        const bundledById = new Map(bundledPool.map((b) => [b.id, b]));
        const withBundledImage = (q: GameQuestion): GameQuestion => {
          if (q.displayImageSource || q.displayImage) return q;
          const twin = bundledById.get(q.id);
          return twin?.displayImageSource && twin.displayVisual === q.displayVisual
            ? { ...q, displayImageSource: twin.displayImageSource }
            : q;
        };
        const seenPrompts = new Set<string>();
        const mergedList: GameQuestion[] = [];

        for (const q of validServerQuestions) {
          if (!seenPrompts.has(questionKey(q))) {
            seenPrompts.add(questionKey(q));
            mergedList.push(withBundledImage(q));
          }
        }

        // Top up from bundled pool if fewer than 10
        for (const q of bundledPool) {
          if (mergedList.length >= 10 && validServerQuestions.length > 0) break;
          if (!seenPrompts.has(questionKey(q))) {
            seenPrompts.add(questionKey(q));
            mergedList.push(q);
          }
        }

        // 4. Age-matched filtering if counting
        let adaptedList = [...mergedList];
        if (gameType === 'counting' && ageGroup === '2-4') {
          const easyCounts = adaptedList.filter((q) => (q.countTarget ? q.countTarget <= 6 : true));
          if (easyCounts.length >= 10) adaptedList = easyCounts;
        }

        // 5. Shuffle questions with Fisher-Yates shuffleArray and take up to 10
        const shuffledQuestions = shuffleArray(adaptedList).slice(0, 10);

        // 6. Shuffle answer options evenly across all slots so correct answer position varies
        const finalRoundQuestions = shuffleOptionsBalanced(shuffledQuestions);

        setQuestions(finalRoundQuestions);
        setQuestionsReady(true);
        setCurrentIndex(0);
        setSelectedOptionId(null);
        setIsAnswered(false);
        setScore(0);
        setFeedback(null);
        setIsGameOver(false);

        // Auto-prompt sound with gentle delay
        if (finalRoundQuestions.length > 0) {
          const q0 = finalRoundQuestions[0];
          const firstAudio = getLocalizedAudioText(q0);
          if (firstAudio) {
            const spokenIntro =
              gameType === 'listen-choose' && q0.prompt && q0.prompt !== firstAudio
                ? `${q0.prompt.replace(/[:：]\s*$/, '')} ... ${firstAudio}`
                : firstAudio;
            promptTimerRef.current = setTimeout(() => {
              if (!isMountedRef.current || thisLoadId !== loadIdRef.current) return;
              speak(spokenIntro, language);
            }, 500);
          }
        }
      })
      .catch(() => {
        if (!isMountedRef.current || thisLoadId !== loadIdRef.current) return;
        // Fallback safely to bundled questions on any unhandled error
        const bundled = GAME_QUESTIONS[gameType]?.[language] || GAME_QUESTIONS[gameType]?.en || [];
        const fallbackQuestions = shuffleOptionsBalanced(shuffleArray(bundled).slice(0, 10));
        setQuestions(fallbackQuestions);
        setQuestionsReady(true);
        setCurrentIndex(0);
        setSelectedOptionId(null);
        setIsAnswered(false);
        isAnsweredRef.current = false;
        setScore(0);
        setFeedback(null);
        setIsGameOver(false);
      });
  };

  const getLocalizedPrompt = (q?: GameQuestion) => {
    if (!q) return '';
    const raw = q.prompt || '';
    if (!raw || raw.trim() === 'Identify the correct answer' || raw.trim() === 'Identify the correct answer:') {
      if (gameType === 'odd-one-out') {
        return language === 'gu'
          ? 'આમાંથી અલગ શું પડે છે શોધો:'
          : language === 'hi'
            ? 'इनमें से अलग क्या है पहचानें:'
            : 'Find the odd one out:';
      }
      return language === 'gu'
        ? 'સાચો જવાબ પસંદ કરો:'
        : language === 'hi'
          ? 'सही उत्तर चुनें:'
          : 'Identify the correct answer:';
    }
    return raw;
  };

  const getLocalizedAudioText = (q?: GameQuestion) => {
    if (!q) return '';
    const raw = q.audioText || q.prompt || '';
    if (!raw || raw.trim() === 'Identify the correct answer' || raw.trim() === 'Identify the correct answer:') {
      return getLocalizedPrompt(q);
    }
    return raw;
  };

  const currentQ = questions[currentIndex];

  const handleOptionSelect = (option: GameOption) => {
    if (isAnsweredRef.current || isAnswered) return; // Prevent double taps
    isAnsweredRef.current = true;

    soundEffects.playBubblePop();
    setIsAnswered(true);
    setSelectedOptionId(option.id);

    const isCorrect = String(option.id) === String(currentQ.correctOptionId);
    answerAnim.setValue(0);
    Animated.timing(answerAnim, {
      toValue: 1,
      duration: isCorrect ? 560 : 420,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
    const rawLabel = option.label || '';
    const cleanWord = rawLabel
      .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]+/gu, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (isCorrect) {
      clearWrongAnswer(currentQ.id);
      soundEffects.playCorrectSound();
      setScore((prev) => prev + 1);
      celebrateCorrect();
      setFeedback({
        isCorrect: true,
        text: t('games.correct'),
      });
      const praise = isBalloonPop
        ? // Short enough to finish inside the quick balloon auto-advance.
        language === 'gu'
          ? 'શાબાશ!'
          : language === 'hi'
            ? 'शाबाश!'
            : 'Super!'
        : language === 'gu'
          ? cleanWord
            ? `શાબાશ! ${cleanWord} એકદમ સાચો જવાબ છે!`
            : `શાબાશ! એકદમ સાચો જવાબ છે!`
          : language === 'hi'
            ? cleanWord
              ? `शाबाश! ${cleanWord} बिल्कुल सही जवाब है!`
              : `शाबाश! बिल्कुल सही जवाब है!`
            : cleanWord
              ? `Super! ${cleanWord} is right!`
              : `Super! That is right!`;

      let hasAdvanced = false;
      const qEpoch = questionEpochRef.current;
      const advanceSafely = () => {
        if (!isMountedRef.current || qEpoch !== questionEpochRef.current || hasAdvanced) return;
        hasAdvanced = true;
        if (advanceTimerRef.current) {
          clearTimeout(advanceTimerRef.current);
          advanceTimerRef.current = null;
        }
        handleNextQuestion();
      };

      // Auto-advance smoothly after celebratory audio completes (with gentle 140ms buffer so correct chime doesn't clash)
      if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
      speechTimerRef.current = setTimeout(() => {
        if (!isMountedRef.current || qEpoch !== questionEpochRef.current) return;
        speak(praise, language, () => {
          if (!isMountedRef.current || qEpoch !== questionEpochRef.current || hasAdvanced) return;
          if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
          advanceTimerRef.current = setTimeout(advanceSafely, isBalloonPop ? BALLOON_AFTER_PRAISE_MS : 500);
        });
      }, 140);

      // Safety fallback timer if audio callback is not received or sound is disabled.
      // When sound is ON, give speech enough time to finish saying "શાબાશ!" instead of cutting it off mid-word.
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      const fallbackMs = isBalloonPop
        ? (soundEnabled ? BALLOON_SPEECH_FALLBACK_MS : BALLOON_ADVANCE_MS)
        : 7000;
      advanceTimerRef.current = setTimeout(advanceSafely, fallbackMs);
    } else {
      handleWrongAnswer();
    }
  };

  /**
   * Shared wrong-answer flow for every quiz mode (balloon pop, find-object, standard quizzes):
   * the question is already locked; show + speak "Wrong answer!", reveal the right option, then
   * move on by itself. Modes with hearts lose one, and the last heart ends the round instead.
   */
  const handleWrongAnswer = () => {
    const qEpoch = questionEpochRef.current;
    recordWrongAnswer({
      id: currentQ.id,
      prompt: getLocalizedPrompt(currentQ),
      correctOption: currentQ.options.find((o) => String(o.id) === String(currentQ.correctOptionId))?.label || '',
      hint: currentQ.hint || '',
      language,
      gameType: currentQ.gameType || gameType,
    });
    soundEffects.playWrongSound();
    const wrongLabel = WRONG_ANSWER_TEXT[language] ?? WRONG_ANSWER_TEXT.en;
    setFeedback({ isCorrect: false, text: wrongLabel });

    const remaining = usesLives ? lives - 1 : lives;
    if (usesLives) setLives(remaining);

    if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);

    if (usesLives && remaining <= 0) {
      speechTimerRef.current = setTimeout(() => {
        if (!isMountedRef.current || qEpoch !== questionEpochRef.current) return;
        speak(wrongLabel, language);
      }, 140);
      // Out of hearts: end the round kindly (score still saved & synced).
      advanceTimerRef.current = setTimeout(() => {
        if (!isMountedRef.current || qEpoch !== questionEpochRef.current) return;
        audioService.stop();
        setOutOfLives(true);
        setIsGameOver(true);
        const starsEarned = getRoundStars(scoreRef.current, questions.length, true);
        recordScore(gameType, scoreRef.current, questions.length, { starsEarned });
        guestGate.countGame();
      }, isBalloonPop ? BALLOON_ADVANCE_MS : 1800);
      return;
    }

    let hasAdvanced = false;
    const skipSafely = () => {
      if (!isMountedRef.current || qEpoch !== questionEpochRef.current || hasAdvanced) return;
      hasAdvanced = true;
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
      handleNextQuestion();
    };
    speechTimerRef.current = setTimeout(() => {
      if (!isMountedRef.current || qEpoch !== questionEpochRef.current) return;
      speak(wrongLabel, language, () => {
        if (!isMountedRef.current || qEpoch !== questionEpochRef.current || hasAdvanced) return;
        if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = setTimeout(skipSafely, WRONG_AFTER_SPEECH_MS);
      });
    }, 140);
    // Fallback when speech is muted / never reports done.
    advanceTimerRef.current = setTimeout(skipSafely, WRONG_SKIP_FALLBACK_MS);
  };

  /** Balloon tap: start the burst, then the normal answer flow. */
  const handleBalloonPop = (option: GameOption) => {
    if (isAnsweredRef.current || isAnswered) return;
    popAnim.setValue(0);
    answerAnim.setValue(0);
    Animated.timing(popAnim, {
      toValue: 1,
      duration: BALLOON_POP_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
    handleOptionSelect(option);
  };

  // Find the Correct Object: one answer per question, like the other quiz modes.
  const handleFindObjectOptionSelect = (option: GameOption) => {
    if (isAnsweredRef.current || isAnswered) return;
    isAnsweredRef.current = true;
    setIsAnswered(true);
    soundEffects.playBubblePop();
    setSelectedOptionId(option.id);

    if (String(option.id) !== String(currentQ.correctOptionId)) {
      handleWrongAnswer();
      return;
    }

    clearWrongAnswer(currentQ.id);
    soundEffects.playCorrectSound();
    setScore((prev) => prev + 1);
    celebrateCorrect();
    setFeedback({
      isCorrect: true,
      text: t('games.correct'),
    });
    const praise =
      language === 'gu'
        ? `શાબાશ! એકદમ સાચો જવાબ છે!`
        : language === 'hi'
          ? `शाबाश! बिल्कुल सही उत्तर!`
          : `Super! That is right!`;

    let hasAdvanced = false;
    const qEpoch = questionEpochRef.current;
    const advanceSafely = () => {
      if (!isMountedRef.current || qEpoch !== questionEpochRef.current || hasAdvanced) return;
      hasAdvanced = true;
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
      handleNextQuestion();
    };

    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    advanceTimerRef.current = setTimeout(advanceSafely, 7000);

    speak(praise, language, () => {
      if (!isMountedRef.current || qEpoch !== questionEpochRef.current || hasAdvanced) return;
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = setTimeout(advanceSafely, 500);
    });
  };

  const handleNextQuestion = () => {
    // Round is ending because hearts ran out; check BEFORE incrementing questionEpochRef so the out-of-lives timer is not aborted!
    if (usesLives && lives <= 0) return;
    questionEpochRef.current += 1;
    const qEpoch = questionEpochRef.current;
    isAnsweredRef.current = false;
    if (speechTimerRef.current) {
      clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    audioService.stop();
    soundEffects.playBubblePop();
    if (currentIndex < questions.length - 1) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setSelectedOptionId(null);
      setIsAnswered(false);
      setFeedback(null);
      popAnim.setValue(0);
    answerAnim.setValue(0);

      const nextAudio = getLocalizedAudioText(questions[nextIdx]);
      if (nextAudio) {
        if (promptTimerRef.current) clearTimeout(promptTimerRef.current);
        promptTimerRef.current = setTimeout(() => {
          if (!isMountedRef.current || qEpoch !== questionEpochRef.current) return;
          speak(nextAudio, language);
        }, 500);
      }
    } else {
      // Game Completed
      const finalScore = scoreRef.current;
      soundEffects.playTadaaa();
      setIsGameOver(true);
      const starsEarned = getRoundStars(finalScore, questions.length, false);
      recordScore(gameType, finalScore, questions.length, { starsEarned });
      guestGate.countGame();
    }
  };

  // Picture Puzzle handlers
  const handlePieceTap = (slotIndex: number) => {
    if (isPuzzleSolved) return;
    soundEffects.playBubblePop();

    if (selectedPieceSlot === null) {
      setSelectedPieceSlot(slotIndex);
    } else if (selectedPieceSlot === slotIndex) {
      setSelectedPieceSlot(null);
    } else {
      const newPieces = [...puzzlePieces];
      const temp = newPieces[selectedPieceSlot];
      newPieces[selectedPieceSlot] = newPieces[slotIndex];
      newPieces[slotIndex] = temp;

      setPuzzlePieces(newPieces);
      setSelectedPieceSlot(null);
      setPuzzleMoveCount((m) => m + 1);

      const solved = newPieces.every((p, idx) => p.correctPos === idx);
      if (solved) {
        soundEffects.playTadaaa();
        setIsPuzzleSolved(true);
        const earnedStars = puzzlePieceMode === 4 ? 3 : puzzlePieceMode === 6 ? 5 : 8;
        const puzzleRewardKey = `${puzzleIndex}:${puzzlePieceMode}`;
        if (!awardedPuzzlesRef.current.has(puzzleRewardKey)) {
          awardedPuzzlesRef.current.add(puzzleRewardKey);
          setScore((s) => s + earnedStars);
          celebrateCorrect();
          recordScore('picture-puzzle', earnedStars, 10);
          guestGate.countGame();
        }
        const praise =
          language === 'gu'
            ? 'શાબાશ! તમે પઝલ પૂર્ણ કરી લીધી!'
            : language === 'hi'
              ? 'शाबाश! आपने पहेली पूरी कर ली!'
              : 'Super! You completed the puzzle!';
        speak(praise, language);
      }
    }
  };

  const handleRestartPuzzle = () => {
    soundEffects.playBubblePop();
    setPuzzlePieces(initPuzzlePieces(puzzlePieceMode));
    setSelectedPieceSlot(null);
    setIsPuzzleSolved(false);
    setPuzzleMoveCount(0);
  };

  const handleNextPuzzle = () => {
    soundEffects.playBubblePop();
    const nextIdx = (puzzleIndex + 1) % PUZZLE_PICTURES.length;
    setPuzzleIndex(nextIdx);
    setPuzzlePieces(initPuzzlePieces(puzzlePieceMode));
    setSelectedPieceSlot(null);
    setIsPuzzleSolved(false);
    setShowPuzzlePeek(false);
    setPuzzleMoveCount(0);
    const nextPuz = PUZZLE_PICTURES[nextIdx];
    const puzTitle = language === 'gu' ? nextPuz.titleGu : language === 'hi' ? nextPuz.titleHi : nextPuz.titleEn;
    speak(puzTitle, language);
  };

  const handleChangePieceMode = (mode: 4 | 6 | 9) => {
    soundEffects.playBubblePop();
    setPuzzlePieceMode(mode);
    setPuzzlePieces(initPuzzlePieces(mode));
    setSelectedPieceSlot(null);
    setIsPuzzleSolved(false);
    setShowPuzzlePeek(false);
    setPuzzleMoveCount(0);
  };

  // Memory match card click handler
  const handleCardClick = (index: number) => {
    if (flippedIndices.length === 2 || memoryCards[index].isMatched || memoryCards[index].isFlipped) {
      return;
    }

    const thisLoadId = loadIdRef.current;
    soundEffects.playBubblePop();
    const updated = memoryCards.map((c, idx) => (idx === index ? { ...c, isFlipped: true } : { ...c }));
    const newFlipped = [...flippedIndices, index];
    setMemoryCards(updated);
    setFlippedIndices(newFlipped);

    if (newFlipped.length === 2) {
      const [first, second] = newFlipped;
      if (updated[first].val === updated[second].val) {
        // Matched - play cheerful chime without talking/speaking
        if (memoryTimerRef.current) clearTimeout(memoryTimerRef.current);
        memoryTimerRef.current = setTimeout(() => {
          if (!isMountedRef.current || thisLoadId !== loadIdRef.current) return;
          const matchedList = updated.map((c, idx) =>
            idx === first || idx === second ? { ...c, isMatched: true } : { ...c }
          );
          setMemoryCards(matchedList);
          setFlippedIndices([]);
          setScore((s) => s + 1);
          soundEffects.playCorrectSound();

          // Check if all matched
          if (matchedList.every((c) => c.isMatched)) {
            const pairTotal = Math.floor(matchedList.length / 2);
            soundEffects.playTadaaa();
            setIsGameOver(true);
            recordScore('memory-match', pairTotal, pairTotal);
            guestGate.countGame();
          }
        }, 500);
      } else {
        // Not matched - flip back
        if (memoryTimerRef.current) clearTimeout(memoryTimerRef.current);
        memoryTimerRef.current = setTimeout(() => {
          if (!isMountedRef.current || thisLoadId !== loadIdRef.current) return;
          const resetList = updated.map((c, idx) =>
            idx === first || idx === second ? { ...c, isFlipped: false } : { ...c }
          );
          setMemoryCards(resetList);
          setFlippedIndices([]);
        }, 900);
      }
    }
  };

  const getGameTitle = () => {
    switch (gameType) {
      case 'balloon-pop':
        return t('games.balloonPop');
      case 'picture-matching':
        return t('games.pictureMatching');
      case 'find-letter':
        return t('games.findLetter');
      case 'memory-match':
        return t('games.memoryMatch');
      case 'missing-letter':
        return t('games.missingLetter');
      case 'colors-shapes':
        return t('games.colorsShapes');
      case 'listen-choose':
        return t('games.listenChoose');
      case 'counting':
        return t('games.counting');
      case 'math-quiz':
        return t('games.mathQuiz');
      case 'picture-puzzle':
        return t('games.picturePuzzle') || 'Picture Puzzle';
      case 'find-object':
        return t('games.findObject') || 'Find the Object';
      case 'logic-reasoning':
        return language === 'gu'
          ? 'તાર્કિક વિચારણા'
          : language === 'hi'
            ? 'तार्किक विचार'
            : 'Logical Reasoning';
      case 'odd-one-out':
        return language === 'gu'
          ? 'અસંગત અલગ તારવો'
          : language === 'hi'
            ? 'विषम को अलग करें'
            : 'Odd One Out';
      default:
        return t('games.title');
    }
  };

  const handleBack = () => {
    audioService.stop();
    soundEffects.playBubblePop();
    if (Platform.OS === 'web') {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '';
      try {
        if (router.canGoBack()) {
          router.back();
          setTimeout(() => {
            if (typeof window !== 'undefined' && window.location.pathname + window.location.search === currentPath) {
              router.replace('/games');
            }
          }, 150);
          return;
        }
      } catch { }
      router.replace('/games');
      return;
    }

    try {
      if (router.canGoBack()) {
        router.back();
        return;
      }
    } catch { }
    router.replace('/games');
  };

  if (!currentQ && gameType !== 'memory-match' && gameType !== 'picture-puzzle') {
    if (!questionsReady) {
      return (
        <SafeAreaView style={styles.safeArea}>
          <AppGlobalBackground id="gamePlayerBgGrad" />
          <Header title={getGameTitle()} showBack={true} backHref="/games" onBack={handleBack} />
          <GameQuestionSkeleton isBalloonPop={isBalloonPop} />
          {guestGate.modal}
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={styles.safeArea}>
        <AppGlobalBackground id="gamePlayerBgGrad" />
        <Header title={getGameTitle()} showBack={true} backHref="/games" onBack={handleBack} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
          <Text style={styles.emptyText}>
            {language === 'gu'
              ? 'આ રમત માટે પ્રશ્નો મળ્યા નથી.'
              : language === 'hi'
                ? 'इस खेल के लिए प्रश्न उपलब्ध नहीं हैं।'
                : 'No questions available for this game yet.'}
          </Text>
          <ClayButton tone="sky" size="md" title={language === 'gu' ? 'પાછા જાઓ' : language === 'hi' ? 'वापस जाएं' : 'Go Back'} onPress={handleBack} />
        </View>
      </SafeAreaView>
    );
  }

  const isQuizMode = gameType !== 'memory-match' && gameType !== 'picture-puzzle';

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="gamePlayerBgGrad" />

      <ScrollView
        scrollEnabled={true}
        contentContainerStyle={[
          styles.container,
          (isQuizMode || gameType === 'picture-puzzle') && styles.quizContainer,
          isCompactViewport && isQuizMode && styles.quizContainerCompact,
          isBalloonPop && styles.balloonContainer,
          styles.containerFill,
        ]}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
      >
        {/* Spare height on tall screens: 1 part above the game, 3 parts below, so it sits a little high. */}
        <View style={styles.fillSpacerTop} pointerEvents="none" />
        {/* Game-show HUD: close, hearts, coin bank, score and the round progress bar (A2 clay HUD) */}
        {(() => {
          const matchedPairs = Math.floor(memoryCards.filter((c) => c.isMatched).length / 2);
          const totalPairs = Math.floor(memoryCards.length / 2);
          const hudProgress =
            gameType === 'picture-puzzle'
              ? (puzzleIndex + (isPuzzleSolved ? 1 : 0)) / PUZZLE_PICTURES.length
              : gameType === 'memory-match'
                ? totalPairs ? matchedPairs / totalPairs : 0
                : questions.length ? (currentIndex + (isAnswered && feedback?.isCorrect ? 1 : 0)) / questions.length : 0;
          const hudCounter =
            gameType === 'picture-puzzle'
              ? `${formatNumberDigits(puzzleIndex + 1, language)} / ${formatNumberDigits(PUZZLE_PICTURES.length, language)}`
              : gameType === 'memory-match'
                ? `${formatNumberDigits(matchedPairs, language)} / ${formatNumberDigits(totalPairs, language)}`
                : `${formatNumberDigits(currentIndex + 1, language)} / ${formatNumberDigits(questions.length, language)}`;
          return (
            <GameHud
              onClose={handleBack}
              closeLabel={accessibilityText(language, 'Back')}
              title={getGameTitle()}
              lives={usesLives ? lives : undefined}
              maxLives={usesLives ? maxLives : undefined}
              coins={formatNumberDigits(coinsEarned, language)}
              score={formatNumberDigits(score, language)}
              counter={hudCounter}
              progress={hudProgress}
              segments={
                gameType === 'picture-puzzle' ? PUZZLE_PICTURES.length : gameType === 'memory-match' ? totalPairs : questions.length
              }
            />
          );
        })()}

        {/* Play area (expands cleanly across phones & tablets so lower area stays balanced) */}
        <View style={[styles.playArea, !isCompactViewport && styles.playAreaRoomy]}>
        {/* 1. MEMORY MATCH SPECIAL INTERFACE */}
        {gameType === 'memory-match' ? (
          <View style={[styles.memoryContainer, !isCompactViewport && styles.memoryContainerRoomy]}>
            <GamePromptPill
              prompt={
                language === 'gu'
                  ? 'જોડી શોધો - ૨ સરખા કાર્ડ મેળવો'
                  : language === 'hi'
                    ? 'जोड़ी खोजें - २ समान कार्ड मिलाएं'
                    : 'Match Pairs - Flip 2 cards'
              }
            />
            <View
              style={[
                styles.memoryGrid,
                { width: memoryGridWidth, gap: memoryGap },
              ]}
            >
              {memoryCards.map((card, idx) => (
                <TouchableOpacity
                  key={card.id}
                  onPress={() => handleCardClick(idx)}
                  activeOpacity={0.8}
                  style={[
                    styles.memoryCard,
                    { width: memoryCardW, height: memoryCardH },
                    card.isFlipped || card.isMatched
                      ? styles.memoryCardFlipped
                      : styles.memoryCardBack,
                    card.isMatched && styles.memoryCardMatched,
                  ]}
                >
                  {card.isFlipped || card.isMatched ? (
                    <VisualArt value={card.val} size={Math.round(memoryCardW * 0.56)} textStyle={styles.memoryCardText} />
                  ) : (
                    <View style={[styles.memoryCardSeal, { width: Math.round(memoryCardW * 0.56), height: Math.round(memoryCardW * 0.56), borderRadius: Math.round(memoryCardW * 0.28) }]}>
                      <Glyph name="star" size={Math.round(memoryCardW * 0.32)} color="#FFFFFF" strokeWidth={3} />
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : gameType === 'picture-puzzle' ? (
          /* 2. PICTURE PUZZLE INTERFACE */
          <View style={[styles.puzzleContainer, !isCompactViewport && styles.puzzleContainerRoomy]}>
            {/* Piece Count Selector (4, 6, 9) */}
            <View style={styles.puzzleModeSelector}>
              {([4, 6, 9] as const).map((mode) => {
                const isSelected = puzzlePieceMode === mode;
                const label =
                  mode === 4
                    ? t('games.pieces4') || '4 Pieces'
                    : mode === 6
                      ? t('games.pieces6') || '6 Pieces'
                      : t('games.pieces9') || '9 Pieces';
                return (
                  <Chip
                    key={mode}
                    label={label}
                    selected={isSelected}
                    onPress={() => guestGate.guard(() => handleChangePieceMode(mode))}
                  />
                );
              })}
            </View>

            {/* Animal Title & Peek Toggle */}
            <View style={styles.puzzleTitleRow}>
              <Text
                style={styles.puzzleTitleText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.78}
              >
                {language === 'gu'
                  ? PUZZLE_PICTURES[puzzleIndex].titleGu
                  : language === 'hi'
                    ? PUZZLE_PICTURES[puzzleIndex].titleHi
                    : PUZZLE_PICTURES[puzzleIndex].titleEn}
              </Text>
              <TouchableOpacity
                style={[styles.puzzlePeekBtn, showPuzzlePeek && styles.puzzlePeekBtnOn]}
                hitSlop={{ top: 11, bottom: 11, left: 6, right: 6 }}
                onPress={() => {
                  soundEffects.playBubblePop();
                  setShowPuzzlePeek(!showPuzzlePeek);
                }}
                activeOpacity={0.8}
              >
                <Text style={[styles.puzzlePeekBtnText, showPuzzlePeek && styles.puzzlePeekBtnTextOn]} numberOfLines={1}>
                  {showPuzzlePeek
                    ? language === 'gu'
                      ? 'છુપાવો'
                      : language === 'hi'
                        ? 'छिपाएं'
                        : 'Hide'
                    : language === 'gu'
                      ? '👁️ ઝલક'
                      : language === 'hi'
                        ? '👁️ झलक'
                        : '👁️ Peek'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Reference Preview Card (Peek) */}
            {showPuzzlePeek && (
              <View style={styles.puzzlePeekCard}>
                <Image
                  source={resolveOfflineMediaSource(PUZZLE_PICTURES[puzzleIndex].imageSource)}
                  style={styles.puzzlePeekImage}
                  contentFit="cover"
                />
                <Text style={styles.puzzlePeekHint}>
                  {language === 'gu'
                    ? 'આ ચિત્ર મુજબ ટુકડા ગોઠવો!'
                    : language === 'hi'
                      ? 'इस चित्र के अनुसार टुकड़े व्यवस्थित करें!'
                      : 'Arrange pieces to match this picture!'}
                </Text>
              </View>
            )}

            {/* Puzzle Board Grid */}
            {(() => {
              const cols = puzzlePieceMode === 4 ? 2 : puzzlePieceMode === 6 ? 3 : 3;
              const rows = puzzlePieceMode === 4 ? 2 : puzzlePieceMode === 6 ? 2 : 3;
              const boardW = Math.max(
                220,
                Math.min(
                  width - 40,
                  height - (isPuzzleSolved ? 340 : 280),
                  isTabletViewport
                    ? isPuzzleSolved ? 360 : 460
                    : isRoomyViewport
                      ? isPuzzleSolved ? 260 : 350
                      : isPuzzleSolved ? 204 : 256
                )
              );
              const pieceW = Math.floor(boardW / cols);
              const pieceH = Math.floor(boardW / rows);
              const totalW = pieceW * cols;
              const totalH = pieceH * rows;
              const pieceGap = 4;
              const trayPad = 5;

              return (
                <View
                  style={[
                    styles.puzzleBoard,
                    { width: totalW + trayPad * 2 + 3, height: totalH + trayPad * 2 + 3, padding: trayPad },
                    isPuzzleSolved && styles.puzzleBoardSolved,
                  ]}
                >
                  <View style={{ width: totalW, height: totalH, position: 'relative' }}>
                    {isPuzzleSolved ? (
                      /* Solved whole unified picture */
                      <View style={{ width: totalW, height: totalH, overflow: 'hidden', borderRadius: 12 }}>
                        <Image
                          source={resolveOfflineMediaSource(PUZZLE_PICTURES[puzzleIndex].imageSource)}
                          style={{ width: totalW, height: totalH }}
                          contentFit="cover"
                        />
                      </View>
                    ) : (
                      puzzlePieces.map((piece, slotIdx) => {
                        const origCol = piece.correctPos % cols;
                        const origRow = Math.floor(piece.correctPos / cols);
                        const isSelected = selectedPieceSlot === slotIdx;
                        const isInRightSlot = piece.correctPos === slotIdx;
                        const innerW = pieceW - pieceGap;
                        const innerH = pieceH - pieceGap;

                        return (
                          <TouchableOpacity
                            key={piece.id}
                            activeOpacity={0.85}
                            onPress={() => handlePieceTap(slotIdx)}
                            style={[
                              styles.puzzlePiece,
                              {
                                width: innerW,
                                height: innerH,
                                left: (slotIdx % cols) * pieceW + pieceGap / 2,
                                top: Math.floor(slotIdx / cols) * pieceH + pieceGap / 2,
                              },
                              isInRightSlot && styles.puzzlePieceCorrect,
                              isSelected && styles.puzzlePieceSelected,
                            ]}
                          >
                            <View style={styles.puzzlePieceInner}>
                              <Image
                                source={resolveOfflineMediaSource(PUZZLE_PICTURES[puzzleIndex].imageSource)}
                                style={{
                                  width: totalW,
                                  height: totalH,
                                  position: 'absolute',
                                  top: -origRow * pieceH - pieceGap / 2,
                                  left: -origCol * pieceW - pieceGap / 2,
                                }}
                                contentFit="cover"
                              />
                              <View pointerEvents="none" style={styles.puzzlePieceBevel} />
                            </View>
                            {isInRightSlot && !isSelected ? (
                              <View pointerEvents="none" style={styles.puzzleCorrectDot}>
                                <CloudIcon name="check" size={11} color="#FFFFFF" strokeWidth={3} />
                              </View>
                            ) : null}
                          </TouchableOpacity>
                        );
                      })
                    )}
                  </View>
                </View>
              );
            })()}

            {/* Celebration Success Banner when Solved */}
            {isPuzzleSolved && (
              <View style={styles.puzzleSuccessCard}>
                <View style={[styles.puzzleSuccessStars, { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 4 }]}>
                  <Art.StarArt size={22} />
                  <Art.StarArt size={27} />
                  <Art.TrophyArt size={34} />
                  <Art.StarArt size={27} />
                  <Art.StarArt size={22} />
                </View>
                <Text style={styles.puzzleSuccessTitle}>{t('games.puzzleCompleted')}</Text>
                <Text style={styles.puzzleSuccessSub}>
                  {language === 'gu'
                    ? `ખૂબ સરસ! તમે ${formatNumberDigits(puzzleMoveCount, language)} ચાલમાં પઝલ ઉકેલી!`
                    : language === 'hi'
                      ? `शानदार! आपने ${formatNumberDigits(puzzleMoveCount, language)} चालों में पहेली हल की!`
                      : `Great job! You solved the puzzle in ${puzzleMoveCount} moves!`}
                </Text>
              </View>
            )}

            {/* Restart and Next Puzzle Actions */}
            <View style={styles.puzzleActionRow}>
              <ClayButton
                tone="white"
                size="md"
                icon={<CloudIcon name="refresh" size={18} color={cloudColors.navy} />}
                title={t('games.restartPuzzle')}
                onPress={handleRestartPuzzle}
                style={styles.puzzleActionBtn}
              />
              <ClayButton
                tone="orange"
                size="md"
                icon={<CloudIcon name="arrowRight" size={18} color={cloudColors.navy} />}
                title={t('games.nextPuzzle')}
                onPress={() => guestGate.guard(handleNextPuzzle)}
                style={styles.puzzleActionBtn}
              />
            </View>
          </View>
        ) : gameType === 'find-object' ? (
          /* 3. FIND THE CORRECT OBJECT INTERFACE (Zero-scroll mobile layout) */
          <View style={styles.findObjectContainer}>
            {/* Prompt Card (uses top HUD StarMeter for progress instead of duplicating a second bar) */}
            <GamePromptPill
              prompt={getLocalizedPrompt(currentQ)}
              onSpeak={currentQ.audioText ? () => speak(getLocalizedAudioText(currentQ), language) : undefined}
              speakLabel={t('lesson.repeatAudio')}
            >
              {currentQ.displayVisual ? (
                <View style={styles.findObjectVisualCircle}>
                  <VisualArt value={currentQ.displayVisual} size={44} textStyle={styles.findObjectVisualEmoji} />
                </View>
              ) : null}
            </GamePromptPill>

            {/* 4 Colorful Choice Cards */}
            <View style={styles.findObjectGrid}>
              {currentQ.options.map((option, idx) => {
                const isSelected = selectedOptionId === option.id;
                const isCorrect = String(option.id) === String(currentQ.correctOptionId);

                const tileState = answerTileState({ answered: isAnswered, selected: isSelected, correct: isCorrect });

                return (
                  <TouchableOpacity
                    key={option.id}
                    onPress={() => handleFindObjectOptionSelect(option)}
                    disabled={isAnswered}
                    activeOpacity={0.85}
                    style={[styles.findObjectCard, answerTileFace(idx, tileState, 26)]}
                  >
                    <View style={[answerPlate(tileState, 20), styles.findObjectPlate]}>
                    {option.visual ? (
                      <VisualArt value={option.visual} size={52} textStyle={styles.findObjectCardEmoji} />
                    ) : (
                      <EmojiArt emoji={splitEmojiLabel(option.label || '').emoji} size={52} />
                    )}
                    <Text style={[styles.findObjectCardLabel, answerLabelColor(tileState)]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
                      {splitEmojiLabel(option.label).label}
                    </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Gentle Hint or Positive Feedback Banner */}
            {feedback ? (
              <View
                style={[
                  styles.feedbackBanner,
                  styles.quizFeedbackBanner,
                  feedback.isCorrect ? styles.feedbackGood : styles.feedbackTry,
                ]}
              >
                <Text style={styles.feedbackText}>{feedback.text}</Text>
                {feedback.isCorrect ? (
                  <ClayButton
                    tone="sky"
                    size="md"
                    title={
                      currentIndex < questions.length - 1
                        ? t('lesson.next')
                        : t('lesson.finish')
                    }
                    icon={<CloudIcon name={currentIndex < questions.length - 1 ? 'arrowRight' : 'check'} size={20} color="#FFFFFF" />}
                    onPress={handleNextQuestion}
                    style={{ ...styles.nextFeedbackBtn, ...styles.quizNextFeedbackBtn }}
                    textStyle={styles.nextFeedbackBtnText}
                  />
                ) : null}
              </View>
            ) : null}
          </View>
        ) : (
          /* 4. STANDARD EDUCATIONAL GAMES INTERFACE */
          <View style={[styles.gameContent, !isCompactViewport && styles.gameContentRoomy]}>
            {/* Question Prompt: white clay instruction pill (coral speaker) + the question's picture stage */}
            <View
              style={[
                styles.promptCard,
                isQuizMode && !isBalloonPop && styles.quizPromptCard,
                gameType === 'balloon-pop' && styles.balloonPromptCard,
              ]}
            >
              {isBalloonPop ? (
                // Zero-scroll layout: the prompt already names the balloon, so one pill carries speaker + text.
                <GamePromptPill
                  prompt={getLocalizedPrompt(currentQ)}
                  onSpeak={() => speak(getLocalizedAudioText(currentQ), language)}
                  speakLabel={t('lesson.repeatAudio')}
                  big
                  style={styles.balloonPromptRow}
                />
              ) : (
                <>
                  {(() => {
                    const rawPrompt = getLocalizedPrompt(currentQ);
                    const colonIdx = rawPrompt.indexOf(':');
                    const isSplitBlank =
                      rawPrompt.includes('_') &&
                      colonIdx > 0 &&
                      (gameType === 'missing-letter' || colonIdx < rawPrompt.length - 1);
                    const promptHeading = isSplitBlank ? rawPrompt.slice(0, colonIdx).trim() : rawPrompt;
                    const blankExpr = isSplitBlank ? rawPrompt.slice(colonIdx + 1).trim() : '';
                    const blankTokens = blankExpr
                      ? blankExpr
                          .split(/\s+/)
                          .filter(Boolean)
                          .flatMap((tok) => tok.split(/(_+)/).filter(Boolean))
                      : [];
                    const chosenOpt = currentQ.options.find((o) => String(o.id) === String(selectedOptionId));
                    const isBlankCorrect = isAnswered && String(selectedOptionId) === String(currentQ.correctOptionId);
                    const isBlankWrong = isAnswered && String(selectedOptionId) !== String(currentQ.correctOptionId);

                    return (
                      <GamePromptPill
                        prompt={promptHeading}
                        onSpeak={() => speak(getLocalizedAudioText(currentQ), language)}
                        speakLabel={t('lesson.repeatAudio')}
                        big={!isCompactViewport && promptHeading.length < 26}
                      >
                        {blankTokens.length > 0 && (
                          <View style={[styles.fillBlankWrap, isCompactViewport && styles.fillBlankWrapCompact]}>
                            {blankTokens.map((tok, tokIdx) => {
                              if (!tok.includes('_')) {
                                return (
                                  <Text
                                    key={`tok-${tokIdx}`}
                                    style={[
                                      styles.fillBlankChar,
                                      isCompactViewport && styles.fillBlankCharCompact,
                                    ]}
                                    maxFontSizeMultiplier={1.35}
                                  >
                                    {tok}
                                  </Text>
                                );
                              }
                              return (
                                <View
                                  key={`tok-${tokIdx}`}
                                  style={[
                                    styles.fillBlankSlot,
                                    isCompactViewport && styles.fillBlankSlotCompact,
                                    isBlankCorrect && styles.fillBlankSlotCorrect,
                                    isBlankWrong && styles.fillBlankSlotWrong,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.fillBlankSlotText,
                                      isCompactViewport && styles.fillBlankCharCompact,
                                      isBlankCorrect && styles.sequenceSlotTextCorrect,
                                      isBlankWrong && styles.sequenceSlotTextWrong,
                                    ]}
                                    maxFontSizeMultiplier={1.35}
                                  >
                                    {isAnswered && chosenOpt ? chosenOpt.label : ''}
                                  </Text>
                                </View>
                              );
                            })}
                          </View>
                        )}
                      </GamePromptPill>
                    );
                  })()}

                  {/* Display Real Image, Visual, or Repeated Counting Items */}
                  {currentQ.displayImageSource || currentQ.displayImage ? (
                    <View style={[styles.gameImageBox, isQuizMode && { width: heroH, height: heroH }]}>
                      <Image
                        source={resolveOfflineMediaSource(
                          currentQ.displayImageSource || {
                            uri: currentQ.displayImage,
                          }
                        )}
                        style={styles.gameImage}
                        contentFit="cover"
                      />
                    </View>
                  ) : currentQ.countTarget ? (
                    <View style={[styles.counterRow, isQuizMode && styles.quizCounterRow, isQuizMode && { minHeight: heroH, width: '100%', alignContent: 'center' }]}>
                      <GradientFill colors={cloudTints.blue} angle={160} radius={30} />
                      {Array.from({ length: currentQ.countTarget }).map((_, i) => {
                        const singleEmoji = currentQ.displayVisual
                          ? currentQ.displayVisual.trim().split(/\s+/)[0]
                          : '⭐';
                        return (
                          <VisualArt key={i} value={singleEmoji} size={isQuizMode ? Math.round(heroH * ((currentQ.countTarget || 1) > 12 ? 0.17 : (currentQ.countTarget || 1) > 5 ? 0.24 : (currentQ.countTarget || 1) > 2 ? 0.34 : 0.55)) : 52} textStyle={styles.counterItem} />
                        );
                      })}
                    </View>
                  ) : currentQ.displayVisual && currentQ.displayVisual.includes('_') ? (
                    <View style={[styles.sequenceContainer, isQuizMode && styles.quizSequenceContainer]}>
                      <View style={styles.sequenceRow}>
                        {currentQ.displayVisual.split(/\s+/).filter(Boolean).map((part, pIdx) => {
                          const isBlank = part.includes('_');
                          if (!isBlank) {
                            return (
                              <View key={pIdx} style={styles.sequenceTileCard}>
                                <VisualArt value={part} size={40} textStyle={styles.sequenceTileText} />
                              </View>
                            );
                          }

                          const selectedOpt = currentQ.options.find((o) => String(o.id) === String(selectedOptionId));
                          const isCorrect = isAnswered && String(selectedOptionId) === String(currentQ.correctOptionId);
                          const isWrong = isAnswered && String(selectedOptionId) !== String(currentQ.correctOptionId);

                          return (
                            <View
                              key={pIdx}
                              style={[
                                styles.sequenceSlotCard,
                                isCorrect && styles.sequenceSlotCorrect,
                                isWrong && styles.sequenceSlotWrong,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.sequenceSlotText,
                                  isCorrect && styles.sequenceSlotTextCorrect,
                                  isWrong && styles.sequenceSlotTextWrong,
                                ]}
                              >
                                {isAnswered && selectedOpt ? selectedOpt.label : '?'}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  ) : currentQ.gameType === 'math-quiz' ? (
                    (() => {
                      const normalizedPrompt = String(currentQ.prompt || '')
                        .replace(/[૦-૯]/g, (d) => String(d.charCodeAt(0) - 0x0ae6))
                        .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));
                      const eqMatch = normalizedPrompt.match(/(\d+)\s*([+\-−])\s*(\d+)/);
                      const countEmojis = ['🍎', '⭐', '🎈', '🍓', '🐥'];
                      const objEmoji = countEmojis[currentIndex % countEmojis.length];
                      if (eqMatch) {
                        const leftCount = Math.min(10, Math.max(0, parseInt(eqMatch[1], 10)));
                        const mathArt = leftCount > 6 ? 34 : 42;
                        const op = eqMatch[2] === '+' ? '+' : '−';
                        const rightCount = Math.min(10, Math.max(0, parseInt(eqMatch[3], 10)));
                        return (
                          <View
                            style={[
                              styles.visualBox,
                              isQuizMode && styles.quizVisualBox,
                              { paddingHorizontal: 14, paddingVertical: 14, minHeight: Math.round(heroH * 0.8) },
                            ]}
                          >
                            <GradientFill colors={cloudTints.sun} angle={160} radius={30} />
                            {op === '+' ? (
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                                <View style={styles.mathGroup}>
                                  {Array.from({ length: leftCount }, (_, k) => (
                                    <VisualArt key={k} value={objEmoji} size={mathArt} textStyle={styles.counterItem} />
                                  ))}
                                </View>
                                <Text style={[styles.mathOp, { fontSize: width >= 768 ? 26 : 22 }]}>+</Text>
                                <View style={styles.mathGroup}>
                                  {Array.from({ length: rightCount }, (_, k) => (
                                    <VisualArt key={k} value={objEmoji} size={mathArt} textStyle={styles.counterItem} />
                                  ))}
                                </View>
                              </View>
                            ) : (
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6, maxWidth: (mathArt + 14) * 5 }}>
                                {Array.from({ length: leftCount }).map((_, idx) => {
                                  const isRemoved = idx >= leftCount - rightCount;
                                  return (
                                    <View key={idx} style={isRemoved ? styles.mathRemoved : null}>
                                      <VisualArt value={objEmoji} size={mathArt} textStyle={styles.counterItem} />
                                      {isRemoved ? <View style={styles.mathStrike} /> : null}
                                    </View>
                                  );
                                })}
                              </View>
                            )}
                          </View>
                        );
                      }
                      return currentQ.displayVisual ? (
                        <View style={[styles.visualBox, isQuizMode && styles.quizVisualBox, isQuizMode && { height: heroH }]}>
                          <GradientFill colors={cloudTints.sun} angle={160} radius={30} />
                          <VisualArt value={currentQ.displayVisual} size={isQuizMode ? heroArt : 68} textStyle={styles.visualText} />
                        </View>
                      ) : null;
                    })()
                  ) : currentQ.displayVisual ? (
                    <View
                      style={[
                        styles.visualBox,
                        isQuizMode && styles.quizVisualBox,
                        isQuizMode && { height: heroH },
                        currentQ.displayVisualColor
                          ? { backgroundColor: currentQ.displayVisualColor }
                          : null,
                      ]}
                    >
                      {currentQ.displayVisualColor ? null : <GradientFill colors={cloudTints.sun} angle={160} radius={30} />}
                      <VisualArt value={currentQ.displayVisual} size={isQuizMode ? heroArt : 68} textStyle={styles.visualText} />
                    </View>
                  ) : null}

                </>
              )}
            </View>

            {/* Answer Options Grid (balloons float on a glass sky stage, 05_game) */}
            <View style={isBalloonPop ? styles.balloonStage : styles.optionsStage}>
            {isBalloonPop ? (
              <>
                <GradientFill colors={['#E6F0FF', '#F6F4FF']} angle={180} radius={32} />
                <GlassEdge radius={32} width={2} color="#FFFFFF" />
              </>
            ) : null}
            <View
              style={
                isBalloonPop
                  ? [
                      styles.balloonGrid,
                      isRoomyViewport && styles.balloonGridRoomy,
                      { maxWidth: width >= BALLOON_WIDE_MIN ? undefined : balloonCellW * 2 + BALLOON_GAP * 3 },
                    ]
                  : [styles.optionsGrid, isQuizMode && styles.quizOptionsGrid]
              }
            >
              {currentQ.options.map((option, optIdx) => {
                const isSelected = selectedOptionId === option.id;
                const isCorrect = String(option.id) === String(currentQ.correctOptionId);


                if (gameType === 'balloon-pop') {
                  const isPopped = isAnswered && isSelected;
                  // After the single pop, the right balloon is shown (green glow + star), others dim.
                  const showRightBalloon = isAnswered && isCorrect && !isSelected;
                  const cleanLabel = option.label.replace(/^🎈\s*/, '').trim();
                  const glossyColor = option.color || BALLOON_COLORS[optIdx % BALLOON_COLORS.length];

                  return (
                    <TouchableOpacity
                      key={option.id}
                      onPress={() => handleBalloonPop(option)}
                      disabled={isAnswered}
                      activeOpacity={0.88}
                      accessibilityRole="button"
                      accessibilityLabel={cleanLabel}
                      style={[styles.balloonWrapper, { width: balloonCellW }]}
                    >
                      <GlossyBalloon
                        color={glossyColor}
                        label={cleanLabel}
                        width={balloonCellW}
                        index={optIdx}
                        popped={isPopped && isCorrect}
                        wrong={isPopped && !isCorrect}
                        reveal={showRightBalloon}
                        dimmed={isAnswered && !isSelected && !isCorrect}
                        progress={popAnim}
                        badge={
                          <View style={[styles.balloonResultBadge, { borderColor: isCorrect ? cloudColors.success : cloudColors.heart }]}>
                            {isCorrect ? (
                              <Art.StarArt size={30} />
                            ) : (
                              <CloudIcon name="close" size={22} color={cloudColors.heart} strokeWidth={3} />
                            )}
                          </View>
                        }
                      />
                    </TouchableOpacity>
                  );
                }

                // Tactile clay tiles for all other games: coloured body + white label plate (A2 home tiles).
                const tileState = answerTileState({ answered: isAnswered, selected: isSelected, correct: isCorrect });

                const highlighted = isAnswered ? isSelected || isCorrect : isSelected;
                const answerMotion =
                  isAnswered && isSelected
                    ? isCorrect
                      ? { transform: [{ scale: answerAnim.interpolate({ inputRange: [0, 0.45, 1], outputRange: [1, 1.07, 1] }) }] }
                      : { transform: [{ translateX: answerAnim.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: [0, -9, 8, -6, 4, 0] }) }] }
                    : !isAnswered && pressedOptionId === option.id
                      ? { transform: [{ scale: pressAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) }] }
                      : null;
                const showJoyBurst = isAnswered && isSelected && isCorrect;

                const cleanOptionLabel = stripRedundantAlias(option.label || '');
                const hasOptionArt = gameType !== 'counting' && Boolean(option.visual || splitEmojiLabel(option.label || '').emoji);
                const accessibleOptionName =
                  (option.visual || splitEmojiLabel(cleanOptionLabel).emoji
                    ? splitEmojiLabel(cleanOptionLabel).label
                    : cleanOptionLabel) || String(option.id);

                return (
                  <AnimatedTouchable
                    key={option.id}
                    onPress={() => handleOptionSelect(option)}
                    onPressIn={() => !isAnswered && pressCard(option.id)}
                    onPressOut={() => pressCard(null)}
                    disabled={isAnswered}
                    activeOpacity={0.9}
                    accessibilityRole="button"
                    accessibilityLabel={accessibleOptionName}
                    accessibilityState={{ disabled: isAnswered, selected: isSelected }}
                    style={[
                      styles.optionCard,
                      isQuizMode && styles.quizOptionCard,
                      isCompactViewport && isQuizMode && styles.quizOptionCardCompact,
                      isRoomyViewport && isQuizMode && styles.quizOptionCardRoomy,
                      answerTileFace(optIdx, tileState, 26),
                      { width: isQuizMode ? quizOptionWidth : width < 290 ? '100%' : '47%' },
                      highlighted && styles.optionHighlighted,
                      answerMotion,
                    ]}
                  >
                    <View style={[answerPlate(tileState, 20), styles.optionContentRow, hasOptionArt && styles.optionContentCol]}>
                      {option.color && !/\p{Extended_Pictographic}/u.test(option.label || '') && !option.visual ? (
                        <View
                          style={[
                            styles.optionColorDot,
                            { backgroundColor: option.color },
                          ]}
                        />
                      ) : null}
                      {gameType === 'counting' ? null : option.visual ? (
                        <VisualArt value={option.visual} size={optionArt} textStyle={styles.optionVisual} />
                      ) : (
                        <EmojiArt
                          emoji={
                            option.color === '#EC4899' && splitEmojiLabel(option.label || '').emoji === '🌸'
                              ? '🩷'
                              : splitEmojiLabel(option.label || '').emoji
                          }
                          size={optionArt}
                        />
                      )}
                      <Text
                        style={[
                          styles.optionLabel,
                          isQuizMode && styles.quizOptionLabel,
                          isCompactViewport && styles.quizOptionLabelCompact,
                          !hasOptionArt &&
                            currentQ.options.every((opt) => {
                              const cleaned = (opt.label || '').replace(/^🎈\s*/, '').trim();
                              const hasArt =
                                Boolean(opt.visual) ||
                                Boolean(opt.color) ||
                                Boolean(splitEmojiLabel(cleaned).emoji);
                              return !hasArt && cleaned.length > 0 && cleaned.length <= 3;
                            }) &&
                            styles.optionLabelShort,
                          hasOptionArt && styles.optionLabelUnderArt,
                          answerLabelColor(tileState),
                        ]}
                        maxFontSizeMultiplier={1.4}
                      >
                        {option.visual || splitEmojiLabel(cleanOptionLabel).emoji
                          ? splitEmojiLabel(cleanOptionLabel).label
                          : cleanOptionLabel}
                      </Text>
                    </View>
                    {showJoyBurst ? (
                      <View pointerEvents="none" style={styles.optionJoyBurst}>
                        {BALLOON_BURST_ANGLES.map((deg, i) => {
                          const rad = (deg * Math.PI) / 180;
                          const reach = 46 + (i % 2) * 12;
                          return (
                            <Animated.View
                              key={deg}
                              style={[
                                styles.optionJoySpark,
                                {
                                  opacity: answerAnim.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
                                  transform: [
                                    { translateX: answerAnim.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(rad) * reach] }) },
                                    { translateY: answerAnim.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(rad) * reach * 0.6] }) },
                                    { scale: answerAnim.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.4, 1.15, 0.8] }) },
                                  ],
                                },
                              ]}
                            >
                              <Glyph name={i % 2 ? 'sparkle' : 'star'} size={18} color={i % 2 ? '#FFB547' : cloudColors.success} strokeWidth={2.4} />
                            </Animated.View>
                          );
                        })}
                      </View>
                    ) : null}
                  </AnimatedTouchable>
                );
              })}
            </View>
            </View>

            {/* Feedback Alert Bar & Next Button */}
            {feedback ? (
              <View
                style={[
                  styles.feedbackBanner,
                  isQuizMode && styles.quizFeedbackBanner,
                  isBalloonPop && styles.balloonFeedbackBanner,
                  feedback.isCorrect ? styles.feedbackGood : styles.feedbackTry,
                ]}
              >
                <Text style={styles.feedbackText}>{feedback.text}</Text>
                {currentQ.hint && !feedback.isCorrect ? (
                  <Text style={styles.hintText}>{currentQ.hint}</Text>
                ) : null}

                {/* Balloon Pop always advances by itself; hide Next when out of hearts so round finishes cleanly. */}
                {!isBalloonPop && !(usesLives && lives <= 0) ? (
                  <ClayButton
                    tone="sky"
                    size="md"
                    title={
                      currentIndex < questions.length - 1
                        ? t('lesson.next')
                        : t('lesson.finish')
                    }
                    icon={<CloudIcon name={currentIndex < questions.length - 1 ? 'arrowRight' : 'check'} size={20} color="#FFFFFF" />}
                    onPress={handleNextQuestion}
                    style={
                      isQuizMode
                        ? { ...styles.nextFeedbackBtn, ...styles.quizNextFeedbackBtn }
                        : styles.nextFeedbackBtn
                    }
                    textStyle={styles.nextFeedbackBtnText}
                  />
                ) : null}
              </View>
            ) : null}
          </View>
        )}
        </View>
        <View style={styles.fillSpacerBottom} pointerEvents="none" />
      </ScrollView>

      {/* Correct-answer green flash + floating coin award */}
      <Animated.View pointerEvents="none" style={[styles.correctFlash, { opacity: flashAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.22] }) }]} />
      <CoinBurst amount={COINS_PER_CORRECT} trigger={coinBurst} language={language} />

      {/* Victory / game-over popup */}
      {(() => {
        const total =
          gameType === 'memory-match' ? Math.floor(memoryCards.length / 2) : gameType === 'picture-puzzle' ? 10 : questions.length;
        const stars = getRoundStars(score, total, outOfLives);
        return (
          <KidModal
            visible={isGameOver}
            // 🏆 for a perfect round, 🏅 otherwise: a star emblem would repeat the star rating below.
            emblem={outOfLives ? '💪' : stars === 3 ? '🏆' : '🏅'}
            tone={outOfLives ? 'coral' : 'sun'}
            sparkles
            onClose={() => router.replace('/games')}
            title={
              outOfLives
                ? language === 'gu'
                  ? 'સરસ પ્રયત્ન!'
                  : language === 'hi'
                    ? 'बहुत अच्छी कोशिश!'
                    : 'Great try!'
                : // The string carries its own 🏆, which sat right under the trophy emblem.
                  t('games.gameOver').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').trim()
            }
          >
            {/* P3 reward content (06_reward): star rating, score line, then sun / lav result tiles */}
            <View style={styles.victoryScoreCard}>
              <View style={styles.victoryStars} accessibilityLabel={`${stars} of 3 stars`}>
                {[0, 1, 2].map((i) => (
                  <View key={i} style={[i === 1 && styles.victoryStarMiddle, i >= stars && styles.victoryStarsOff]}>
                    <Art.StarArt size={i === 1 ? 52 : 42} />
                  </View>
                ))}
              </View>
              <Text style={styles.victorySub}>{t('games.earnedScore', { score: formatNumberDigits(score, language), total: formatNumberDigits(total, language) })}</Text>
              <ProgressBar value={total > 0 ? Math.min(1, score / total) : 0} tone="light" height={12} style={styles.victoryProgressTrack} />
            </View>
            <View style={styles.victoryPills}>
              <View style={[styles.victoryTile, styles.victoryTileLav]}>
                <CloudIcon name="star" size={32} color={cloudColors.gold} filled />
                <Text style={styles.victoryTileValue} numberOfLines={1} adjustsFontSizeToFit>
                  {`${formatNumberDigits(score, language)} / ${formatNumberDigits(total, language)}`}
                </Text>
              </View>
              {coinsEarned > 0 ? (
                <View style={[styles.victoryTile, styles.victoryTileSun]}>
                  <CoinIcon size={34} />
                  <Text style={styles.victoryTileValue} numberOfLines={1} adjustsFontSizeToFit>
                    {`+${formatNumberDigits(coinsEarned, language)}`}
                  </Text>
                </View>
              ) : null}
            </View>
            {outOfLives ? (
              <Text style={styles.victoryHint}>
                {language === 'gu'
                  ? 'દિલ ખતમ થઈ ગયા. ફરી રમીને વધુ તારા જીતો!'
                  : language === 'hi'
                    ? 'दिल खत्म हो गए। फिर से खेलकर और तारे जीतें!'
                    : 'Out of hearts. Play again to win more stars!'}
              </Text>
            ) : null}
            {/* Stacked full-width actions: two side-by-side buttons were squeezed on phones. */}
            <View style={styles.victoryActions}>
              <ClayButton
                tone="orange"
                size="lg"
                icon={<CloudIcon name="refresh" size={20} color={cloudColors.navy} />}
                title={t('games.playAgain')}
                onPress={() => guestGate.guard(initGame)}
                style={styles.victoryBtn}
              />
              {nextGameRoute ? (
                <ClayButton
                  tone="sky"
                  size="lg"
                  icon={<CloudIcon name="arrowRight" size={20} color="#FFFFFF" />}
                  title={language === 'gu' ? 'આગલી રમત' : language === 'hi' ? 'अगला खेल' : 'Next Game'}
                  onPress={() => router.replace(nextGameRoute)}
                  style={styles.victoryBtn}
                />
              ) : null}
              <ClayButton
                tone="white"
                size="md"
                icon={<CloudIcon name="games" size={20} color={cloudColors.navy} />}
                title={t('games.title')}
                onPress={() => router.replace('/games')}
                style={styles.victoryBtn}
              />
            </View>
          </KidModal>
        );
      })()}
      {guestGate.modal}
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  hud: {
    gap: 10,
    marginBottom: spacing.lg,
  },
  hudTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hudLivesFace: {
    minHeight: 46,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hudCoins: {
    marginLeft: 'auto',
    minWidth: 74,
  },
  hudScore: {
    minWidth: 82,
  },
  correctFlash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#BFEBD6',
  },
  victoryScoreCard: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 4,
  },
  victoryProgressTrack: {
    width: '100%',
    marginTop: 2,
  },
  victoryPills: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    width: '100%',
  },
  victoryActions: {
    width: '100%',
    gap: 12,
    marginTop: 4,
  },
  victoryBtn: {
    alignSelf: 'stretch',
  },
  victoryStars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 6,
  },
  victoryStarMiddle: {
    marginBottom: 8,
  },
  victoryStarsOff: {
    opacity: 0.22,
  },
  victorySub: {
    fontSize: 15,
    lineHeight: 22,
    ...cloudFont('medium'),
    color: cloudColors.grey,
    textAlign: 'center',
  },
  victoryHint: {
    fontSize: 15,
    lineHeight: 21,
    ...cloudFont('semibold'),
    color: '#D94862',
    textAlign: 'center',
  },
  container: {
    padding: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  /** HUD + play area stay together; spare height goes mostly below them (see fillSpacerTop/Bottom). */
  containerFill: {
    flexGrow: 1,
    justifyContent: 'flex-start',
  },
  fillSpacerTop: {
    flexGrow: 0.25,
    maxHeight: 12,
  },
  fillSpacerBottom: {
    flexGrow: 0.35,
  },
  playArea: {
    width: '100%',
  },
  playAreaRoomy: {
    flexGrow: 1,
    justifyContent: 'flex-start',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  scoreText: {
    fontSize: 16,
    ...cloudFont('semibold'),
    color: cloudColors.navy,
  },
  questionText: {
    fontSize: 14,
    ...cloudFont('semibold'),
    color: cloudColors.grey,
  },
  gameContent: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
  },
  gameContentRoomy: {
    flexGrow: 1,
    justifyContent: 'flex-start',
    gap: 4,
  },
  balloonContainer: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 12,
  },
  quizContainer: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 24,
  },
  quizContainerCompact: {
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 20,
  },
  quizPromptCard: {
    marginBottom: 12,
    gap: 10,
  },
  quizPromptText: {
    fontSize: 20,
    lineHeight: 28,
    marginBottom: 6,
  },
  quizPromptTextCompact: {
    fontSize: 17,
    lineHeight: 24,
    marginBottom: 4,
  },
  fillBlankWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: cloudColors.lav,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    maxWidth: '100%',
  },
  fillBlankWrapCompact: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 6,
    gap: 4,
  },
  fillBlankChar: {
    fontSize: 28,
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
    lineHeight: 38,
  },
  fillBlankCharCompact: {
    fontSize: 23,
    lineHeight: 30,
  },
  fillBlankSlot: {
    minWidth: 48,
    height: 48,
    paddingHorizontal: 8,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 2.5,
    borderStyle: 'dashed',
    borderColor: cloudColors.indigo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fillBlankSlotCompact: {
    minWidth: 34,
    height: 34,
    paddingHorizontal: 6,
  },
  fillBlankSlotCorrect: {
    backgroundColor: cloudColors.mint,
    borderColor: cloudColors.success,
    borderStyle: 'solid',
  },
  fillBlankSlotWrong: {
    backgroundColor: cloudColors.rose,
    borderColor: cloudColors.heart,
    borderStyle: 'solid',
  },
  fillBlankSlotText: {
    fontSize: 24,
    ...cloudFont('extrabold'),
    color: cloudColors.indigo,
  },
  quizVisualBox: {
    width: '100%',
    borderRadius: 30,
    minHeight: 96,
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  quizCounterRow: {
    gap: 8,
  },
  quizSequenceContainer: {
    paddingVertical: 12,
  },
  quizOptionsGrid: {
    gap: 10,
  },
  quizOptionCard: {
    minHeight: 84,
  },
  quizOptionCardRoomy: {
    minHeight: 112,
  },
  quizOptionCardCompact: {
    minHeight: 68,
    padding: 5,
  },
  quizOptionLabel: {
    fontSize: 20,
    lineHeight: 29,
  },
  quizOptionLabelCompact: {
    fontSize: 18,
    lineHeight: 26,
  },
  quizFeedbackBanner: {
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  quizNextFeedbackBtn: {
    marginTop: 8,
  },
  balloonHud: {
    padding: 10,
    gap: 6,
    marginBottom: 10,
  },
  balloonPromptCard: {
    marginBottom: 8,
  },
  balloonSkyBanner: {
    backgroundColor: cloudColors.indigo,
    paddingHorizontal: 14,
    paddingVertical: 3,
    borderRadius: 14,
    marginBottom: 8,
  },
  balloonSkyBannerText: {
    fontSize: 15,
    ...cloudFont('extrabold'),
    color: '#FFFFFF',
    textShadowColor: cloudColors.indigo,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
  balloonPromptRow: {
    alignSelf: 'stretch',
    marginBottom: 12,
  },
  balloonPromptText: {
    fontSize: 21,
    lineHeight: 30,
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
    marginBottom: 0,
    flexShrink: 1,
    textAlign: 'left',
  },
  balloonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: BALLOON_GAP * 2,
    rowGap: 4,
    justifyContent: 'center',
    alignItems: 'flex-start',
    alignSelf: 'center',
    width: '100%',
  },
  balloonGridRoomy: {
    rowGap: 10,
    columnGap: BALLOON_GAP * 3,
    paddingVertical: 4,
  },
  balloonWrapper: {
    // The whole balloon (body + knot + string, ~104 x 140) is the touch target.
    width: BALLOON_CELL_W,
    alignItems: 'center',
  },
  balloonInflated: {
    width: '100%',
    alignItems: 'center',
  },
  balloonBurst: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 118,
    alignItems: 'center',
    justifyContent: 'center',
  },
  balloonShard: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  balloonResultBadge: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 3,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.small,
  },
  balloonFeedbackBanner: {
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  balloonBodyRoomy: {
    width: 122,
    height: 138,
    borderTopLeftRadius: 58,
    borderTopRightRadius: 58,
    borderBottomLeftRadius: 50,
    borderBottomRightRadius: 50,
  },
  balloonBody: {
    width: 104,
    height: 118,
    borderTopLeftRadius: 50,
    borderTopRightRadius: 50,
    borderBottomLeftRadius: 42,
    borderBottomRightRadius: 42,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    paddingHorizontal: 8,
  },
  balloonGlossShine: {
    position: 'absolute',
    top: 12,
    left: 15,
    width: 11,
    height: 24,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
    transform: [{ rotate: '-28deg' }],
  },
  balloonText: {
    fontSize: 22,
    ...cloudFont('medium'),
    color: '#FFFFFF',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.35)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 3,
  },
  balloonTextSmall: {
    fontSize: 16,
    ...cloudFont('semibold'),
  },
  balloonBadge: {
    position: 'absolute',
    top: -10,
    right: -10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1.5,
    borderColor: '#FCD34D',
    ...cloudShadow.small,
  },
  balloonBadgeText: {
    fontSize: 14,
    ...cloudFont('semibold'),
  },
  balloonKnot: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderStyle: 'solid',
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -1,
  },
  balloonString: {
    width: 2,
    height: 13,
    backgroundColor: '#94A3B8',
    borderRadius: 1,
    marginTop: 0,
  },
  promptCard: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    gap: 12,
  },
  promptText: {
    fontSize: 21,
    lineHeight: 30,
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  gameImageBox: {
    width: 150,
    height: 150,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    ...cloudShadow.card,
  },
  gameImage: {
    width: '100%',
    height: '100%',
  },
  visualBox: {
    minWidth: 150,
    minHeight: 104,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  visualText: {
    fontSize: 42,
    textAlign: 'center',
    fontFamily: Platform.select({
      web: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif',
      default: undefined,
    }),
  },
  sequenceContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    borderRadius: 28,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  sequenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  sequenceTileCard: {
    width: 64,
    height: 72,
    borderRadius: 20,
    backgroundColor: cloudColors.lav,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sequenceTileText: {
    fontSize: 34,
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
    textAlign: 'center',
  },
  sequenceSlotCard: {
    width: 64,
    height: 72,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 2.5,
    borderColor: cloudColors.indigo,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sequenceSlotText: {
    fontSize: 34,
    ...cloudFont('extrabold'),
    color: cloudColors.indigo,
    textAlign: 'center',
  },
  sequenceSlotCorrect: {
    backgroundColor: cloudColors.mint,
    borderColor: cloudColors.success,
    borderStyle: 'solid',
  },
  sequenceSlotTextCorrect: {
    color: '#23935F',
  },
  sequenceSlotWrong: {
    backgroundColor: cloudColors.rose,
    borderColor: cloudColors.heart,
    borderStyle: 'solid',
  },
  sequenceSlotTextWrong: {
    color: '#D94862',
  },
  counterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    maxWidth: 380,
    alignSelf: 'center',
    borderRadius: 28,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  counterItem: {
    fontSize: 42,
    margin: 4,
  },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  optionCard: {
    width: '47%',
    minHeight: 84,
    borderRadius: 24,
    alignItems: 'stretch',
    justifyContent: 'center',
  },
  optionContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignContent: 'center',
    justifyContent: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  optionContentCol: { flexDirection: 'column', flexWrap: 'nowrap', gap: 2 },
  optionLabelUnderArt: { fontSize: 18, lineHeight: 26 },
  mathGroup: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4, flexShrink: 1 },
  mathRemoved: { opacity: 0.35 },
  mathStrike: { position: 'absolute', left: 0, right: 0, top: '48%', height: 3, borderRadius: 2, backgroundColor: cloudColors.heart, transform: [{ rotate: '-20deg' }] },
  optionColorDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.15)',
  },
  optionJoyBurst: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionJoySpark: {
    position: 'absolute',
    width: 16,
    height: 16,
    marginLeft: -8,
    marginTop: -8,
  },
  optionHighlighted: {
    zIndex: 2,
  },
  optionSelected: {
    borderColor: kidTones.sky.fill,
    backgroundColor: kidTones.sky.tint,
  },
  optionLabelShort: {
    fontSize: 32,
    lineHeight: 40,
  },
  optionVisual: {
    fontSize: 28,
    marginBottom: 4,
  },
  optionLabel: {
    fontSize: 20,
    lineHeight: 29,
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
    textAlign: 'center',
  },
  feedbackBanner: {
    marginTop: 18,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 26,
    alignItems: 'center',
    width: '100%',
    borderWidth: 1.5,
    ...cloudShadow.small,
  },
  nextFeedbackBtn: {
    marginTop: spacing.md,
    width: 220,
    maxWidth: '90%',
    alignSelf: 'center',
  },
  nextFeedbackBtnText: {
    textAlign: 'center',
  },
  feedbackText: {
    fontSize: 18,
    lineHeight: 25,
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
    textAlign: 'center',
  },
  hintText: {
    fontSize: 15,
    lineHeight: 21,
    ...cloudFont('bold'),
    color: cloudColors.grey,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  memoryContainer: {
    alignItems: 'center',
    width: '100%',
  },
  memoryContainerRoomy: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 8,
  },
  memoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    marginTop: spacing.md,
    alignSelf: 'center',
  },
  memoryCard: {
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  memoryCardBack: {
    backgroundColor: cloudColors.indigo,
    borderColor: 'rgba(255,255,255,0.55)',
    ...cloudShadow.small,
  },
  memoryCardFlipped: {
    backgroundColor: 'rgba(255,255,255,0.9)',
    ...cloudShadow.small,
  },
  memoryCardMatched: {
    backgroundColor: cloudColors.mint,
    borderColor: '#9EDFC0',
    borderWidth: 2,
  },
  feedbackGood: {
    backgroundColor: cloudColors.mint,
    borderColor: '#BFEBD6',
  },
  feedbackTry: {
    backgroundColor: cloudColors.rose,
    borderColor: '#FFC9D3',
  },
  memoryCardText: {
    fontSize: 28,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    backgroundColor: colors.card,
    borderRadius: radii.card,
    padding: spacing.xxl,
    alignItems: 'center',
    width: '100%',
    maxWidth: 360,
  },
  modalTrophy: {
    fontSize: 48,
    marginBottom: spacing.sm,
  },
  modalTitle: {
    fontSize: 24,
    ...cloudFont('semibold'),
    color: cloudColors.navy,
    textAlign: 'center',
  },
  modalSub: {
    fontSize: 15,
    color: cloudColors.grey,
    textAlign: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: spacing.md,
    width: '100%',
  },
  // Picture Puzzle Styles
  puzzleContainer: {
    width: '100%',
    alignItems: 'center',
  },
  puzzleContainerRoomy: {
    flexGrow: 1,
    justifyContent: 'space-evenly',
    gap: 10,
  },
  puzzleModeSelector: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  puzzleModePill: {
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: radii.full,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  puzzleModePillActive: {
    backgroundColor: colors.yellow,
    borderColor: colors.warning,
  },
  puzzleModePillText: {
    fontSize: 11.5,
    ...cloudFont('medium'),
    color: cloudColors.grey,
  },
  puzzleModePillTextActive: {
    color: cloudColors.navy,
  },
  puzzleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginBottom: 8,
    paddingVertical: 6,
    paddingLeft: 16,
    paddingRight: 6,
    gap: 8,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    ...cloudShadow.chip,
  },
  puzzleTitleText: {
    fontSize: 20,
    lineHeight: 28,
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
    flex: 1,
    flexShrink: 1,
    marginRight: 6,
  },
  puzzlePeekBtn: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: cloudColors.lav,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  puzzlePeekBtnText: {
    fontSize: 15,
    lineHeight: 20,
    ...cloudFont('bold'),
    color: cloudColors.navy,
  },
  puzzlePeekCard: {
    alignItems: 'center',
    padding: 12,
    borderRadius: 26,
    marginBottom: 12,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  puzzlePeekImage: {
    width: 130,
    height: 130,
    borderRadius: 18,
    marginBottom: spacing.xs,
  },
  puzzlePeekHint: {
    fontSize: 15,
    lineHeight: 21,
    color: cloudColors.grey,
    ...cloudFont('extrabold'),
    textAlign: 'center',
  },
  puzzleBoard: {
    backgroundColor: '#E5E0FA',
    borderRadius: 18,
    marginVertical: 6,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.9)',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.small,
  },
  puzzleBoardSolved: {
    backgroundColor: '#DDF5EA',
    borderColor: '#4CC38A',
    borderWidth: 2,
  },
  puzzlePiece: {
    position: 'absolute',
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.8)',
    ...cloudShadow.chip,
  },
  puzzlePieceInner: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
    overflow: 'hidden',
  },
  puzzlePieceBevel: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 10,
    borderTopWidth: 1.5,
    borderLeftWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
  },
  puzzlePieceCorrect: {
    borderWidth: 2,
    borderColor: '#4CC38A',
  },
  puzzlePieceSelected: {
    borderWidth: 3,
    borderColor: cloudColors.peach,
    zIndex: 10,
    transform: [{ scale: 0.94 }],
  },
  puzzleCorrectDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#4CC38A',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pieceWatermark: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pieceWatermarkText: {
    fontSize: 11,
    ...cloudFont('semibold'),
    color: '#FFFFFF',
  },
  puzzleSuccessCard: {
    alignItems: 'center',
    backgroundColor: cloudColors.mint,
    borderWidth: 1.5,
    borderColor: '#BFEBD6',
    borderRadius: 26,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginVertical: 8,
    width: '100%',
  },
  puzzleSuccessStars: {
    marginBottom: 2,
  },
  puzzleSuccessTitle: {
    fontSize: 20,
    lineHeight: 28,
    ...cloudFont('extrabold'),
    color: '#23935F',
    textAlign: 'center',
  },
  puzzleSuccessSub: {
    fontSize: 15,
    lineHeight: 21,
    ...cloudFont('bold'),
    color: '#23935F',
    textAlign: 'center',
    marginTop: 2,
  },
  puzzleActionRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 10,
  },
  puzzleActionBtn: {
    flex: 1,
  },
  puzzleActionBtnText: {
    fontSize: 16,
    ...cloudFont('medium'),
    color: cloudColors.navy,
  },

  // Find the Correct Object Styles
  findObjectContainer: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
  },
  findObjectPromptCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  findObjectPromptText: {
    fontSize: 20,
    lineHeight: 28,
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
    textAlign: 'center',
    marginBottom: 8,
  },
  findObjectMediaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  findObjectVisualCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cloudColors.lav,
  },
  findObjectVisualEmoji: {
    fontSize: 32,
  },
  findObjectGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 12,
    justifyContent: 'space-between',
  },
  findObjectCard: {
    width: '48.2%',
    minHeight: 124,
    borderRadius: 24,
    alignItems: 'stretch',
    justifyContent: 'center',
  },
  findObjectPlate: {
    gap: 2,
  },
  memoryCardSeal: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  findObjectCardEmoji: {
    fontSize: 34,
    marginBottom: 4,
  },
  findObjectCardLabel: {
    fontSize: 18,
    lineHeight: 25,
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
    textAlign: 'center',
    marginTop: 2,
  },
  emptyText: {
    fontSize: 20,
    lineHeight: 27,
    ...cloudFont('bold'),
    color: cloudColors.navy,
    textAlign: 'center',
  },
  mathOp: {
    ...cloudFont('extrabold'),
    color: cloudColors.indigo,
  },
  balloonStage: {
    width: '100%',
    borderRadius: 32,
    paddingVertical: 14,
    paddingHorizontal: 8,
    overflow: 'hidden',
    backgroundColor: '#EEF2FF',
    ...cloudShadow.card,
  },
  optionsStage: {
    width: '100%',
  },
  puzzlePeekBtnOn: {
    backgroundColor: cloudColors.navy,
  },
  puzzlePeekBtnTextOn: {
    color: '#FFFFFF',
  },
  victoryTile: {
    flex: 1,
    maxWidth: 150,
    minHeight: 96,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  victoryTileSun: {
    backgroundColor: cloudColors.sun,
  },
  victoryTileLav: {
    backgroundColor: cloudColors.lav,
  },
  victoryTileValue: {
    fontSize: 18,
    lineHeight: 24,
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
  },
});
