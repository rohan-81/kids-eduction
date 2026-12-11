import * as fs from 'fs';
import * as path from 'path';
import { TEST_QUESTIONS } from '../src/data/challengeData';

const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

/** Items from the Dec 4 test report (main at de6510b). */
describe('Test report Dec 4 fixes', () => {
  test('#1 Continue with Google is hidden when no Google client ID is configured', () => {
    const src = read('app/login.tsx');
    expect(src).toContain("const GOOGLE_WEB_CLIENT_ID = (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '').trim();");
    expect(src).toMatch(/\{GOOGLE_WEB_CLIENT_ID \? \(\s*<TouchableOpacity[\s\S]*?handleGoogleSignIn[\s\S]*?\) : null\}/);
    // The env variable name must never be shown to parents.
    const visible = src.replace(/process\.env\.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID/g, '');
    expect(visible).not.toContain('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID');
  });

  test('#2 the English helper line under a challenge question asks the same question', () => {
    const lotus = TEST_QUESTIONS.find((q) => q.promptGu.includes('કમળ'))!;
    expect(lotus.promptEnSubtitle).toMatch(/Kamal/);
    const elephant = TEST_QUESTIONS.find((q) => q.promptGu.includes('હાથી'))!;
    expect(elephant.promptEnSubtitle).toMatch(/Haathi/);
    // Letter questions whose English-mode word differs must carry a matching subtitle.
    for (const q of TEST_QUESTIONS) {
      const subtitle = q.promptEnSubtitle ?? q.promptEn;
      expect(subtitle).not.toMatch(/"Apple"|"Elephant"/);
    }
    expect(read('app/challenge.tsx')).toContain('{q.promptEnSubtitle ?? q.promptEn}');
  });

  test.each(['login', 'register', 'offline-warning'])('#4 guest setup completed on %s stays completed on Home', (screen) => {
    expect(read(`app/${screen}.tsx`)).toContain('await continueAsGuest(childName, selectedAge, avatar, true);');
    expect(read('app/home.tsx')).toMatch(/const showGuestNameModal\s*=[\s\S]*?!progress.hasCompletedFirstTimeName/);
    expect(read('src/context/AppContext.tsx')).toMatch(/setProgress\(updatedProg\);\s*setIsGuest\(true\);/);
  });

  test('#8 Daily Missions show no English line in Gujarati or Hindi mode', () => {
    const src = read('app/missions.tsx');
    expect(src).not.toContain('getMissionSubtitle');
    expect(src).not.toContain('missionSub');
    expect(src).toContain("'ફરીથી પ્રયત્ન કરો.'");
  });

  test('Home ignores outdated language tutorial measurements and hides the overlay behind other dialogs', () => {
    const home = read('app/home.tsx');
    expect(home).toContain('if (!cancelled && btnWidth > 0 && btnHeight > 0)');
    expect(home).toMatch(/return \(\) => \{\s*cancelled = true;\s*clearTimeout\(timer\);/);
    expect(home).toContain('visible={canShowLangTutorial && showLangTutorial}');
  });

  test('no UI string was saved as question marks (lost Gujarati/Hindi text)', () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        if (fs.statSync(full).isDirectory()) walk(full);
        else if (/\.tsx?$/.test(name)) {
          fs.readFileSync(full, 'utf8').split('\n').forEach((line, i) => {
            if (/'[?\d .]*\?{3,}[?\d .]*'/.test(line)) hits.push(`${path.relative(path.join(__dirname, '..'), full)}:${i + 1}`);
          });
        }
      }
    };
    walk(path.join(__dirname, '..', 'app'));
    walk(path.join(__dirname, '..', 'src'));
    expect(hits).toEqual([]);
  });

  test('#5 (option C) no server speech service, and every privacy text says so', () => {
    expect(read('src/services/audioService.ts')).toContain('export const SERVER_VOICE_ENABLED = false;');
    const requirements = read('backend/requirements.txt');
    expect(requirements).not.toContain('edge-tts');
    expect(requirements).not.toContain('google-auth');
    expect(read('backend/config/urls.py')).not.toContain('api/tts/');
    for (const file of ['app/privacy.tsx', 'public/privacy.html', 'backend/accounts/legal_views.py']) {
      const text = read(file);
      expect(text).not.toMatch(/Google TTS|TTS proxy/);
      expect(text).toMatch(/device|ડિવાઇસ|डिवाइस/);
    }
  });

  test('#9 privacy link buttons are translated', () => {
    const src = read('app/privacy.tsx');
    expect(src).not.toContain('Public Privacy URL');
    expect(src).not.toContain('Delete Account Web Link');
    expect(src).toContain('વેબસાઇટ પર પ્રાઇવસી પોલિસી');
    expect(src).toContain('वेबसाइट से अकाउंट हटाएं');
  });

  test('#10 large clay buttons have no pale highlight strip', () => {
    const src = read('src/components/clay/ClayButton.tsx');
    expect(src).not.toContain('styles.gloss');
    expect(src).not.toMatch(/^\s*gloss: \{/m);
  });

  test('#11 the story reader has one header and one back button', () => {
    const src = read('app/stories.tsx');
    expect(src.match(/<Header\b/g)).toHaveLength(1);
    expect(src).toContain('title={selectedStory ? getStoryTitle(selectedStory, activeLang)');
    expect(src).not.toContain('readerBackBtn');
    expect(src).toMatch(/const handleBack = \(\) => \{\s*if \(selectedStory\) \{\s*backToShelf\(\);/);
  });

  test('#12 garden seed and sprout art are a seed and a seedling, not vegetables', () => {
    const src = read('src/components/art3d/Art3D.tsx');
    const block = (name: string) => {
      const start = src.indexOf(`export const ${name} = art(`);
      return src.slice(start, src.indexOf('\n));', start));
    };
    const seed = block('SeedArt');
    const sprout = block('SproutArt');
    expect(seed).not.toContain('<Face');
    expect(sprout).not.toContain('<Face');
    expect(sprout).not.toContain('c="orange"'); // the old orange pot read as a carrot
    expect(seed).toContain('c="brown"'); // soil mound
    expect(sprout).toContain('c="green"');
  });

  test('#13 game play area grows and is centred on tall phone screens', () => {
    const src = read('app/games/[type].tsx');
    expect(src).toContain('const isRoomyViewport = !isCompactViewport && (height >= 720 || isTabletViewport);');
    expect(src).toMatch(/containerFill: \{\s*flexGrow: 1,\s*justifyContent: 'flex-start',/);
    expect(src).toContain('memoryCardW');
    expect(src).toContain('balloonBodyH');
    expect(src).toContain('isRoomyViewport && isQuizMode && styles.quizOptionCardRoomy');
  });

  test('phone layouts account for padding, wrap duel controls, and keep Home content visible', () => {
    const player = read('app/games/[type].tsx');
    expect(player).toContain('width - spacing.xl * 2');
    expect(player).toContain('const memoryGridWidth = memoryCardW * 4 + memoryGap * 3;');
    expect(player).toContain('{ width: memoryGridWidth, gap: memoryGap }');
    expect(read('app/games/duel.tsx')).toMatch(/topBar:\s*\{[^}]*flexWrap: 'wrap'/);
    const banner = read('src/components/home/HomeStickerSceneBanner.tsx');
    expect(banner).toMatch(/worldChipMobile:\s*\{\s*width: '48%'/);
    expect(banner).not.toMatch(/worldsGrid:\s*\{[^}]*columnGap:/);
    expect(read('src/components/BottomNav.tsx')).toContain('height: (isCompact ? 64 : kidSizes.tabBar)');
  });

  test('#15 every built-in story page has painted 3D art like its cover', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { STORIES_DATA } = require('../src/data/storiesData');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { STORY_IMAGE_MAP } = require('../src/utils/imageHelper');
    const src = read('src/utils/imageHelper.ts');
    for (const story of STORIES_DATA as { id: string; scenes: { page: number }[] }[]) {
      const pages = STORY_IMAGE_MAP[story.id]?.scenes;
      expect(pages).toBeDefined();
      for (const scene of story.scenes) {
        expect(pages[scene.page]).toBeTruthy();
        const file = `backend/media/app_assets/stories/${story.id.replace(/-/g, '_')}_p${scene.page}.webp`;
        expect(fs.existsSync(path.join(__dirname, '..', file))).toBe(true);
      }
    }
    expect(src).toContain('function storyPages(base: string)');
  });

  test('#14 the coloring screen uses the common Header', () => {
    const src = read('app/coloring.tsx');
    expect(src).toContain("import { Header } from '../src/components/Header';");
    expect(src).toMatch(/<Header\s+title=/);
    expect(src).not.toContain('styles.headerBar');
    expect(src).not.toContain('homeCircleBtn');
  });
});
