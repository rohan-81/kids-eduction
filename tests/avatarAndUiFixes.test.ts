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
    clear: jest.fn(async () => {
      Object.keys(mockStorage).forEach((k) => delete mockStorage[k]);
    }),
  },
}));

import fs from 'fs';
import path from 'path';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mergeServerAvatar } from '../src/utils/progressMerge';
import { normalizeAvatarEmoji, emojiToAvatarSlug } from '../src/utils/avatarHelper';
import { apiService } from '../src/services/apiService';
import { authService } from '../src/services/authService';
import { backendService, PENDING_AVATAR_PREFIX } from '../src/services/backendService';
import type { CloudSyncPayload, CloudSyncResponse } from '../src/types/api';

const readNormalized = (rel: string) =>
  fs.readFileSync(path.join(__dirname, '..', rel), 'utf8').replace(/\r\n/g, '\n');

const serverResponse = (over: Partial<CloudSyncResponse> = {}): CloudSyncResponse => ({
  status: 'synchronized',
  server_time: '',
  child_profile_id: 1,
  adventure_level: 1,
  lessons: [],
  wallet: { total_coins: 50, total_stars: 0 },
  streak: { current_streak: 1, longest_streak: 1 },
  avatar: {},
  garden: [],
  ...over,
});

describe('Avatar persistence, sync, and UI bug fixes', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('normalizeAvatarEmoji & emojiToAvatarSlug preserve 3D boy, 3D girl, dog, and peacock distinctly', () => {
    expect(normalizeAvatarEmoji('avatar_3d_boy')).toBe('avatar_3d_boy');
    expect(normalizeAvatarEmoji('avatar_3d_girl')).toBe('👧');
    expect(normalizeAvatarEmoji('👧')).toBe('👧');
    expect(normalizeAvatarEmoji('peacock')).toBe('🦚');
    expect(normalizeAvatarEmoji('dog')).toBe('🐶');
    expect(emojiToAvatarSlug('👧')).toBe('avatar_3d_girl');
    expect(emojiToAvatarSlug('🦚')).toBe('peacock');
    expect(emojiToAvatarSlug('🐶')).toBe('dog');
  });

  test('mergeServerAvatar restores worn avatar, cleared hat/item, and unlocked shop items on fresh login', () => {
    const freshLocal = {
      currentAvatar: { character: '🦁', hat: '👑', accessory: '🎒' },
      unlockedAvatarItems: ['avatar-lion', 'avatar-bunny'],
    };

    const restored = mergeServerAvatar(
      freshLocal,
      serverResponse({
        avatar: {
          base_avatar: 'avatar_3d_boy',
          equipped_hat: '',
          equipped_backpack: '🕶️',
          unlocked_items: ['acc-glasses', 'char-dog'],
        },
      })
    );

    expect(restored).toEqual({
      currentAvatar: { character: 'avatar_3d_boy', hat: '', accessory: '🕶️' },
      unlockedAvatarItems: ['avatar-lion', 'avatar-bunny', 'acc-glasses', 'char-dog'],
    });
  });

  test('mergeServerAvatar ignores untouched server default fox when fallback profile avatar exists', () => {
    const local = {
      currentAvatar: { character: '🦁', hat: '👑', accessory: '🎒' },
      unlockedAvatarItems: [],
    };
    const merged = mergeServerAvatar(
      local,
      serverResponse({
        avatar: { base_avatar: 'fox', equipped_hat: '', equipped_backpack: '', unlocked_items: [] },
      }),
      'rabbit'
    );
    expect(merged?.currentAvatar).toEqual({ character: '🐰', hat: '👑', accessory: '🎒' });
  });

  test('syncAllProgressWithCloud with includeAvatar:false does not overwrite server avatar; saveChildAvatar persists & clears pending flag', async () => {
    jest.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
    jest.spyOn(backendService, 'flushOutbox').mockResolvedValue();
    jest.spyOn(backendService, 'updateProfileAvatar').mockResolvedValue();

    const payloads: CloudSyncPayload[] = [];
    jest.spyOn(apiService, 'syncCloudState').mockImplementation(async (p) => {
      payloads.push(p);
      return serverResponse({ child_profile_id: 7 });
    });

    await backendService.syncAllProgressWithCloud(
      { currentAvatar: { character: '🦁', hat: '👑', accessory: '🎒' } },
      false,
      7,
      { includeAvatar: false }
    );
    expect(payloads[0].avatar).toBeUndefined();

    await backendService.saveChildAvatar(
      7,
      { coins: 100 },
      { character: '👧', hat: '🎓', accessory: '' },
      ['hat-cap']
    );

    expect(backendService.updateProfileAvatar).toHaveBeenCalledWith(7, 'avatar_3d_girl');
    expect(payloads[1].avatar).toEqual({
      base_avatar: '👧',
      equipped_hat: '🎓',
      equipped_backpack: '',
      unlocked_items: ['hat-cap'],
    });
    expect(await AsyncStorage.getItem(`${PENDING_AVATAR_PREFIX}7`)).toBeNull();
  });

  test('stories coming soon pill, worksheets bottom clearance, certificate backHref, and parents singular Day Streak', () => {
    const storiesSrc = readNormalized('app/stories.tsx');
    expect(storiesSrc).toContain("flexWrap: 'wrap'");
    expect(storiesSrc).toContain('fontSize: 10.5');

    const worksheetsSrc = readNormalized('app/worksheets.tsx');
    expect(worksheetsSrc).toContain('<View style={{ height: 135 }} />');

    const certSrc = readNormalized('app/certificate.tsx');
    expect(certSrc).toContain("backHref={from === 'parents' ? '/parents' : '/rewards'}");

    const parentsSrc = readNormalized('app/parents.tsx');
    expect(parentsSrc).toContain("router.push('/certificate?from=parents')");
    expect(parentsSrc).toContain("'Day Streak'");
    expect(parentsSrc).toContain("'Days Streak'");

    const avatarSrc = readNormalized('app/avatar.tsx');
    expect(avatarSrc).toContain('backendService');
    expect(avatarSrc).toContain('saveChildAvatar');
    expect(avatarSrc).toContain("currentAvatar.character !== '👧'");
  });
});

