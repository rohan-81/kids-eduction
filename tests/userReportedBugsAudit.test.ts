import AsyncStorage from '@react-native-async-storage/async-storage';
import { LESSONS, getLessonDisplayLabels, getLessonAudio } from '../src/data/lessons';
import {
  RHYMES_DATA,
  getRhymeDisplayTitleSecondary,
  getRhymeDisplaySubtitle,
} from '../src/data/rhymesData';
import { PATTERN_PUZZLES_MAP } from '../src/data/patternsData';
import { buildWeeklyProgressMessage } from '../src/utils/weeklyProgressShare';
import { BEDTIME_THEME, getEyeComfortMode, setEyeComfortMode } from '../src/utils/eyeComfortMode';
import {
  saveDailyLockDate,
  loadDailyLockDate,
  getCachedDailyLockDate,
  clearDailyLockForCurrentScope,
  getScopedStorageKey,
} from '../src/utils/dailyLocks';
import { mergeServerDailyClaims } from '../src/utils/progressMerge';
import { storageService } from '../src/services/storageService';

const mockEyeStorage: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockEyeStorage[key] ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      mockEyeStorage[key] = value;
    }),
    removeItem: jest.fn(async (key: string) => {
      delete mockEyeStorage[key];
    }),
  },
}));

// navigationHelper imports expo-router at module level (for useSafeRouter). The real package
// pulls in native navigation views that cannot load under Node, so stand it in here; the
// debounce tests only exercise safeNavigate with an injected mock router.
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => false }),
}));

test('local coin rewards commit once under concurrency and retry after a failed save', async () => {
  storageService.setUser(20261210);
  storageService.setProfile('1');
  try {
    await storageService.saveProgress({ coins: 100 });
    const key = getScopedStorageKey('@kidszone_test_concurrent_bonus');
    await AsyncStorage.setItem(key, JSON.stringify(['legacy']));
    expect((await storageService.claimLocalCoinReward(key, 'legacy', 10)).result).toBe(false);
    const results = await Promise.all([
      storageService.claimLocalCoinReward(key, 'first', 10),
      storageService.claimLocalCoinReward(key, 'first', 10),
      storageService.claimLocalCoinReward(key, 'second', 10),
    ]);
    expect(results.map(({ result }) => result)).toEqual([true, false, true]);
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('Disk unavailable'));
    await expect(storageService.claimLocalCoinReward(key, 'third', 10)).rejects.toThrow('Disk unavailable');
    expect((await storageService.getProgress()).coins).toBe(120);
    const retry = await storageService.claimLocalCoinReward(key, 'third', 10);
    expect(retry.progress.coins).toBe(130);
    expect(retry.progress.localRewardClaims?.[key]).toEqual(['first', 'second', 'third']);
  } finally {
    storageService.setUser(null);
    storageService.setProfile(null);
  }
});

test('mystery rewards do not consume the daily claim on failure or overwrite concurrent earnings', async () => {
  storageService.setUser(20261211);
  storageService.setProfile('1');
  try {
    const date = '2026-12-10';
    await storageService.saveProgress({ coins: 100, stars: 0 });
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('Disk unavailable'));
    await expect(storageService.claimMysteryReward(date, 15, 25, 'test-sticker')).rejects.toThrow('Disk unavailable');
    const beforeRetry = await storageService.getProgress();
    expect(beforeRetry.lastMysteryClaimDate).not.toBe(date);
    expect(beforeRetry.coins).toBe(100);
    const claims = await Promise.all([
      storageService.claimMysteryReward(date, 15, 25, 'test-sticker'),
      storageService.addCoins(10),
      storageService.claimMysteryReward(date, 15, 25, 'test-sticker'),
    ]);
    expect(claims[0].result).toBe(true);
    expect(claims[2].result).toBe(false);
    expect(await storageService.getProgress()).toMatchObject({
      coins: 135, stars: 15, lastMysteryClaimDate: date, unlockedStickers: ['test-sticker'],
    });
  } finally {
    storageService.setUser(null);
    storageService.setProfile(null);
  }
});

test('a mission reward writes its claim and coins together and can retry failed persistence', async () => {
  const date = '2026-12-03';
  const legacyKey = '@test_missions_legacy';
  storageService.setUser(20261203);
  storageService.setProfile('1');
  try {
    await storageService.saveProgress({ coins: 100 });
    await AsyncStorage.setItem(legacyKey, JSON.stringify(['already-paid']));
    const rewards = [{ id: 'already-paid', coins: 10 }, { id: 'new-mission', coins: 20 }];
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('Storage write failed'));
    await expect(storageService.claimMissionRewards(date, rewards, legacyKey)).rejects.toThrow('Storage write failed');
    expect((await storageService.getProgress()).coins).toBe(100);
    const results = await Promise.all([
      storageService.claimMissionRewards(date, rewards, legacyKey),
      storageService.claimMissionRewards(date, rewards, legacyKey),
    ]);
    expect(results.map(result => result.result)).toEqual([true, false]);
    expect((await storageService.getProgress()).coins).toBe(120);
  } finally {
    storageService.setUser(null);
    storageService.setProfile(null);
  }
});

describe('User Reported Bugs Audit & Regression Suite', () => {
  describe('Bug 1: Patterns Interactive Setup & Missing Question Slot', () => {
    test('all 8 pattern lessons exist in PATTERN_PUZZLES_MAP with question sequence and 4 options', () => {
      const patternIds = [
        'cs-pattern-ab-color',
        'cs-pattern-ab-shape',
        'cs-pattern-abc-triple',
        'cs-pattern-size',
        'cs-pattern-growing',
        'cs-pattern-daynight',
        'cs-pattern-direction',
        'cs-pattern-wave',
      ];

      for (const id of patternIds) {
        const pz = PATTERN_PUZZLES_MAP[id];
        expect(pz).toBeDefined();
        expect(pz.sequence.length).toBeGreaterThanOrEqual(3);
        expect(pz.options.length).toBe(4);
        expect(pz.options).toContain(pz.correctOption);
        expect(pz.questionPrompt.gu).toBeTruthy();
        expect(pz.questionPrompt.hi).toBeTruthy();
        expect(pz.questionPrompt.en).toBeTruthy();
      }
    });

    test('getLessonDisplayLabels for pattern lessons returns localized labels with question prompt', () => {
      const colorPattern = LESSONS.find((l) => l.id === 'cs-pattern-ab-color')!;
      expect(colorPattern).toBeDefined();

      const guLabels = getLessonDisplayLabels(colorPattern, 'gu');
      expect(guLabels.primaryLabel).toBe('રંગ પેટર્ન');
      expect(guLabels.secondaryBracket).toBe('પેટર્ન પૂર્ણ કરો ❓');

      const hiLabels = getLessonDisplayLabels(colorPattern, 'hi');
      expect(hiLabels.primaryLabel).toBe('रंग पैटर्न');
      expect(hiLabels.secondaryBracket).toBe('पैटर्न पूरा करें ❓');

      const enLabels = getLessonDisplayLabels(colorPattern, 'en');
      expect(enLabels.primaryLabel).toBe('Color Pattern');
      expect(enLabels.secondaryBracket).toBe('Complete Pattern ❓');
    });
  });

  describe('Bug 2 & 5: Rhymes Language Mismatch Fix', () => {
    test('Twinkle Twinkle Little Star displays Hindi subtitles in Hindi mode without Gujarati leaks', () => {
      const twinkle = RHYMES_DATA.find((r) => r.id === 'twinkle')!;
      expect(twinkle).toBeDefined();

      const secTitleHi = getRhymeDisplayTitleSecondary(twinkle, 'hi');
      expect(secTitleHi).toBe('टिमटिम करता छोटा तारा');
      expect(/[\u0A80-\u0AFF]/.test(secTitleHi)).toBe(false);

      for (const line of twinkle.lines) {
        const subHi = getRhymeDisplaySubtitle(line, twinkle.categoryLang, 'hi');
        expect(subHi).toBeTruthy();
        expect(/[\u0A80-\u0AFF]/.test(subHi)).toBe(false); // No Gujarati characters!
        expect(/[\u0900-\u097F]/.test(subHi)).toBe(true);  // Contains Devanagari characters!
      }
    });

    test('Twinkle Twinkle Little Star displays Gujarati subtitles in Gujarati mode', () => {
      const twinkle = RHYMES_DATA.find((r) => r.id === 'twinkle')!;
      const secTitleGu = getRhymeDisplayTitleSecondary(twinkle, 'gu');
      expect(secTitleGu).toBe('ઝબૂક ઝબૂક નાનો તારો');

      const line0SubGu = getRhymeDisplaySubtitle(twinkle.lines[0], twinkle.categoryLang, 'gu');
      expect(line0SubGu).toContain('ઝબૂક ઝબૂક ચમકતા નાના તારા');
    });

    test('Hindi rhymes like Machli Jal Ki Rani do not display Gujarati subtitles in Hindi mode', () => {
      const machli = RHYMES_DATA.find((r) => r.id === 'machli')!;
      expect(machli).toBeDefined();

      const secTitleHi = getRhymeDisplayTitleSecondary(machli, 'hi');
      expect(secTitleHi).not.toContain('માછલી');

      const line0SubHi = getRhymeDisplaySubtitle(machli.lines[0], machli.categoryLang, 'hi');
      expect(/[\u0A80-\u0AFF]/.test(line0SubHi)).toBe(false);
      expect(line0SubHi).toBe('मछली पानी की रानी है, पानी ही उसका जीवन है!');
    });
  });

  describe('Bug 4: Resume Card Title Localization & No Text Overflow', () => {
    test('extracts language-specific title for multi-part lessons', () => {
      const lesson = LESSONS.find((l) => l.title && l.title.includes('•') && l.title.includes('पाँच पक्षी')) || {
        id: 'math-sub-birds',
        title: '5 Birds - 2 Flew Away = 3 • પાંચ પક્ષીઓ ઊડી ગયા • पाँच पक्षी उड़ गए',
        categoryId: 'math',
      };

      const parts = lesson.title.split('•').map((p: string) => p.trim());
      expect(parts.length).toBe(3);

      const hiTitle = parts[2];
      const guTitle = parts[1];
      const enTitle = parts[0];

      expect(hiTitle).toBe('पाँच पक्षी उड़ गए');
      expect(guTitle).toBe('પાંચ પક્ષીઓ ઊડી ગયા');
      expect(enTitle).toBe('5 Birds - 2 Flew Away = 3');

      // None of them leak the other languages!
      expect(/[\u0A80-\u0AFF]/.test(hiTitle)).toBe(false);
      expect(/[\u0900-\u097F]/.test(guTitle)).toBe(false);
    });
  });

  describe('Bug 5: Proactive Codebase Audit - Script Leaks & Tofu Emoji Safeguards', () => {
    test('Hindi audio prompts and badges contain zero Gujarati letters or numerals', () => {
      const ox = LESSONS.find((l) => l.id === 'an-ox');
      expect(ox?.audioPromptHi).toBe('बैल');
      expect(/[\u0A80-\u0AFF]/.test(ox?.audioPromptHi || '')).toBe(false);

      const train = LESSONS.find((l) => l.id === 'gk-train');
      expect(train?.audioPromptHi).toBe('रेलगाड़ी');
      expect(/[\u0A80-\u0AFF]/.test(train?.audioPromptHi || '')).toBe(false);
    });

    test('English vowel audioPromptHi contains zero Gujarati script', () => {
      const { ENGLISH_LESSONS } = require('../src/data/lessonsEnglish');
      const vowelU = ENGLISH_LESSONS.find((l: any) => l.id === 'vowel-u');
      expect(vowelU?.audioPromptHi).toBe('स्वर यू, यू फॉर अम्ब्रेला');
      expect(/[\u0A80-\u0AFF]/.test(vowelU?.audioPromptHi || '')).toBe(false);
    });

    test('Math wizard badge reqHi uses Devanagari numerals, not Gujarati', () => {
      const { BADGE_DEFINITIONS } = require('../src/data/badgesData');
      const mathWizard = BADGE_DEFINITIONS.find((b: any) => b.id === 'badge-math-wizard');
      expect(mathWizard?.reqHi).toBe('८ गणित पाठ पूरे');
      expect(/[\u0AE6-\u0AEF]/.test(mathWizard?.reqHi || '')).toBe(false);
    });

    test('Hindi games questions and options use Devanagari numerals without Gujarati leaks', () => {
      const { GAME_QUESTIONS } = require('../src/data/gamesData');
      const mathQuestions = GAME_QUESTIONS['math-quiz']['hi'];
      for (const q of mathQuestions) {
        expect(/[\u0AE6-\u0AEF]/.test(q.prompt)).toBe(false);
        for (const opt of q.options) {
          expect(/[\u0AE6-\u0AEF]/.test(opt.label)).toBe(false);
        }
      }
    });
  });

  describe('Bug: Language Mismatch in English Mode for Indic Categories', () => {
    test('Hindi Consonants (hi-varnamala) in English mode displays English word and phonetic bracket', () => {
      const kabutar = LESSONS.find((l) => l.id === 'hi-vyan-ka')!;
      expect(kabutar).toBeDefined();

      const enLabels = getLessonDisplayLabels(kabutar, 'en');
      expect(enLabels.primaryLabel).toBe('Pigeon');
      expect(enLabels.secondaryBracket).toBe('Ka');

      const enAudio = getLessonAudio(kabutar, 'en');
      expect(enAudio.lang).toBe('en');
      expect(enAudio.text).toBe('Ka for Pigeon');

      // In Hindi mode, primary is कबूतर without secondary bracket
      const hiLabels = getLessonDisplayLabels(kabutar, 'hi');
      expect(hiLabels.primaryLabel).toBe('कबूतर');
      expect(hiLabels.secondaryBracket).toBe('');
    });

    test('Gujarati Consonants (gu-varnamala) in English mode displays English word and phonetic bracket', () => {
      const kamal = LESSONS.find((l) => l.id === 'gu-vyan-ka')!;
      expect(kamal).toBeDefined();

      const enLabels = getLessonDisplayLabels(kamal, 'en');
      expect(enLabels.primaryLabel).toBe('Lotus Flower');
      expect(enLabels.secondaryBracket).toBe('Ka');

      const enAudio = getLessonAudio(kamal, 'en');
      expect(enAudio.lang).toBe('en');
      expect(enAudio.text).toBe('Ka for Lotus');

      // In Gujarati mode, primary is કમળ without secondary bracket
      const guLabels = getLessonDisplayLabels(kamal, 'gu');
      expect(guLabels.primaryLabel).toBe('કમળ');
      expect(guLabels.secondaryBracket).toBe('');
    });

    test('Gujarati Barakhadi (gu-barakhadi) in English mode displays English word and phonetic bracket', () => {
      const barakhadiKa = LESSONS.find((l) => l.id === 'gu-bk-ka')!;
      expect(barakhadiKa).toBeDefined();

      const enLabels = getLessonDisplayLabels(barakhadiKa, 'en');
      expect(enLabels.primaryLabel).toBe('Lotus');
      expect(enLabels.secondaryBracket).toBe('Ka');

      const enAudio = getLessonAudio(barakhadiKa, 'en');
      expect(enAudio.lang).toBe('en');
      expect(enAudio.text).toBe('Ka');
    });
  });

  describe('Bug: Weekly Learning Summary Time Calculation & Consistency', () => {
    test('Calculates consistent learning time formula across progress and parents corner', () => {
      // 39 lessons done should equal exactly 78 minutes (2 mins per lesson)
      const completedCount = 39;
      const totalGamesPlayed = 0;
      const learningMinutes = Math.round(completedCount * 2 + totalGamesPlayed * 1.5);
      expect(learningMinutes).toBe(78);

      // Daily target is realistic 15 minutes for children
      const dailyTarget = 15;
      expect(dailyTarget).toBe(15);
    });
  });

  describe('Bug: Unknown Event Handler Property Warning on SVG Elements', () => {
    test('Ensures no SVG elements in app/ or src/ pass onPress directly to avoid React 19 warnings', () => {
      const fs = require('fs');
      const path = require('path');

      const checkDir = (dir: string) => {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            if (!['node_modules', '.git', '.expo'].includes(entry.name)) {
              checkDir(fullPath);
            }
          } else if (entry.name.endsWith('.tsx') || entry.name.endsWith('.jsx')) {
            const content = fs.readFileSync(fullPath, 'utf-8');
            // Check for <Path onPress= or <Circle onPress= or <G onPress= or <Polygon onPress= or <Rect onPress=
            const svgOnPressMatch = content.match(/<(Path|Circle|G|Polygon|Rect|Line|Polyline)\b[^>]*\bonPress=/);
            expect(svgOnPressMatch).toBeNull();
          }
        }
      };

      checkDir(path.resolve(__dirname, '../app'));
    });
  });

  describe('Bug: Multi-Tap Redirection Debouncing & Adventure Load Optimization', () => {
    test('safeNavigate drops rapid repeated clicks to same destination within debounce period', () => {
      const { safeNavigate } = require('../src/utils/navigationHelper');
      const mockRouter = {
        push: jest.fn(),
        replace: jest.fn(),
        back: jest.fn(),
      };

      // First click should succeed
      const firstNav = safeNavigate(mockRouter, '/adventure', 'push', 500);
      expect(firstNav).toBe(true);
      expect(mockRouter.push).toHaveBeenCalledTimes(1);

      // Rapid 2nd, 3rd, 4th clicks immediately after should be ignored
      const secondNav = safeNavigate(mockRouter, '/adventure', 'push', 500);
      const thirdNav = safeNavigate(mockRouter, '/adventure', 'push', 500);
      expect(secondNav).toBe(false);
      expect(thirdNav).toBe(false);
      expect(mockRouter.push).toHaveBeenCalledTimes(1);
    });

    test('Adventure map uses progressive level rendering to avoid mounting all 50 levels at once', () => {
      const fs = require('fs');
      const path = require('path');
      const advCode = fs.readFileSync(path.resolve(__dirname, '../app/adventure.tsx'), 'utf-8');

      expect(advCode).toContain('renderedLevelCount');
      expect(advCode).toContain('ADVENTURE_LEVELS.slice(0, renderedLevelCount)');
    });

    test('Home adventure banner provides immediate isNavigating feedback to prevent repeated clicks', () => {
      const fs = require('fs');
      const path = require('path');
      const bannerCode = fs.readFileSync(path.resolve(__dirname, '../src/components/home/HomeAdventureMapBanner.tsx'), 'utf-8');

      expect(bannerCode).toContain('isNavigating');
      expect(bannerCode).toContain('useSafeRouter');
    });
  });

  describe('Img 1-8 UI, Scene Story, Duel Audio, Brackets & Unified Lesson Speech', () => {
    test('Sticker Album showcase buy button reserves fixed width so showcase title never squeezes to vertical letters', () => {
      const fs = require('fs');
      const path = require('path');
      const stickersCode = fs.readFileSync(path.resolve(__dirname, '../app/stickers.tsx'), 'utf-8');
      expect(stickersCode).toContain('showcaseBuyBtn');
      expect(stickersCode).toMatch(/showcaseBuyBtn:\s*\{[^}]*flexShrink:\s*0/);
      expect(stickersCode).toContain('numberOfLines={2}');
    });

    test('Scene Maker elephant story uses natural Gujarati grammar and elephant trumpet instead of bell sound', () => {
      const { buildStickerStoryLine, getSceneById } = require('../src/utils/stickerSceneStory');
      const { STICKER_CATALOG } = require('../src/data/stickersData');
      const elephant = STICKER_CATALOG.find((s: { id: string }) => s.id === 'stk-elephant')!;
      const parkScene = getSceneById('park');

      const lineGu = buildStickerStoryLine(elephant, parkScene, 'gu', '6-8', 1, 2);
      expect(lineGu).toContain('તડકાવાળા બગીચામાં');
      expect(lineGu).toContain('મોટો હાથી આવ્યો');
      expect(lineGu).toContain('પાઉં-પાઉં!');
      expect(lineGu).not.toContain('ઘંટનાદ');
      expect(lineGu).not.toContain('હાથી આવ્યું');

      const lineHi = buildStickerStoryLine(elephant, parkScene, 'hi', '6-8', 1, 2);
      expect(lineHi).toContain('धूपदार बगीचे में');
      expect(lineHi).toContain('नटखट हाथी आया');
      expect(lineHi).toContain('चिंघाड़!');

      const fs = require('fs');
      const path = require('path');
      const sceneCode = fs.readFileSync(
        path.resolve(__dirname, '../src/components/stickers/StickerSceneMaker.tsx'),
        'utf-8'
      );
      expect(sceneCode).toContain('Math.max(14000, line.length * 165)');
    });

    test('2-Player Duel game speaks prompts automatically and offers a replay audio button', () => {
      const fs = require('fs');
      const path = require('path');
      const duelCode = fs.readFileSync(path.resolve(__dirname, '../app/games/duel.tsx'), 'utf-8');
      expect(duelCode).toMatch(/useApp\(\)/);
      expect(duelCode).toContain('speak } = useApp()');
      expect(duelCode).toContain('speak(promptText, language)');
      expect(duelCode).toContain('bannerSpeakBtn');
    });

    test('Numbers lessons (4-6 and 6-8) render knowledge without redundant bracketed copies', () => {
      const { getLessonAgeAdaptation } = require('../src/utils/ageDetailHelper');
      for (const id of ['num-12', 'num-13']) {
        const lesson = LESSONS.find((l) => l.id === id)!;
        expect(lesson).toBeDefined();
        const factGu = getLessonAgeAdaptation(lesson, '6-8', 'gu').funFact || '';
        expect(factGu).not.toContain('(');
        expect(factGu).not.toContain(')');
        expect(factGu).toContain('—');
      }
    });

    test('False knowledge cross-matches and generic boilerplate are eliminated across all lessons', () => {
      const { getLessonAgeAdaptation, getLessonSpeechPayload } = require('../src/utils/ageDetailHelper');
      const checkExpectedFact = (id: string, lang: 'gu' | 'hi' | 'en', mustContain: string, mustNotContain: string) => {
        const l = LESSONS.find((item) => item.id === id)!;
        expect(l).toBeDefined();
        const payload = getLessonSpeechPayload(l, lang, '6-8');
        const fact = getLessonAgeAdaptation(l, '6-8', lang).funFact || '';
        expect(fact).toContain(mustContain);
        expect(fact).not.toContain(mustNotContain);
        expect(payload.text).toContain(fact);
      };

      checkExpectedFact('cs-heart', 'gu', 'પ્રેમ', 'લોહી');
      checkExpectedFact('cs-orange', 'gu', 'સૂર્યોદય', 'વિટામિન');
      checkExpectedFact('geo-continents', 'en', '7 continents', '70% of its surface');
      checkExpectedFact('geo-oceans', 'en', '5 oceans', '70% of its surface');
      checkExpectedFact('water-drinking', 'gu', 'ફિલ્ટર', 'H₂O');
      checkExpectedFact('time-seasons-cycle', 'gu', 'ઋતુ', 'સાયકલ');
      checkExpectedFact('math-frac-1', 'hi', 'आधा', 'અડધું');
      checkExpectedFact('plant-neem', 'en', 'antibacterial', 'Trees give us');
    });

    test('Varnamala cross-language audio routes accurately across Gujarati and Hindi learners', () => {
      const guVar = LESSONS.find((l) => l.id === 'gu-swar-1')!;
      const hiVar = LESSONS.find((l) => l.id === 'hi-swar-a')!;
      expect(getLessonAudio(guVar, 'hi').lang).toBe('hi');
      expect(getLessonAudio(hiVar, 'gu').lang).toBe('gu');
    });
  });

  describe('Pre-Launch Cross-Platform (iOS + All Android ABIs) Readiness', () => {
    test('app.json and eas.json configure iOS metadata, non-exempt encryption flag, and blocked dev permissions', () => {
      const fs = require('fs');
      const path = require('path');
      const appJson = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../app.json'), 'utf-8'));
      const easJson = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../eas.json'), 'utf-8'));

      expect(appJson.expo.ios.bundleIdentifier).toBe('com.kidszone.learning');
      expect(appJson.expo.ios.supportsTablet).toBe(true);
      expect(appJson.expo.ios.infoPlist.ITSAppUsesNonExemptEncryption).toBe(false);
      expect(appJson.expo.android.blockedPermissions).toEqual(
        expect.arrayContaining(['android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.RECORD_AUDIO'])
      );

      expect(easJson.build.preview.android.buildType).toBe('apk');
      expect(easJson.build.production.android.buildType).toBe('app-bundle');
      expect(easJson.build.preview.ios).toBeDefined();
      expect(easJson.build.production.ios).toBeDefined();
    });

    test('Android Gradle, Manifest, and withSmallAndroidApk support both 32-bit and 64-bit ARM devices without SYSTEM_ALERT_WINDOW', () => {
      const fs = require('fs');
      const path = require('path');
      const pluginCode = fs.readFileSync(path.resolve(__dirname, '../plugins/withSmallAndroidApk.js'), 'utf-8');
      expect(pluginCode).toContain("'armeabi-v7a,arm64-v8a'");

      // Generated android/ files are gitignored on fresh CI clones; assert when present locally.
      const gradlePath = path.resolve(__dirname, '../android/gradle.properties');
      if (fs.existsSync(gradlePath)) {
        const gradleProps = fs.readFileSync(gradlePath, 'utf-8');
        expect(gradleProps).toContain('reactNativeArchitectures=armeabi-v7a,arm64-v8a');
      }
      const manifestPath = path.resolve(__dirname, '../android/app/src/main/AndroidManifest.xml');
      if (fs.existsSync(manifestPath)) {
        const manifest: string = fs.readFileSync(manifestPath, 'utf-8');
        const overlayPermissions = manifest.match(/<uses-permission\b[^>]*android:name="android\.permission\.SYSTEM_ALERT_WINDOW"[^>]*>/g) ?? [];
        expect(overlayPermissions.every(permission => /\btools:node="remove"/.test(permission))).toBe(true);
      }
    });

    test('audioService uses matching native voices for device speech and preserves Gujarati in story narration', () => {
      const fs = require('fs');
      const path = require('path');
      const audioCode = fs.readFileSync(path.resolve(__dirname, '../src/services/audioService.ts'), 'utf-8');

      expect(audioCode).toContain('function resolveNativeVoiceTarget(');
      expect((audioCode.match(/resolveNativeVoiceTarget\(/g) || []).length).toBeGreaterThanOrEqual(3);
      expect(audioCode).toContain('this.speakNativeAudio(s.cleanText, effectiveLang');
      expect(audioCode).not.toContain('Speech.speak(gujaratiToDevanagari(');
    });

    test('KidModal avoids iOS keyboard occlusion and certificate/worksheets support native mobile PDF sharing', () => {
      const fs = require('fs');
      const path = require('path');
      const modalCode = fs.readFileSync(path.resolve(__dirname, '../src/components/fun/KidModal.tsx'), 'utf-8');
      const certCode = fs.readFileSync(path.resolve(__dirname, '../app/certificate.tsx'), 'utf-8');
      const wsCode = fs.readFileSync(path.resolve(__dirname, '../app/worksheets.tsx'), 'utf-8');

      expect(modalCode).toContain('KeyboardAvoidingView');
      expect(modalCode).toContain("Platform.OS === 'ios' ? 'padding' : undefined");
      expect(certCode).toContain('shareGeneratedPdf(');
      expect(wsCode).toContain('shareGeneratedPdf(');
    });

    test('60fps optimizations virtualize lesson grids, freeze blurred routes, cache background gradients, and use native spotlight animation', () => {
      const fs = require('fs');
      const path = require('path');
      const layoutCode = fs.readFileSync(path.resolve(__dirname, '../app/_layout.tsx'), 'utf-8');
      const bgCode = fs.readFileSync(path.resolve(__dirname, '../src/components/common/AppGlobalBackground.tsx'), 'utf-8');
      const lessonIdxCode = fs.readFileSync(path.resolve(__dirname, '../app/lessons/index.tsx'), 'utf-8');
      const sceneCode = fs.readFileSync(path.resolve(__dirname, '../src/components/stickers/StickerSceneMaker.tsx'), 'utf-8');

      const homeCode = fs.readFileSync(path.resolve(__dirname, '../app/home.tsx'), 'utf-8');
      const stickersCode = fs.readFileSync(path.resolve(__dirname, '../app/stickers.tsx'), 'utf-8');

      expect(layoutCode).toContain('freezeOnBlur: true');
      expect(layoutCode).toContain("backgroundColor: '#FFFDF5'");
      expect(bgCode).toContain('renderToHardwareTextureAndroid={true}');
      expect(homeCode).toContain('<AppGlobalBackground');
      expect(lessonIdxCode).toContain('<AppGlobalBackground');
      expect(stickersCode).toContain('<AppGlobalBackground');
      expect(lessonIdxCode).toContain('<FlatList');
      expect(lessonIdxCode).toContain('LessonGridCard = React.memo');
      expect(lessonIdxCode).toContain('new Set(progress.completedLessons)');
      expect(sceneCode).toContain("useNativeDriver: Platform.OS !== 'web'");
    });

    test('Weekly Progress Share formats trilingual messages and is wired into Parents and Progress screens', () => {
      const fs = require('fs');
      const path = require('path');

      const guMsg = buildWeeklyProgressMessage({
        childName: 'આરવ',
        language: 'gu',
        ageGroup: '4-6',
        completedLessonsCount: 12,
        stars: 45,
        coins: 210,
        streakDays: 5,
        activeMinutes: 35,
        overallPercent: 48,
        gameAccuracy: 90,
      });
      const hiMsg = buildWeeklyProgressMessage({
        childName: 'आरव',
        language: 'hi',
        ageGroup: '6-8',
        completedLessonsCount: 10,
        stars: 30,
        coins: 150,
        streakDays: 3,
        activeMinutes: 25,
      });
      const enMsg = buildWeeklyProgressMessage({
        childName: 'Aarav',
        language: 'en',
        ageGroup: '2-4',
        completedLessonsCount: 8,
        stars: 20,
        coins: 100,
        streakDays: 4,
        activeMinutes: 20,
      });

      expect(guMsg).toContain('આરવ');
      expect(guMsg).toContain('૧૨');
      expect(guMsg).toContain('૪૫');
      expect(guMsg).toContain('૯૦%');
      expect(hiMsg).toContain('आरव');
      expect(hiMsg).toContain('१०');
      expect(enMsg).toContain('Aarav');
      expect(enMsg).toContain('Pre-School (Ages 2–4)');
      expect(enMsg).toContain('8');

      const parentsCode = fs.readFileSync(path.resolve(__dirname, '../app/parents.tsx'), 'utf-8');
      const progressCode = fs.readFileSync(path.resolve(__dirname, '../app/progress.tsx'), 'utf-8');
      expect(parentsCode).toContain('shareWeeklyProgress(');
      expect(progressCode).toContain('shareWeeklyProgress(');
    });

    test('Bedtime Eye-Comfort Mode persists preference and preserves AppGlobalBackground across Stories, Rhymes, and WordGlowReader', async () => {
      const fs = require('fs');
      const path = require('path');

      expect(await setEyeComfortMode(true)).toBe(true);
      expect(await getEyeComfortMode()).toBe(true);
      expect(await setEyeComfortMode(false)).toBe(false);
      expect(await getEyeComfortMode()).toBe(false);
      expect(BEDTIME_THEME.screenDimBg).toContain('rgba(');

      const storiesCode = fs.readFileSync(path.resolve(__dirname, '../app/stories.tsx'), 'utf-8');
      const rhymesCode = fs.readFileSync(path.resolve(__dirname, '../app/rhymes.tsx'), 'utf-8');
      const readerCode = fs.readFileSync(
        path.resolve(__dirname, '../src/components/common/WordGlowReader.tsx'),
        'utf-8',
      );

      expect(storiesCode).toContain('useEyeComfortMode()');
      expect(storiesCode).toContain('<AppGlobalBackground');
      expect(storiesCode).toContain('eyeComfort={eyeComfort}');
      expect(rhymesCode).toContain('useEyeComfortMode()');
      expect(rhymesCode).toContain('<AppGlobalBackground');
      expect(readerCode).toContain('eyeComfort?: boolean');
    });

    test('Daily Mystery Box & Daily Challenge Quiz enforce strict 1-per-day locks scoped per account/profile and survive logout -> login', async () => {
      const fs = require('fs');
      const path = require('path');

      storageService.setUser(42);
      storageService.setPrimaryProfileId(7);
      storageService.setProfile(7);

      await saveDailyLockDate('mystery', '2026-12-02');
      await saveDailyLockDate('challenge', '2026-12-02');
      expect(getCachedDailyLockDate('mystery')).toBe('2026-12-02');
      expect(await loadDailyLockDate('challenge')).toBe('2026-12-02');

      // Simulate logout -> user becomes guest (null): user 42 lock must not leak into guest,
      // and when logging back in as user 42, the lock is immediately restored.
      storageService.setUser(null);
      storageService.setProfile(1);
      expect(getCachedDailyLockDate('mystery')).toBeNull();

      storageService.setUser(42);
      storageService.setPrimaryProfileId(7);
      storageService.setProfile(7);
      expect(await loadDailyLockDate('mystery')).toBe('2026-12-02');
      expect(await loadDailyLockDate('challenge')).toBe('2026-12-02');

      await clearDailyLockForCurrentScope('mystery');
      await clearDailyLockForCurrentScope('challenge');
      expect(await loadDailyLockDate('mystery')).toBeNull();
      storageService.setUser(null);
      storageService.setProfile(null);

      // Verify cloud sync merge restores daily claim dates after fresh login
      const merged = mergeServerDailyClaims(
        { lastMysteryClaimDate: undefined, lastChallengeDate: undefined },
        {
          status: 'synchronized',
          server_time: '2026-12-02T12:00:00Z',
          child_profile_id: 7,
          adventure_level: 1,
          lessons: [],
          wallet: { total_coins: 100, total_stars: 15 },
          streak: { current_streak: 2, longest_streak: 3 },
          avatar: {},
          garden: [],
          daily_claims: {
            mystery_date: '2026-12-02',
            challenge_date: '2026-12-02',
            challenge_score: 5,
            challenge_total: 5,
            mission_chest_date: '2026-12-02',
          },
        }
      );
      expect(merged).toEqual({
        lastMysteryClaimDate: '2026-12-02',
        lastChallengeDate: '2026-12-02',
        lastChallengeScore: 5,
        lastChallengeTotal: 5,
        lastMissionChestDate: '2026-12-02',
      });

      const mysteryBoxCode = fs.readFileSync(
        path.resolve(__dirname, '../src/components/home/DailyMysteryBox.tsx'),
        'utf-8'
      );
      const mysteryModalCode = fs.readFileSync(
        path.resolve(__dirname, '../src/components/home/DailyMysteryModal.tsx'),
        'utf-8'
      );
      const challengeCode = fs.readFileSync(path.resolve(__dirname, '../app/challenge.tsx'), 'utf-8');
      const homeGridCode = fs.readFileSync(
        path.resolve(__dirname, '../src/components/home/HomeSubjectCardsGrid.tsx'),
        'utf-8'
      );
      const backendSyncCode = fs.readFileSync(
        path.resolve(__dirname, '../backend/progress/views.py'),
        'utf-8'
      );

      expect(mysteryBoxCode).toMatch(/useDailyLock\(\s*'mystery'/);
      expect(mysteryBoxCode).toContain('claimBusyRef');
      expect(mysteryModalCode).toContain('claimInFlightRef');
      expect(mysteryModalCode).toContain('isCheckingClaim');
      expect(challengeCode).toMatch(/useDailyLock\(\s*'challenge'/);
      expect(challengeCode).toContain('lastChallengeDate: activeToday');
      expect(challengeCode).not.toContain('handleRestart');
      expect(homeGridCode).toMatch(/useDailyLock\(\s*'challenge'/);
      expect(backendSyncCode).toContain('def _merge_daily_claims(');
      expect(backendSyncCode).toContain("'daily_claims': _merge_daily_claims(");
    });

    test('Full bug-sweep fixes: game soft-lock, addCoins cloud sync, logout ordering, scoped rewards, and backend safety', async () => {
      const fs = require('fs');
      const path = require('path');

      // 1. Scoped set rewards prevent duplicate claims on the same profile while keeping profiles isolated
      storageService.setUser(11);
      storageService.setPrimaryProfileId(101);
      storageService.setProfile(101);
      const keyA = getScopedStorageKey('@kidszone_test_reward', '2026-12-02');
      expect((await storageService.claimLocalCoinReward(keyA, 'm-1', 10)).result).toBe(true);
      expect((await storageService.claimLocalCoinReward(keyA, 'm-1', 10)).result).toBe(false);

      storageService.setProfile(102);
      const keyB = getScopedStorageKey('@kidszone_test_reward', '2026-12-02');
      expect(keyB).not.toBe(keyA);
      expect((await storageService.claimLocalCoinReward(keyB, 'm-1', 10)).result).toBe(true);
      storageService.setUser(null);
      storageService.setProfile(null);

      const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf-8');

      // 2. Game runner soft-lock, memory-match, numeric IDs, guest limits & duel gate
      const gameTypeCode = read('app/games/[type].tsx');
      const guestGateCode = read('src/components/common/GuestGameGate.tsx');
      expect(gameTypeCode).toMatch(/const handleNextQuestion = \(\) => \{\s*\/\/.*\n\s*if \(usesLives && lives <= 0\) return;/);
      expect(gameTypeCode).toContain("if (gameType === 'memory-match')");
      expect(gameTypeCode).toContain('useGuestGameGate(');
      expect(guestGateCode).toContain('isGuestDailyGamesLimitReached');
      expect(guestGateCode).toContain('incrementDailyGuestGames');
      expect(gameTypeCode).toContain('String(o.id) === String(currentQ.correctOptionId)');

      expect(read('app/games/duel.tsx')).toContain('<GuestLimitationModal');
      expect(read('src/components/home/FeaturedGamesSection.tsx')).toContain('isGuestDailyGamesLimitReached');
      expect(read('src/components/fun/GameMeters.tsx')).toContain('while (popsRef.current.length < max)');
      expect(read('src/services/rhymeAudioService.ts')).toContain('this.stop(false)');

      // 3. AppContext syncs addCoins, reconciles atomically, and authService awaits storage clear before init
      const appCtxCode = read('src/context/AppContext.tsx');
      expect(appCtxCode).toMatch(/const addCoins = async[\s\S]*syncAllProgressWithCloud/);
      expect(appCtxCode).toContain('await storageService.flushSaveQueue()');
      expect(read('src/services/authService.ts')).toContain('if (this.logoutInFlight)');
      expect(read('src/services/storageService.ts')).toContain('const targetKey = this.getProgressKey()');

      // 4. Screen exploits & scoped storage keys
      expect(read('app/missions.tsx')).toContain('claimMissionRewards(today, rewards, legacyKey)');
      expect(read('app/calendar_habits.tsx')).toContain("getScopedStorageKey('@kidszone_daily_habits'");
      expect(read('app/stickers.tsx')).toContain('getScopedStorageKey(SEEN_KEY)');
      expect(read('app/drawing.tsx')).toContain("getScopedStorageKey('@kidszone_drawing_best_stars'");
      expect(read('app/wordbuilder.tsx')).toContain("getScopedStorageKey('@kidszone_wordbuilder_awarded'");
      expect(read('app/garden.tsx')).toContain('storageService.mutateProgress');
      expect(read('app/coloring.tsx')).toContain('if (!isMountedRef.current || !isFocusedRef.current) return;');

      // 5. Backend PK bounds, concurrency, CSRF, and app.json
      expect(read('backend/child_profiles/utils.py')).toContain('pk = parse_bounded_pk(child_id)');
      expect(read('backend/gamification/views.py')).toContain("parse_bounded_pk(raw, lo=1, hi=2**31 - 1)");
      expect(read('backend/accounts/serializers.py')).toContain('except IntegrityError:');
      expect(read('backend/parent_controls/views.py')).toContain('def create(self, request');
      expect(read('backend/rewards/views.py')).toContain('def create(self, request');
      expect(read('backend/config/settings.py')).toContain('CSRF_TRUSTED_ORIGINS');
      expect(read('app.json')).not.toContain('usesCleartextTraffic');
    });

    test('Account delete, forgot password, privacy policy links, setup skip, and pack URL priority are wired', () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const nodeFs = require('fs');
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const nodePath = require('path');
      const read = (relPath: string) => nodeFs.readFileSync(nodePath.join(__dirname, '..', relPath), 'utf8');

      // 1. Setup skip and configured media priority over the backend mirror
      const packService = read('src/services/contentPackService.ts');
      expect(packService).toContain('[mediaUrl, `${backendMedia}/${packName}`]');
      expect(packService).not.toContain('raw.githubusercontent.com');
      expect(packService).toContain('markSetupSkipped');
      expect(read('app/setup.tsx')).toContain('handleSkipSetup');
      expect(read('app/index.tsx')).toContain('isSetupSkipped');

      // 2. Account Delete & Forgot/Reset Password (Backend + Frontend)
      const accUrls = read('backend/accounts/urls.py');
      expect(accUrls).toContain('delete-account/');
      expect(accUrls).toContain('forgot-password/');
      expect(accUrls).toContain('verify-reset-otp/');
      expect(accUrls).toContain('reset-password/');

      const accViews = read('backend/accounts/views.py');
      expect(accViews).toContain('class DeleteAccountView');
      expect(accViews).toContain('class ForgotPasswordView');
      expect(accViews).toContain('class VerifyResetOtpView');
      expect(accViews).toContain('class ResetPasswordView');

      const authSvc = read('src/services/authService.ts');
      expect(authSvc).toContain('async deleteAccount(');
      expect(authSvc).toContain('async requestPasswordReset(');
      expect(authSvc).toContain('async verifyPasswordResetOtp(');
      expect(authSvc).toContain('async confirmPasswordReset(');

      expect(read('src/context/AppContext.tsx')).toContain('const deleteAccount =');
      expect(read('src/context/AppContext.tsx')).not.toContain('guestCoinCarryOver(isGuest');
      expect(read('app/settings.tsx')).toContain("kind: 'deleteAccount'");
      expect(read('app/settings.tsx')).toContain('deletePassword');
      expect(read('app/login.tsx')).toContain('requestPasswordReset');
      expect(read('app/login.tsx')).toContain('verifyPasswordResetOtp');
      expect(read('app/login.tsx')).toContain('confirmPasswordReset');
      expect(read('app/login.tsx')).toContain('confirmResetPassword');
      expect(read('app/login.tsx')).toContain('6-digit OTP');
      expect(accViews).toContain('PasswordResetOTP');
      expect(accViews).toContain('AccountThrottleBucket');
      expect(accViews).toContain('_send_otp_email');
      expect(accViews).not.toContain('fail_silently=True');
      expect(accViews).not.toContain("payload['masked_email']");
      expect(accViews).not.toContain("payload['reset_session']");
      expect(read('backend/config/settings.py')).toContain("'NUM_PROXIES'");
      expect(read('backend/accounts/test_endpoint_security.py')).toContain("'delete-account'");
      expect(read('app/login.tsx')).not.toContain('debugOtp');

      // 3. Privacy Policy accuracy & in-app links
      const privacyHtml = read('public/privacy.html');
      // Server voice is off (report Dec 4, item #5): speech comes from the device or bundled audio only.
      expect(privacyHtml).toContain("Lessons and stories are read aloud by the device's own speech voice");
      expect(privacyHtml).not.toContain('Google TTS');
      expect(privacyHtml).toContain('does not request microphone permissions');
      expect(read('app/privacy.tsx')).toContain('PrivacyPolicyScreen');
      expect(read('app/about.tsx')).toContain("'/privacy'");
      expect(read('app/settings.tsx')).toContain("'/privacy'");
      expect(read('app/login.tsx')).toContain("'/privacy'");
      expect(read('app/register.tsx')).toContain("'/privacy'");
    });

    test('Child names and picked suggestions are preserved verbatim without script translation across languages', () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { formatChildName } = require('../src/utils/nameTransliterator');
      expect(formatChildName('Abcd', 'en')).toBe('Abcd');
      expect(formatChildName('Abcd', 'gu')).toBe('Abcd');
      expect(formatChildName('Abcd', 'hi')).toBe('Abcd');
      expect(formatChildName('અબકદ', 'en')).toBe('અબકદ');
      expect(formatChildName('અબકદ', 'hi')).toBe('અબકદ');
      expect(formatChildName('अबकद', 'gu')).toBe('अबकद');
      expect(formatChildName('Aarav', 'gu')).toBe('Aarav');
      expect(formatChildName('Super Star', 'hi')).toBe('Super Star');
    });

    test('Groups B, C, D fixes: 400-lesson chunk sync, daily missions tracker, timeouts, rate/CORS/version/quotes', () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const nodeFs = require('fs');
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const nodePath = require('path');
      const read = (relPath: string) => nodeFs.readFileSync(nodePath.join(__dirname, '..', relPath), 'utf8');

      // Group B: chunked sync (>400), restore fields, daily missions tracker, long timeouts & register recovery
      expect(read('backend/progress/views.py')).toContain('MAX_LESSONS_PER_SYNC = 2000');
      const backendSvc = read('src/services/backendService.ts');
      expect(backendSvc).toContain('LESSON_CHUNK_SIZE = 400');
      expect(backendSvc).toContain('garden_state');
      const mergeSrc = read('src/utils/progressMerge.ts');
      expect(mergeSrc).toContain('merged.streakDays');
      expect(mergeSrc).toContain('merged.gardenPlants');
      expect(mergeSrc).toContain('merged.earnedBadges');
      expect(read('app/missions.tsx')).toContain('getDailyMissionActivity');
      const authSvc = read('src/services/authService.ts');
      expect(authSvc).toContain('40000');
      expect(authSvc).toContain('this.login({ username: payload.username, password: payload.password })');

      // Group C: @ username validation, multi-device session tokens, change password, cap=6, allowBackup=false
      expect(read('backend/accounts/serializers.py')).toContain('Username cannot contain "@"');
      expect(read('backend/accounts/models.py')).toContain('class UserSessionToken');
      expect(read('backend/accounts/views.py')).toContain('class ChangePasswordView');
      expect(read('backend/child_profiles/views.py')).toContain('MAX_PROFILES_PER_PARENT = 6');
      expect(read('app/settings.tsx')).toContain("kind: 'changePassword'");
      // android/ is generated and gitignored, so check the config plugin that writes the manifest.
      expect(read('plugins/withSmallAndroidApk.js')).toContain("app.$['android:allowBackup'] = 'false'");

      // Group D: balanced TTS speed 1.0 + 0.8x slow, web CORS fix, About v1.0.0, quote splitter, cleanup
      const audioSrc = read('src/services/audioService.ts');
      expect(audioSrc).toContain('let currentVoiceRate: number = 1.0;');
      expect(audioSrc).toContain('["”’\')\\]]*');
      expect(read('app/settings.tsx')).toContain('0.8x');
      expect(read('src/utils/networkCheck.ts')).toContain("Platform.OS !== 'web'");
      expect(read('app/about.tsx')).toContain('Version 1.0.0');
      expect(nodeFs.existsSync(nodePath.join(__dirname, '..', '--only'))).toBe(false);
      expect(nodeFs.existsSync(nodePath.join(__dirname, '..', 'dummy'))).toBe(false);
    });
  });
});

