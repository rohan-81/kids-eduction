jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BADGE_DEFINITIONS, evaluateBadgeUnlocksAndBonuses } from '../src/data/badgesData';
import { getRoundStars } from '../src/utils/gameRound';
import { storageService } from '../src/services/storageService';
import fs from 'fs';
import path from 'path';

describe('Group 2: Rewards and learning progress', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    storageService.setUser(null);
    storageService.setProfile(null);
  });

  test('2.1 completing only English A-H lessons does NOT unlock Math Wizard, Wildlife Explorer, or Little Artist', () => {
    const englishLessons = ['en-a', 'en-b', 'en-c', 'en-d', 'en-e', 'en-f', 'en-g', 'en-h'];
    const snap = { completedLessons: englishLessons, gameStats: {}, stars: 8 };

    const mathWizard = BADGE_DEFINITIONS.find((b) => b.id === 'badge-math-wizard')!;
    const animalLover = BADGE_DEFINITIONS.find((b) => b.id === 'badge-animal-lover')!;
    const artist = BADGE_DEFINITIONS.find((b) => b.id === 'badge-artist')!;

    expect(mathWizard.checkUnlocked(snap)).toBe(false);
    expect(mathWizard.getProgress(snap)).toEqual({ current: 0, total: 8 });
    expect(animalLover.checkUnlocked(snap)).toBe(false);
    expect(animalLover.getProgress(snap)).toEqual({ current: 0, total: 1 });
    expect(artist.checkUnlocked(snap)).toBe(false);
    expect(artist.getProgress(snap)).toEqual({ current: 0, total: 1 });

    // Qualifying math, animal, and coloring/drawing activities DO unlock them
    expect(
      mathWizard.checkUnlocked({
        completedLessons: ['num-1', 'num-2', 'num-3', 'math-add-1', 'math-add-2', 'ghadiya-2-1', 'ghadiya-2-2', 'num-4'],
      })
    ).toBe(true);
    expect(animalLover.checkUnlocked({ completedLessons: ['an-lion'] })).toBe(true);
    expect(artist.checkUnlocked({ gameStats: { coloring: { highScore: 10, timesPlayed: 1 } } })).toBe(true);
    expect(artist.checkUnlocked({ gameStats: { drawing: { highScore: 3, timesPlayed: 1 } } })).toBe(true);
  });

  test('2.6 badge coin bonuses are awarded once and legacy earned badges are handled safely', async () => {
    // Fresh profile: completing 1st lesson unlocks badge-first-step (+15 badge bonus + 10 lesson coins = 75 total)
    await storageService.markLessonCompleted('en-a');
    let p = await storageService.getProgress();
    expect(p.earnedBadges).toContain('badge-first-step');
    expect(p.rewardedBadges).toContain('badge-first-step');
    expect(p.coins).toBe(50 + 10 + 15);

    // Calling syncBadgeRewards again does NOT double-pay
    await storageService.syncBadgeRewards();
    p = await storageService.getProgress();
    expect(p.coins).toBe(75);

    // Legacy profile without rewardedBadges treats already-earned badges as settled
    const legacyEval = evaluateBadgeUnlocksAndBonuses({
      completedLessons: ['en-a'],
      earnedBadges: ['badge-welcome', 'badge-first-step'],
      rewardedBadges: undefined,
    });
    expect(legacyEval.bonusCoins).toBe(0);
    expect(legacyEval.rewardedBadges).toEqual(['badge-welcome', 'badge-first-step']);
  });

  test('2.5 Math Quiz starsEarned matches result screen across perfect, partial, zero, and retries', async () => {
    // Perfect 10/10 -> 3 stars
    const perfectStars = getRoundStars(10, 10, false);
    expect(perfectStars).toBe(3);
    await storageService.recordGameScore('math-quiz', 10, { starsEarned: perfectStars });
    let p = await storageService.getProgress();
    expect(p.stars).toBe(3);

    // Partial 7/10 -> 2 stars
    const partialStars = getRoundStars(7, 10, false);
    expect(partialStars).toBe(2);
    await storageService.recordGameScore('math-quiz', 7, { starsEarned: partialStars });
    p = await storageService.getProgress();
    expect(p.stars).toBe(5);

    // Zero score out-of-lives -> 0 stars
    const zeroStars = getRoundStars(0, 10, true);
    expect(zeroStars).toBe(0);
    await storageService.recordGameScore('math-quiz', 0, { starsEarned: zeroStars });
    p = await storageService.getProgress();
    expect(p.stars).toBe(5);
    expect(p.gameStats['math-quiz'].timesPlayed).toBe(3);
  });

  test('2.4 recordGameScore with skipBonusCoins increments Games Played without extra coins', async () => {
    await storageService.recordGameScore('wordbuilder', 1, { skipBonusCoins: true });
    const p = await storageService.getProgress();
    expect(p.gameStats.wordbuilder.timesPlayed).toBe(1);
    expect(p.coins).toBe(50);
  });

  test('2.2 completeLesson in AppContext does not auto-credit tracing or ghadiya daily missions', () => {
    const appCtxSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'context', 'AppContext.tsx'), 'utf8');
    const completeBlock = appCtxSrc.slice(
      appCtxSrc.indexOf('const completeLesson ='),
      appCtxSrc.indexOf('const recordScore =')
    );
    expect(completeBlock).not.toContain("recordDailyMissionEvent('tracing'");
    expect(completeBlock).not.toContain("recordDailyMissionEvent('ghadiya'");

    const ghadiyaSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'components', 'GhadiyaTableView.tsx'), 'utf8');
    expect(ghadiyaSrc).toContain("recordDailyMissionEvent('ghadiya'");

    const drawingSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'drawing.tsx'), 'utf8');
    expect(drawingSrc).toContain("recordDailyMissionEvent('tracing'");
  });

  test('2.3 wordbuilder hides +10 on same-day replay via nextWordPlain', () => {
    const wbSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'wordbuilder.tsx'), 'utf8');
    expect(wbSrc).toContain('nextWordPlain');
    expect(wbSrc).toContain('earnedCoinsThisSolve');
    expect(wbSrc).toContain("recordScore('wordbuilder'");
    expect(wbSrc).toContain('skipBonusCoins: true');
  });

  test('ghadiya row completion and lesson TracingCanvas credit daily missions cleanly', () => {
    const ghadiyaSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'components', 'GhadiyaTableView.tsx'), 'utf8');
    expect(ghadiyaSrc).toContain('markTableRowHeardToday');
    expect(ghadiyaSrc).toContain('autoPlayingTable === tNum');
    expect(ghadiyaSrc).not.toContain('backendService.syncLessonProgress');

    const lessonDetailSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'lessons', '[id].tsx'), 'utf8');
    const finishBlock = lessonDetailSrc.slice(
      lessonDetailSrc.indexOf('const handleFinish ='),
      lessonDetailSrc.indexOf('const navigateToLesson =')
    );
    expect(finishBlock).toContain('if (customResult && result.stars > 0)');
    expect(finishBlock).toContain("recordDailyMissionEvent('tracing'");
  });

  test('ghadiya category headers match ageGroup table ranges and progress separates total vs weekly time', () => {
    const lessonsIndexSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'lessons', 'index.tsx'), 'utf8');
    expect(lessonsIndexSrc).toContain("'Math Tables (1 to 2)'");
    expect(lessonsIndexSrc).toContain("'Tables 1 to 2 (Table format)'");
    expect(lessonsIndexSrc).toContain("'Math Tables (1 to 10)'");
    expect(lessonsIndexSrc).toContain("'Tables 1 to 10 (Table format)'");

    const progressSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'progress.tsx'), 'utf8');
    expect(progressSrc).toContain("'Total Learning Time'");
    const weeklyFooterSection = progressSrc.slice(
      progressSrc.indexOf('This Week Learning:'),
      progressSrc.indexOf('Daily Goal Status:')
    );
    expect(weeklyFooterSection).toContain('<Art.ClockArt');
    expect(weeklyFooterSection).not.toContain('ICON_3D_STAR');
  });
});

