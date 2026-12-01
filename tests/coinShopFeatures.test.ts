import * as fs from 'fs';
import * as path from 'path';
import {
  BONUS_STICKER_SCENES,
  ALL_STICKER_SCENES,
  getSceneCoinPrice,
  getStickerCoinPrice,
  getSceneById,
} from '../src/utils/stickerSceneStory';
import {
  GARDEN_SUPPLY_OFFERS,
  GARDEN_DECORATION_ITEMS,
} from '../src/utils/gardenShop';
import { STICKER_CATALOG, STICKER_SCENES } from '../src/data/stickersData';
import { DEFAULT_PROGRESS } from '../src/services/storageService';
import type { AppLanguage } from '../src/types';

const ROOT = path.resolve(__dirname, '..');
const LANGUAGES: AppLanguage[] = ['en', 'gu', 'hi'];

describe('Coin Shop Features (#1 Stickers & Backdrops, #2 Magic Garden)', () => {
  test('Feature #1: preserves 4 base scenes and exposes 2 coin-unlockable bonus scenes', () => {
    expect(STICKER_SCENES).toHaveLength(4);
    expect(BONUS_STICKER_SCENES).toHaveLength(2);
    expect(ALL_STICKER_SCENES).toHaveLength(6);

    for (const base of STICKER_SCENES) {
      expect(getSceneCoinPrice(base.id)).toBe(0);
    }

    expect(getSceneCoinPrice('mountain')).toBe(35);
    expect(getSceneCoinPrice('dino')).toBe(45);
    expect(getSceneById('mountain').id).toBe('mountain');
    expect(getSceneById('dino').id).toBe('dino');

    for (const scene of BONUS_STICKER_SCENES) {
      for (const lang of LANGUAGES) {
        expect(scene.name[lang].trim().length).toBeGreaterThan(0);
      }
    }
  });

  test('Feature #1: every sticker in catalog resolves a positive coin unlock price', () => {
    for (const sticker of STICKER_CATALOG) {
      const price = getStickerCoinPrice(sticker.id, sticker.category);
      expect(Number.isInteger(price)).toBe(true);
      expect(price).toBeGreaterThanOrEqual(20);
    }
    expect(getStickerCoinPrice('stk-unicorn', 'magic')).toBe(50);
    expect(getStickerCoinPrice('stk-astronaut', 'space')).toBe(45);
  });

  test('Feature #2: garden supply boosts and decorations have valid costs and trilingual copy', () => {
    expect(GARDEN_SUPPLY_OFFERS.length).toBe(3);
    expect(GARDEN_DECORATION_ITEMS.length).toBe(4);

    for (const offer of GARDEN_SUPPLY_OFFERS) {
      expect(offer.cost).toBeGreaterThan(0);
      expect(offer.amount).toBeGreaterThan(0);
      for (const lang of LANGUAGES) {
        expect(offer.title[lang].trim().length).toBeGreaterThan(0);
        expect(offer.subtitle[lang].trim().length).toBeGreaterThan(0);
      }
    }

    for (const decor of GARDEN_DECORATION_ITEMS) {
      expect(decor.cost).toBeGreaterThan(0);
      for (const lang of LANGUAGES) {
        expect(decor.title[lang].trim().length).toBeGreaterThan(0);
        expect(decor.subtitle[lang].trim().length).toBeGreaterThan(0);
      }
    }
  });

  test('Storage defaults initialize coin shop progress arrays cleanly', () => {
    expect(DEFAULT_PROGRESS.unlockedSceneBackdrops).toEqual([]);
    expect(DEFAULT_PROGRESS.gardenDecorations).toEqual([]);
  });

  test('Screens wire coin spending safely for sticker shop, scene maker, and garden shop', () => {
    const stickersScreen = fs.readFileSync(path.join(ROOT, 'app', 'stickers.tsx'), 'utf8');
    const sceneMaker = fs.readFileSync(
      path.join(ROOT, 'src', 'components', 'stickers', 'StickerSceneMaker.tsx'),
      'utf8'
    );
    const gardenScreen = fs.readFileSync(path.join(ROOT, 'app', 'garden.tsx'), 'utf8');

    expect(stickersScreen).toContain('spendCoins');
    expect(stickersScreen).toContain('unlockedSceneBackdrops');
    expect(sceneMaker).toContain('ALL_STICKER_SCENES');
    expect(sceneMaker).toContain('onPurchaseSticker');
    expect(sceneMaker).toContain('onPurchaseScene');
    expect(gardenScreen).toContain('spendCoins');
    expect(gardenScreen).toContain('GARDEN_SUPPLY_OFFERS');
    expect(gardenScreen).toContain('GARDEN_DECORATION_ITEMS');
    expect(gardenScreen).toContain('gardenDecorations');
  });
});
