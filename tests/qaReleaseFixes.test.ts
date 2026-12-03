// Regressions from the live QA pass (sign-up coins, certificate name, guest game limit, progress bar).
import * as fs from 'fs';
import * as path from 'path';
import { guestCoinCarryOver, lifetimeEarnedCoins, mergeServerProgress } from '../src/utils/progressMerge';
import { isParentNameInChildFields, resolveChildName } from '../src/utils/childName';
import { CERTIFICATE_MILESTONES } from '../src/data/certificatesData';
import type { CloudSyncResponse } from '../src/types/api';

const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

describe('guest sign-up keeps every coin', () => {
  const server = (total: number, earned: number, spent = 0) =>
    ({
      status: 'synchronized',
      server_time: '',
      child_profile_id: 1,
      adventure_level: 1,
      lessons: [],
      wallet: { total_coins: total, total_stars: 0 },
      coins_earned_total: earned,
      coins_spent_total: spent,
      streak: { current_streak: 1, longest_streak: 1 },
      avatar: {},
      garden: [],
    }) as unknown as CloudSyncResponse;

  test('what the guest earned is still reported as earned after signing up', () => {
    const fields = guestCoinCarryOver({ coins: 1000, coinsSpentTotal: 4000, coinsBaseline: 50 });
    expect(fields).toEqual({ coins: 1000, coinsSpentTotal: 4000, coinsBaseline: 50 });
    expect(lifetimeEarnedCoins(fields)).toBe(4950);
  });

  test('the part above the server cap stays visible on the device', () => {
    const fields = guestCoinCarryOver({ coins: 5000, coinsBaseline: 50 });
    const local = { ...fields, stars: 0, adventureLevel: 1, completedLessons: [] };
    // Server credited 3000 of 5000 and left 2000 of the 4950 earned unacknowledged.
    const merged = mergeServerProgress(local, server(3000, 2950));
    expect(merged?.coins ?? local.coins).toBe(5000);
  });

  test('a top-up to the starter allowance is not counted as earnings; non-guests start fresh', () => {
    const topped = guestCoinCarryOver({ coins: 20, coinsSpentTotal: 30, coinsBaseline: 50 });
    expect(topped.coins).toBe(50);
    expect(lifetimeEarnedCoins(topped)).toBe(0);
    expect(guestCoinCarryOver(null)).toEqual({ coins: 50, coinsSpentTotal: 0, coinsBaseline: 50 });
  });

  test('guest progress is cleared after migrating to a new account and can be opted out', () => {
    const ctx = read('src/context/AppContext.tsx');
    expect(ctx).toContain("AsyncStorage.removeItem('@kidszone_progress')");
    expect(ctx).toContain('backendService.clearGuestProfiles()');
    expect(ctx).toContain('carryOverGuestProgress');
    expect(read('app/register.tsx')).toContain('carryOverGuestProgress: keepGuestProgress');
  });
});

describe('the child, not the parent, is named', () => {
  test('child name first, then the profile nickname, then the typed first/last name', () => {
    expect(resolveChildName({ childName: 'Asha', firstName: 'Meera' }, 'Asha')).toBe('Asha');
    expect(resolveChildName({ childName: 'Little Star', firstName: 'Meera' }, 'Asha')).toBe('Asha');
    expect(resolveChildName({ childName: '', firstName: 'Asha', lastName: 'Patel' }, null)).toBe('Asha Patel');
    expect(resolveChildName({ childName: 'Little Star' }, null)).toBe('Little Star');
    expect(resolveChildName({}, undefined)).toBe('');
  });

  test("accounts that already stored the parent's name in the child's fields are detected", () => {
    const meera = { first_name: 'Meera' };
    expect(isParentNameInChildFields({ childName: 'Asha', firstName: 'Meera' }, meera)).toBe(true);
    expect(isParentNameInChildFields({ childName: 'Meera', firstName: 'Meera' }, meera)).toBe(false); // same name
    expect(isParentNameInChildFields({ childName: 'Asha', firstName: 'Asha' }, meera)).toBe(false);
    expect(isParentNameInChildFields({ childName: '', firstName: 'Meera' }, meera)).toBe(false); // nothing better known
    expect(isParentNameInChildFields({ childName: 'Asha', firstName: '' }, { first_name: '' })).toBe(false);
  });

  test('registration and reset never copy the parent name, and screens use the shared resolver', () => {
    const ctx = read('src/context/AppContext.tsx');
    expect(ctx).not.toMatch(/firstName: (result\.user|currentUser\?)\.first_name/);
    expect(ctx).not.toMatch(/childName: [^\n]*(first_name|parent_name)/);
    for (const screen of ['app/certificate.tsx', 'app/challenge.tsx', 'app/avatar.tsx', 'app/home.tsx']) {
      expect(read(screen)).toContain('resolveChildName(');
    }
  });
});

describe('guest mode: 5 free games a day', () => {
  test.each(['app/games/[type].tsx', 'app/games/duel.tsx', 'app/wordbuilder.tsx', 'app/shopgame.tsx'])(
    '%s counts finished games and blocks new ones',
    (screen) => {
      const src = read(screen);
      expect(src).toContain('useGuestGameGate(');
      expect(src).toMatch(/guestGate\.countGame\(\)/);
      expect(src).toContain('{guestGate.modal}');
    }
  );

  test('the gate uses the shared daily counter and the "games" limit popup', () => {
    const src = read('src/components/common/GuestGameGate.tsx');
    expect(src).toContain('isGuestDailyGamesLimitReached');
    expect(src).toContain('incrementDailyGuestGames');
    expect(src).toContain('limitType="games"');
    expect(read('app/games/index.tsx')).toContain('isGuestDailyGamesLimitReached');
  });
});

describe('games certificate progress', () => {
  const games = CERTIFICATE_MILESTONES.find((m) => m.id === 'cert-games-champion')!;
  test('a brand-new child shows 0/5; levels and games move it', () => {
    expect(games.getProgress({ adventureLevel: 1, gameStats: {} })).toEqual({ current: 0, total: 5 });
    expect(games.getProgress({})).toEqual({ current: 0, total: 5 });
    expect(games.getProgress({ adventureLevel: 2 }).current).toBeGreaterThan(0);
    expect(games.getProgress({ adventureLevel: 2 }).current).toBeLessThan(5);
    expect(games.getProgress({ adventureLevel: 3 }).current).toBe(5);
    expect(games.getProgress({ gameStats: { quiz: { highScore: 1, timesPlayed: 4 } } }).current).toBe(4);
  });
});
