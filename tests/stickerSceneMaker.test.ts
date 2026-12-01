import fs from 'fs';
import path from 'path';
import { STICKER_CATALOG, STICKER_SCENES } from '../src/data/stickersData';
import {
  buildStickerStoryLine,
  clampScenePercent,
  clampStickerScale,
  DEFAULT_STICKER_SCALE,
  getSceneById,
  getSceneVisualTheme,
  getStandardSceneCopy,
  getStickerAnimalSoundKey,
  MAX_STICKER_SCALE,
  MIN_STICKER_SCALE,
} from '../src/utils/stickerSceneStory';
import type { AgeGroup, AppLanguage } from '../src/types';

describe('Interactive Sticker Scene Maker utilities', () => {
  test('clamps canvas percentages strictly within visible stage bounds', () => {
    expect(clampScenePercent(-20)).toBe(8);
    expect(clampScenePercent(120)).toBe(92);
    expect(clampScenePercent(45.67)).toBe(45.7);
    expect(clampScenePercent(Number.NaN)).toBe(50);
  });

  test('clamps sticker resize scale safely between min and max bounds', () => {
    expect(clampStickerScale(undefined)).toBe(DEFAULT_STICKER_SCALE);
    expect(clampStickerScale(0.1)).toBe(MIN_STICKER_SCALE);
    expect(clampStickerScale(3.5)).toBe(MAX_STICKER_SCALE);
    expect(clampStickerScale(1.35)).toBe(1.35);
  });

  test('maps animal stickers to real animal audio keys', () => {
    expect(getStickerAnimalSoundKey('stk-lion')).toBe('lion');
    expect(getStickerAnimalSoundKey('stk-bunny')).toBe('rabbit');
    expect(getStickerAnimalSoundKey('stk-elephant')).toBe('elephant');
    expect(getStickerAnimalSoundKey('stk-parrot')).toBe('parrot');
    expect(getStickerAnimalSoundKey('stk-rocket')).toBeNull();
    expect(getStickerAnimalSoundKey('stk-unicorn')).toBeNull();
  });

  test('provides distinct backdrop themes for all 4 STICKER_SCENES', () => {
    expect(STICKER_SCENES).toHaveLength(4);
    const seenSkies = new Set<string>();
    STICKER_SCENES.forEach((scene) => {
      expect(getSceneById(scene.id).id).toBe(scene.id);
      const theme = getSceneVisualTheme(scene.id);
      expect(theme.id).toBe(scene.id);
      seenSkies.add(theme.skyTop);
    });
    expect(seenSkies.size).toBe(4);
  });

  test('builds localized story lines across every standard (2-4, 4-6, 6-8) and language', () => {
    const lion = STICKER_CATALOG.find((s) => s.id === 'stk-lion')!;
    const rocket = STICKER_CATALOG.find((s) => s.id === 'stk-rocket')!;
    const park = getSceneById('park');
    const space = getSceneById('space');

    const ages: AgeGroup[] = ['2-4', '4-6', '6-8'];
    const langs: AppLanguage[] = ['en', 'gu', 'hi'];

    ages.forEach((age) => {
      langs.forEach((lang) => {
        const line1 = buildStickerStoryLine(lion, park, lang, age, 0, 2);
        const line2 = buildStickerStoryLine(rocket, space, lang, age, 1, 2);
        expect(line1.trim().length).toBeGreaterThan(6);
        expect(line2.trim().length).toBeGreaterThan(6);
      });
    });

    // Older kids (Class 3-5 / 6-8) receive story transition sequencing cues
    const first = buildStickerStoryLine(lion, park, 'en', '6-8', 0, 3);
    const middle = buildStickerStoryLine(rocket, space, 'en', '6-8', 1, 3);
    const last = buildStickerStoryLine(lion, park, 'en', '6-8', 2, 3);
    expect(first.startsWith('First,')).toBe(true);
    expect(middle.startsWith('Next,')).toBe(true);
    expect(last.startsWith('Finally,')).toBe(true);
  });

  test('provides standard-specific copy for every standard on Home and renders HomeStickerSceneBanner unconditionally', () => {
    const ages: AgeGroup[] = ['2-4', '4-6', '6-8'];
    const langs: AppLanguage[] = ['en', 'gu', 'hi'];

    ages.forEach((age) => {
      langs.forEach((lang) => {
        const copy = getStandardSceneCopy(age, lang);
        expect(copy.badge.length).toBeGreaterThan(2);
        expect(copy.title.length).toBeGreaterThan(4);
        expect(copy.subtitle.length).toBeGreaterThan(10);
        expect(copy.cta.length).toBeGreaterThan(4);
      });
    });

    const homeSrc = fs.readFileSync(path.resolve(__dirname, '../app/home.tsx'), 'utf8');
    expect(homeSrc).toContain('<HomeStickerSceneBanner language={language} ageGroup={ageGroup} />');

    const imgHelperSrc = fs.readFileSync(path.resolve(__dirname, '../src/utils/imageHelper.ts'), 'utf8');
    expect(imgHelperSrc).toContain("'stk-icecream': characterAsset('3d_icecream')");
    expect(imgHelperSrc).toContain("'stk-teddy': characterAsset('3d_teddy_toy')");
  });
});

