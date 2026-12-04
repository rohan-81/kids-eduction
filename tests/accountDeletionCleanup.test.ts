import * as fs from 'fs';
import * as path from 'path';

const mockStorage: Record<string, string> = {};

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockStorage[key] ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      mockStorage[key] = value;
    }),
    removeItem: jest.fn(async (key: string) => {
      delete mockStorage[key];
    }),
    getAllKeys: jest.fn(async () => Object.keys(mockStorage)),
  },
}));

import { storageService, CHILD_DATA_KEY_PREFIXES } from '../src/services/storageService';

const ROOT = path.join(__dirname, '..');

/** Every base key passed to getScopedStorageKey() in app/ and src/ (literal or via a *_KEY constant). */
function scopedBaseKeys(): string[] {
  const keys = new Set<string>();
  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (/\.tsx?$/.test(name)) {
        const src = fs.readFileSync(full, 'utf8');
        for (const m of src.matchAll(/getScopedStorageKey\(\s*'(@kidszone_[a-z_]+)'/g)) keys.add(m[1]);
        for (const m of src.matchAll(/getScopedStorageKey\(\s*([A-Z_]+)\b/g)) {
          const constant = src.match(new RegExp(`const ${m[1]} = '(@kidszone_[a-z_]+)'`));
          if (constant) keys.add(constant[1]);
        }
      }
    }
  };
  walk(path.join(ROOT, 'app'));
  walk(path.join(ROOT, 'src'));
  return [...keys];
}

describe('Account deletion removes every per-child key from the device', () => {
  beforeEach(() => {
    Object.keys(mockStorage).forEach((k) => delete mockStorage[k]);
  });

  test('every getScopedStorageKey() base key is in CHILD_DATA_KEY_PREFIXES', () => {
    const found = scopedBaseKeys();
    expect(found.length).toBeGreaterThanOrEqual(10);
    const missing = found.filter((k) => !CHILD_DATA_KEY_PREFIXES.some((p) => k.startsWith(p)));
    expect(missing).toEqual([]);
  });

  test('resetAllData removes magic stories and story/mission/lesson state but keeps shared caches', async () => {
    const scoped = [
      '@kidszone_magic_stories_u_9_p_3',
      '@kidszone_story_choices_u_9_p_3_2026-12-04',
      '@kidszone_story_finish_bonus_u_9_p_3',
      '@kidszone_lesson_bonus_u_9_p_3_2026-12-04',
      '@kidszone_mission_rewards_u_9_p_3_2026-12-04',
      '@kidszone_daily_mission_activity_u_9_p_3_2026-12-04',
      '@kidszone_daily_habits_rewarded_u_9_p_3_2026-12-04',
    ];
    for (const k of scoped) mockStorage[k] = '{"childName":"Riya"}';
    const shared = ['@kidszone_lessons_cache', '@kidszone_content_pack_version', '@kidszone_stories_cache'];
    for (const k of shared) mockStorage[k] = 'x';

    await storageService.resetAllData();

    expect(Object.keys(mockStorage).sort()).toEqual([...shared].sort());
  });
});
