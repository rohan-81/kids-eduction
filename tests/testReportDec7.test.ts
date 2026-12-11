import * as fs from 'fs';
import * as path from 'path';
import {
  CONTENT_PACK_VERSION,
  downloadPercent,
  FALLBACK_PACK_BYTES,
  OLD_CONTENT_PACK_VERSIONS,
} from '../src/services/contentPackService';
import {
  markRemoteImageLoaded,
  needsLoadingStandIn,
  REMOTE_IMAGE_PLACEHOLDER_DELAY_MS,
} from '../src/components/common/Remote3DImage';

const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

/** Items from the 7 December retest (main at f6c9787). */
describe('Test report Dec 7 fixes', () => {
  test('A: the setup bar follows the real download and shows megabytes', () => {
    expect(downloadPercent(0, 30_000_000)).toBe(2);
    expect(downloadPercent(15_000_000, 30_000_000)).toBe(36);
    expect(downloadPercent(30_000_000, 30_000_000)).toBe(70);
    // A server without a length header still moves the bar, against the real pack size.
    // The pack is not in git; its size is the size of the files it is built from (it is stored, not deflated).
    const mediaRoot = path.join(__dirname, '..', 'backend/media');
    const sizeOf = (dir: string): number =>
      !fs.existsSync(dir)
        ? 0
        : fs.readdirSync(dir, { withFileTypes: true }).reduce((sum, e) => {
            const full = path.join(dir, e.name);
            if (e.name.startsWith('.')) return sum;
            return sum + (e.isDirectory() ? sizeOf(full) : fs.statSync(full).size);
          }, 0);
    const packBytes = ['characters', 'app_assets', 'audio/animals', 'rhymes/audio', 'stories']
      .map((d) => sizeOf(path.join(mediaRoot, d)))
      .reduce((a, b) => a + b, 0);
    expect(Math.abs(FALLBACK_PACK_BYTES - packBytes) / packBytes).toBeLessThan(0.05);
    expect(downloadPercent(packBytes / 2, 0)).toBeGreaterThan(30);

    const service = read('src/services/contentPackService.ts');
    // Progress also comes from measuring the file, in case the download sends no events.
    expect(service).toContain('FileSystemLegacy.getInfoAsync(tempZipUri)');
    expect(service).toContain('if (poll) clearInterval(poll);');

    const setup = read('app/setup.tsx');
    expect(setup).toContain('testID="setup-download-mb"');
    expect(setup).not.toContain('~15 MB');
    expect(setup).toContain('~30 MB');
  });

  test('pack v2: updated phones download the new art and remove the old local copy', () => {
    expect(CONTENT_PACK_VERSION).toBe('v2');
    expect(OLD_CONTENT_PACK_VERSIONS).toContain('v1');
    expect(OLD_CONTENT_PACK_VERSIONS).not.toContain(CONTENT_PACK_VERSION);
    // The server builds the same version the app asks for.
    expect(read('backend/config/content_pack.py')).toContain(`PACK_VERSION = '${CONTENT_PACK_VERSION}'`);
    expect(read('backend/scripts/build_content_pack.py')).toContain('from config.content_pack import SUPPORTED_PACK_VERSIONS, build_pack');
    expect(read('src/services/contentPackService.ts')).toContain('void removeOldPacks(packDir);');
  });

  test('privacy texts explain the in-browser voice model on the website', () => {
    for (const file of ['app/privacy.tsx', 'public/privacy.html', 'backend/accounts/legal_views.py']) {
      const text = read(file);
      expect(text).toContain('open-source voice model is downloaded from Hugging Face and runs inside the browser');
      expect(text).toContain('no text or child data goes to our server or to Hugging Face');
    }
    const app = read('app/privacy.tsx');
    expect(app).toContain('ઓપન-સોર્સ અવાજ મોડેલ Hugging Face પરથી ડાઉનલોડ થઈને બ્રાઉઝરની અંદર જ ચાલે છે');
    expect(app).toContain('ओपन-सोर्स आवाज़ मॉडल Hugging Face से डाउनलोड होकर ब्राउज़र के अंदर ही चलता है');
  });

  test('EAS: version codes come from EAS and each build loads its own environment', () => {
    const eas = JSON.parse(read('eas.json'));
    expect(eas.cli.appVersionSource).toBe('remote');
    expect(eas.build.preview.environment).toBe('preview');
    expect(eas.build.production.environment).toBe('production');
    expect(eas.build.production.autoIncrement).toBe(true);
    expect(eas.build.production.android.buildType).toBe('app-bundle');
    expect(eas.build.preview.android.buildType).toBe('apk');
  });

  test('B: a picture still downloading shows a stand-in instead of an empty circle', () => {
    const url = 'https://kids-eduction.onrender.com/media/app_assets/shop/hat.webp?v=v6';
    expect(needsLoadingStandIn({ uri: url }, url)).toBe(true);
    // Bundled art and files from the installed pack appear at once.
    expect(needsLoadingStandIn(42, '42')).toBe(false);
    expect(needsLoadingStandIn({ uri: 'file:///data/kidszone_pack_v1/x.webp' }, 'file:///data/kidszone_pack_v1/x.webp')).toBe(false);
    // Once shown, the cached picture needs no stand-in again.
    markRemoteImageLoaded(url);
    expect(needsLoadingStandIn({ uri: url }, url)).toBe(false);
    expect(REMOTE_IMAGE_PLACEHOLDER_DELAY_MS).toBeLessThanOrEqual(300);

    const src = read('src/components/common/Remote3DImage.tsx');
    expect(src).toContain('fallback ?? <ActivityIndicator');
    expect(src).toContain('testID="remote-image-loading"');
  });

  test('C: empty login names both fields and only empty boxes turn red', () => {
    const src = read('app/login.tsx');
    expect(src).toContain('if (!trimmedUser && !password) {');
    expect(src).toContain("'કૃપા કરીને યુઝરનેમ (અથવા ઈમેલ) અને પાસવર્ડ બંને દાખલ કરો.'");
    expect(src).toContain("'कृपया उपयोगकर्ता नाम (या ईमेल) और पासवर्ड दोनों दर्ज करें।'");
    expect(src).toContain("'Please enter your username (or email) and password.'");
    expect(src).toContain("setEmptyLoginField('user');");
    expect(src).toContain("setEmptyLoginField('password');");
    expect(src).toContain('isUserFieldError && styles.inputContainerError');
    expect(src).toContain('isPasswordFieldError && styles.inputContainerError');
  });

  test('D: game play area sits comfortably with balanced spacing on tall screens', () => {
    const src = read('app/games/[type].tsx');
    expect(src).toMatch(/fillSpacerTop: \{\s*flexGrow: 0\.25,\s*maxHeight: 12,/);
    expect(src).toMatch(/fillSpacerBottom: \{\s*flexGrow: 0\.35,/);
    expect(src).toContain('playAreaRoomy');
    expect(src).toContain('gameContentRoomy');
    expect(src).toMatch(/<View style=\{styles\.fillSpacerTop\} pointerEvents="none" \/>\s*\{\/\* Game-show HUD/);
    expect(src).toMatch(/<View style=\{styles\.fillSpacerBottom\} pointerEvents="none" \/>\s*<\/ScrollView>/);
  });

  test('story reader uses the same "listen" label as the shelf', () => {
    const src = read('app/stories.tsx');
    expect(src).not.toContain('મોટેથી સાંભળો');
    expect(src.match(/gu: 'વાર્તા સાંભળો'/g)?.length).toBeGreaterThanOrEqual(3);
  });
});

describe('Share buttons', () => {
  test('use the vector share icon instead of the 📤 emoji', () => {
    for (const file of ['app/parents.tsx', 'app/progress.tsx']) {
      const src = read(file);
      expect(src).not.toContain('📤');
      expect(src).toContain('<ShareIcon');
    }
    expect(read('src/components/fun/KidIcons.tsx')).toContain("{name === 'share' && (");
  });
});

describe('Content pack stays out of git', () => {
  test('zip files are ignored, never re-allowed, and not tracked', () => {
    const ignore = read('.gitignore');
    expect(ignore).toMatch(/^\*\.zip$/m);
    expect(ignore).not.toMatch(/^!.*\.zip$/m);
    const media = path.join(__dirname, '..', 'backend/media');
    expect(fs.readdirSync(media).filter((f) => /^content_pack_.*\.zip$/.test(f) && !['content_pack_v1.zip', 'content_pack_v2.zip'].includes(f))).toEqual([]);
  });

  test('the server builds the pack on first request instead of reading it from git', () => {
    const media = read('backend/config/media.py');
    expect(media).toContain('ensure_content_pack(path)');
    expect(media).toContain('_pack_versions_by_filename.get(path)');
    expect(read('backend/scripts/build_content_pack.py')).toContain('Render build command');
  });
});
