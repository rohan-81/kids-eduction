import type { EarnedCertificateRecord, GardenPlant, UserProgress } from '../types';
import type { CloudSyncResponse } from '../types/api';
import { normalizeAvatarEmoji } from './avatarHelper';
import { evaluateEarnedCertificates } from '../data/certificatesData';

export type ServerMergedFields = Pick<
  UserProgress,
  'coins' | 'stars' | 'adventureLevel' | 'completedLessons' | 'coinsSpentTotal' | 'coinsBaseline'
> &
  Partial<
    Pick<
      UserProgress,
      | 'earnedCertificates'
      | 'streakDays'
      | 'lastStreakDate'
      | 'earnedBadges'
      | 'rewardedBadges'
      | 'gameStats'
      | 'gardenPlants'
      | 'seeds'
      | 'water'
      | 'seedsSpentTotal'
      | 'waterSpentTotal'
      | 'seedsBaseline'
      | 'waterBaseline'
      | 'wrongAnswers'
      | 'wrongAnswerTombstones'
    >
  >;

const STARTER_COINS = 50;
const STARTER_SEEDS = 5;
const STARTER_WATER = 10;

/** Coins this device earned itself over its lifetime (see UserProgress.coinsBaseline). */
export function lifetimeEarnedCoins(
  p: Partial<Pick<UserProgress, 'coins' | 'coinsSpentTotal' | 'coinsBaseline'>>
): number {
  const baseline = typeof p.coinsBaseline === 'number' ? p.coinsBaseline : STARTER_COINS;
  return Math.max(0, (p.coins || 0) + (p.coinsSpentTotal || 0) - baseline);
}

/** Seeds this device earned itself over its lifetime. */
export function lifetimeEarnedSeeds(
  p: Partial<Pick<UserProgress, 'seeds' | 'seedsSpentTotal' | 'seedsBaseline'>>
): number {
  const baseline = typeof p.seedsBaseline === 'number' ? p.seedsBaseline : STARTER_SEEDS;
  return Math.max(0, (p.seeds ?? STARTER_SEEDS) + (p.seedsSpentTotal || 0) - baseline);
}

/** Water drops this device earned itself over its lifetime. */
export function lifetimeEarnedWater(
  p: Partial<Pick<UserProgress, 'water' | 'waterSpentTotal' | 'waterBaseline'>>
): number {
  const baseline = typeof p.waterBaseline === 'number' ? p.waterBaseline : STARTER_WATER;
  return Math.max(0, (p.water ?? STARTER_WATER) + (p.waterSpentTotal || 0) - baseline);
}

/**
 * Coin fields for a newly registered account. A guest keeps the balance AND the earned history
 * (baseline), so whatever the server's earning cap holds back at sign-up is still reported as
 * earned and credited by later syncs. Pass null when there is no guest progress.
 */
export function guestCoinCarryOver(
  guest: Partial<Pick<UserProgress, 'coins' | 'coinsSpentTotal' | 'coinsBaseline'>> | null
): { coins: number; coinsSpentTotal: number; coinsBaseline: number } {
  const had = guest?.coins ?? STARTER_COINS;
  const coins = Math.max(STARTER_COINS, had);
  return {
    coins,
    coinsSpentTotal: guest?.coinsSpentTotal ?? 0,
    // Topping a low balance up to the starter allowance is a gift, not earnings.
    coinsBaseline: (guest?.coinsBaseline ?? STARTER_COINS) + (coins - had),
  };
}

/**
 * Merges the authoritative state returned by POST /api/sync/ into local progress, using the
 * same monotonic rules as the server (max for counters, union for completed lessons).
 * Returns the fields to save, or null when nothing changed (or there is no server state).
 */
export function mergeServerProgress(
  local: Pick<UserProgress, 'coins' | 'stars' | 'adventureLevel' | 'completedLessons' | 'coinsSpentTotal'> &
    Partial<
      Pick<
        UserProgress,
        | 'earnedCertificates'
        | 'gameStats'
        | 'coinsBaseline'
        | 'streakDays'
        | 'lastStreakDate'
        | 'earnedBadges'
        | 'rewardedBadges'
        | 'gardenPlants'
        | 'seeds'
        | 'water'
        | 'seedsSpentTotal'
        | 'waterSpentTotal'
        | 'seedsBaseline'
        | 'waterBaseline'
        | 'wrongAnswers'
        | 'wrongAnswerTombstones'
      >
    >,
  server: CloudSyncResponse | null | undefined,
  options?: { adoptServerCoinsWhenFresh?: boolean }
): ServerMergedFields | null {
  if (!server?.wallet) return null;
  const localLessons = local.completedLessons || [];
  const serverLessons = (server.lessons || []).map((l) => l.lesson_slug).filter((s): s is string => !!s);
  const localSpent = local.coinsSpentTotal || 0;
  const serverSpent = Number(server.coins_spent_total) || 0;
  // The server echoes this device's own spend counter, so this keeps the device counter monotonic.
  const coinsSpentTotal = Math.max(localSpent, serverSpent);
  const serverCoins = Number(server.wallet.total_coins) || 0;
  const localCoins = local.coins || 0;
  // Counter mode (current servers): the server balance is the ledger over every device. Keep the
  // server's balance plus whatever this device earned or spent that the server has not applied yet
  // (made after the payload was built, or earnings above the server's allowance, credited later).
  const serverEarned = server.coins_earned_total;
  const counterMode = typeof serverEarned === 'number' && Number.isFinite(serverEarned);
  const isFreshUntouched =
    Boolean(options?.adoptServerCoinsWhenFresh) &&
    (local.coins ?? 50) === 50 &&
    localSpent === 0 &&
    localLessons.length === 0;

  const localCerts = Array.isArray(local.earnedCertificates) ? local.earnedCertificates : [];
  const serverCerts: EarnedCertificateRecord[] = Array.isArray(server.certificates)
    ? server.certificates
        .filter((c) => c && typeof c.id === 'string' && c.id)
        .map((c) => ({
          id: c.id,
          earnedAt: c.earned_at || new Date().toISOString(),
          serialNumber: c.serial_number || '',
        }))
    : [];

  const certById = new Map<string, EarnedCertificateRecord>();
  for (const c of serverCerts) {
    certById.set(c.id, c);
  }
  for (const c of localCerts) {
    if (!certById.has(c.id)) {
      certById.set(c.id, c);
    }
  }

  const mergedBase = {
    coins: counterMode
      ? Math.max(
          0,
          serverCoins +
            Math.max(0, lifetimeEarnedCoins(local) - (serverEarned as number)) -
            Math.max(0, localSpent - serverSpent)
        )
      : isFreshUntouched
        ? serverCoins
        : Math.max(localCoins, serverCoins),
    stars: Math.max(local.stars || 0, Number(server.wallet.total_stars) || 0),
    adventureLevel: Math.max(local.adventureLevel || 1, Number(server.adventure_level) || 1),
    completedLessons: Array.from(new Set([...localLessons, ...serverLessons])),
    coinsSpentTotal,
  };
  // Balance changes that come from the server are not this device's earnings: fold them into the
  // baseline so lifetimeEarnedCoins() is unchanged by a merge.
  const coinsBaseline =
    (typeof local.coinsBaseline === 'number' ? local.coinsBaseline : STARTER_COINS) +
    (mergedBase.coins - localCoins) +
    (coinsSpentTotal - localSpent);

  const mergedCerts =
    server.certificates !== undefined || localCerts.length > 0
      ? evaluateEarnedCertificates(
          { ...mergedBase, gameStats: local.gameStats },
          Array.from(certById.values()),
          server.child_profile_id || '01'
        )
      : undefined;

  const merged: ServerMergedFields = {
    ...mergedBase,
    coinsBaseline,
    ...(mergedCerts !== undefined ? { earnedCertificates: mergedCerts } : {}),
  };

  let extraChanged = false;

  // Restore streak from server when higher than device baseline (default 1 when unpopulated)
  if (server.streak && typeof server.streak.current_streak === 'number' && server.streak.current_streak > 0) {
    const localStreak = typeof local.streakDays === 'number' ? local.streakDays : 1;
    const serverStreak = server.streak.current_streak;
    if (serverStreak > localStreak) {
      merged.streakDays = serverStreak;
      extraChanged = true;
    }
    const nextStreakDate = maxDateKey(local.lastStreakDate, server.streak.last_active_date || undefined);
    if (nextStreakDate && nextStreakDate !== local.lastStreakDate) {
      merged.lastStreakDate = nextStreakDate;
      extraChanged = true;
    }
  }

  // Restore badges (monotonic union)
  if (Array.isArray(server.badges) && server.badges.length > 0) {
    const localBadges = Array.isArray(local.earnedBadges) ? local.earnedBadges : [];
    const nextBadges = Array.from(new Set([...localBadges, ...server.badges.filter((b): b is string => typeof b === 'string' && b.length > 0)]));
    if (nextBadges.length !== localBadges.length) {
      merged.earnedBadges = nextBadges;
      extraChanged = true;
    }
  }
  if (Array.isArray(server.rewarded_badges) && server.rewarded_badges.length > 0) {
    const localRewarded = Array.isArray(local.rewardedBadges) ? local.rewardedBadges : [];
    const nextRewarded = Array.from(
      new Set([...localRewarded, ...server.rewarded_badges.filter((b): b is string => typeof b === 'string' && b.length > 0)])
    );
    if (nextRewarded.length !== localRewarded.length) {
      merged.rewardedBadges = nextRewarded;
      extraChanged = true;
    }
  }

  // Restore gameStats (max per gameType)
  if (server.game_stats && typeof server.game_stats === 'object') {
    const localStats = local.gameStats || {};
    const nextStats: Record<string, { highScore: number; timesPlayed: number }> = { ...localStats };
    let statsDiff = false;
    for (const [gt, svSt] of Object.entries(server.game_stats)) {
      if (!svSt || typeof svSt !== 'object') continue;
      const cur = nextStats[gt] || { highScore: 0, timesPlayed: 0 };
      const bestHigh = Math.max(cur.highScore || 0, Number(svSt.highScore) || 0);
      const bestPlayed = Math.max(cur.timesPlayed || 0, Number(svSt.timesPlayed) || 0);
      if (bestHigh !== cur.highScore || bestPlayed !== cur.timesPlayed || !localStats[gt]) {
        nextStats[gt] = { highScore: bestHigh, timesPlayed: bestPlayed };
        statsDiff = true;
      }
    }
    if (statsDiff) {
      merged.gameStats = nextStats;
      extraChanged = true;
    }
  }

  // Restore garden plants, seeds & water
  if (server.garden_state && typeof server.garden_state === 'object') {
    const gs = server.garden_state;
    const localPlants = Array.isArray(local.gardenPlants) ? local.gardenPlants : [];
    const svPlants = Array.isArray(gs.plants) ? (gs.plants as GardenPlant[]) : [];
    if (svPlants.length > 0) {
      const byId = new Map<string, GardenPlant>();
      for (const p of localPlants) {
        if (p && p.id) byId.set(p.id, p);
      }
      let plantChanged = false;
      for (const sp of svPlants) {
        if (!sp || !sp.id) continue;
        const lp = byId.get(sp.id);
        if (!lp || (sp.stage || 0) > (lp.stage || 0)) {
          byId.set(sp.id, {
            id: sp.id,
            nameGu: sp.nameGu || lp?.nameGu || '',
            ...(sp.nameHi || lp?.nameHi ? { nameHi: sp.nameHi || lp?.nameHi } : {}),
            nameEn: sp.nameEn || lp?.nameEn || '',
            icon: sp.icon || lp?.icon || '🌱',
            stage: sp.stage || 0,
            maxStage: sp.maxStage || lp?.maxStage || 3,
          });
          plantChanged = true;
        }
      }
      if (plantChanged || (isFreshUntouched && byId.size > 0)) {
        merged.gardenPlants = Array.from(byId.values());
        extraChanged = true;
      }
    }
    const localSeeds = local.seeds ?? STARTER_SEEDS;
    const localWater = local.water ?? STARTER_WATER;
    const localSeedsSpent = local.seedsSpentTotal ?? 0;
    const localWaterSpent = local.waterSpentTotal ?? 0;
    const gardenCounterMode =
      typeof gs.seeds_earned_total === 'number' &&
      typeof gs.seeds_spent_total === 'number' &&
      typeof gs.water_earned_total === 'number' &&
      typeof gs.water_spent_total === 'number';

    if (gardenCounterMode) {
      const serverSeedsSpent = Math.max(localSeedsSpent, gs.seeds_spent_total as number);
      const serverWaterSpent = Math.max(localWaterSpent, gs.water_spent_total as number);
      const nextSeeds = Math.max(
        0,
        gs.seeds +
          Math.max(0, lifetimeEarnedSeeds(local) - (gs.seeds_earned_total as number)) -
          Math.max(0, localSeedsSpent - (gs.seeds_spent_total as number))
      );
      const nextWater = Math.max(
        0,
        gs.water +
          Math.max(0, lifetimeEarnedWater(local) - (gs.water_earned_total as number)) -
          Math.max(0, localWaterSpent - (gs.water_spent_total as number))
      );
      const nextSeedsBaseline =
        (typeof local.seedsBaseline === 'number' ? local.seedsBaseline : STARTER_SEEDS) +
        (nextSeeds - localSeeds) +
        (serverSeedsSpent - localSeedsSpent);
      const nextWaterBaseline =
        (typeof local.waterBaseline === 'number' ? local.waterBaseline : STARTER_WATER) +
        (nextWater - localWater) +
        (serverWaterSpent - localWaterSpent);
      if (nextSeeds !== localSeeds) {
        merged.seeds = nextSeeds;
        extraChanged = true;
      }
      if (nextWater !== localWater) {
        merged.water = nextWater;
        extraChanged = true;
      }
      if (serverSeedsSpent !== localSeedsSpent) {
        merged.seedsSpentTotal = serverSeedsSpent;
        extraChanged = true;
      }
      if (serverWaterSpent !== localWaterSpent) {
        merged.waterSpentTotal = serverWaterSpent;
        extraChanged = true;
      }
      if (nextSeedsBaseline !== local.seedsBaseline) {
        merged.seedsBaseline = nextSeedsBaseline;
        extraChanged = true;
      }
      if (nextWaterBaseline !== local.waterBaseline) {
        merged.waterBaseline = nextWaterBaseline;
        extraChanged = true;
      }
    } else if (isFreshUntouched) {
      if (typeof gs.seeds === 'number' && gs.seeds !== local.seeds) {
        merged.seeds = gs.seeds;
        extraChanged = true;
      }
      if (typeof gs.water === 'number' && gs.water !== local.water) {
        merged.water = gs.water;
        extraChanged = true;
      }
    } else {
      if (typeof gs.seeds === 'number' && gs.seeds > (local.seeds ?? 0)) {
        merged.seeds = gs.seeds;
        extraChanged = true;
      }
      if (typeof gs.water === 'number' && gs.water > (local.water ?? 0)) {
        merged.water = gs.water;
        extraChanged = true;
      }
    }
  }

  // Merge wrong answers & deletion tombstones across devices
  const localWrong = Array.isArray(local.wrongAnswers) ? local.wrongAnswers : [];
  const serverWrong = Array.isArray(server.wrong_answers) ? server.wrong_answers : [];
  const localTomb = local.wrongAnswerTombstones || {};
  const serverTomb = server.wrong_answer_tombstones || {};
  const mergedTomb: Record<string, number> = { ...localTomb };
  let tombChanged = false;
  for (const [k, v] of Object.entries(serverTomb)) {
    if (typeof v === 'number' && Number.isFinite(v) && v > (mergedTomb[k] ?? -1)) {
      mergedTomb[k] = v;
      tombChanged = true;
    }
  }

  const wrongById = new Map<string, UserProgress['wrongAnswers'][number]>();
  for (const w of [...localWrong, ...serverWrong]) {
    if (!w?.id) continue;
    const ts = typeof w.updatedAt === 'number' ? w.updatedAt : 0;
    const prev = wrongById.get(w.id);
    const prevTs = prev && typeof prev.updatedAt === 'number' ? prev.updatedAt : 0;
    if (!prev || ts > prevTs) {
      wrongById.set(w.id, w as UserProgress['wrongAnswers'][number]);
    }
  }
  const filteredWrong = Array.from(wrongById.values())
    .filter((w) => {
      const tTs = mergedTomb[w.id];
      if (typeof tTs !== 'number') return true;
      const wTs = typeof w.updatedAt === 'number' ? w.updatedAt : 0;
      return wTs > tTs;
    })
    .slice(0, 100);

  const wrongChanged =
    filteredWrong.length !== localWrong.length ||
    filteredWrong.some((w, idx) => localWrong[idx]?.id !== w.id || localWrong[idx]?.updatedAt !== w.updatedAt);
  if (wrongChanged) {
    merged.wrongAnswers = filteredWrong;
    extraChanged = true;
  }
  if (tombChanged) {
    merged.wrongAnswerTombstones = mergedTomb;
    extraChanged = true;
  }

  const certsChanged =
    mergedCerts !== undefined &&
    (mergedCerts.length !== localCerts.length ||
      mergedCerts.some((c, idx) => localCerts[idx]?.id !== c.id || localCerts[idx]?.serialNumber !== c.serialNumber));

  const changed =
    merged.coins !== local.coins ||
    merged.stars !== local.stars ||
    merged.adventureLevel !== local.adventureLevel ||
    merged.coinsSpentTotal !== localSpent ||
    merged.completedLessons.length !== localLessons.length ||
    certsChanged ||
    extraChanged;
  return changed ? merged : null;
}

/**
 * Adds coin-shop purchases made on other devices (stickers, scene backdrops, garden decorations).
 * Union only: an item is never taken away by a merge. Returns the patch, or null when nothing is new.
 */
export function mergeServerShopUnlocks(
  local: Partial<Pick<UserProgress, 'unlockedStickers' | 'unlockedSceneBackdrops' | 'gardenDecorations'>>,
  server: CloudSyncResponse | null | undefined
): Partial<UserProgress> | null {
  const su = server?.shop_unlocks;
  if (!su) return null;
  const patch: Partial<UserProgress> = {};
  const fields = [
    ['unlockedStickers', su.stickers],
    ['unlockedSceneBackdrops', su.scene_backdrops],
    ['gardenDecorations', su.garden_decorations],
  ] as const;
  for (const [field, incoming] of fields) {
    const mine = Array.isArray(local[field]) ? (local[field] as string[]) : [];
    const extra = (Array.isArray(incoming) ? incoming : []).filter(
      (id): id is string => typeof id === 'string' && id.length > 0 && !mine.includes(id)
    );
    if (extra.length) patch[field] = [...mine, ...Array.from(new Set(extra))];
  }
  return Object.keys(patch).length ? patch : null;
}

/**
 * Merges the child's persisted server avatar and unlocked Avatar Studio items
 * into local progress without letting a fresh device default overwrite them.
 */
export function mergeServerAvatar(
  local: Partial<UserProgress>,
  server: CloudSyncResponse | null | undefined,
  fallbackProfileAvatar?: string | null
): Partial<UserProgress> | null {
  const sv = server?.avatar;
  const serverBase = typeof sv?.base_avatar === 'string' ? sv.base_avatar.trim() : '';
  const serverHat = typeof sv?.equipped_hat === 'string' ? sv.equipped_hat : '';
  const serverAcc = typeof sv?.equipped_backpack === 'string' ? sv.equipped_backpack : '';
  const serverUnlocked = Array.isArray(sv?.unlocked_items)
    ? sv.unlocked_items.filter((x): x is string => typeof x === 'string' && x.length > 0)
    : [];

  const fallbackClean = typeof fallbackProfileAvatar === 'string' ? fallbackProfileAvatar.trim() : '';
  const hasFallbackAvatar = fallbackClean.length > 0 && fallbackClean !== 'fox';
  const serverIsExplicitFox = serverBase === '🦊' || (serverBase === 'fox' && Boolean(sv?.updated_at) && !hasFallbackAvatar);

  const hasAuthoritativeServerAvatar = Boolean(
    sv &&
      ((serverBase.length > 0 && serverBase !== 'fox') ||
        serverIsExplicitFox ||
        serverHat.length > 0 ||
        serverAcc.length > 0 ||
        serverUnlocked.length > 0)
  );

  if (!hasAuthoritativeServerAvatar && !hasFallbackAvatar) return null;

  const localChar = local.currentAvatar?.character || '🦁';
  const localHat = local.currentAvatar?.hat || '';
  const localAcc = local.currentAvatar?.accessory || '';

  const nextChar =
    serverBase.length > 0 && (serverBase !== 'fox' || serverIsExplicitFox || !hasFallbackAvatar)
      ? normalizeAvatarEmoji(serverBase)
      : hasFallbackAvatar
        ? normalizeAvatarEmoji(fallbackClean)
        : localChar;
  const nextHat = hasAuthoritativeServerAvatar ? serverHat : localHat;
  const nextAcc = hasAuthoritativeServerAvatar ? serverAcc : localAcc;

  const localUnlocked = Array.isArray(local.unlockedAvatarItems) ? local.unlockedAvatarItems : [];
  const mergedUnlocked =
    serverUnlocked.length > 0
      ? Array.from(new Set([...localUnlocked, ...serverUnlocked]))
      : localUnlocked;

  const avatarChanged = nextChar !== localChar || nextHat !== localHat || nextAcc !== localAcc;
  const unlockedChanged = mergedUnlocked.length !== localUnlocked.length;
  if (!avatarChanged && !unlockedChanged) return null;

  return {
    currentAvatar: {
      character: nextChar,
      hat: nextHat,
      accessory: nextAcc,
    },
    ...(unlockedChanged ? { unlockedAvatarItems: mergedUnlocked } : {}),
  };
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

function maxDateKey(localDate?: string, serverDate?: string): string | undefined {
  const a = typeof localDate === 'string' && DATE_KEY_RE.test(localDate) ? localDate : undefined;
  const b = typeof serverDate === 'string' && DATE_KEY_RE.test(serverDate) ? serverDate : undefined;
  if (!a) return b;
  if (!b) return a;
  return a >= b ? a : b;
}

/**
 * Merges daily once-per-day claim/completion dates (Mystery Box, Daily Challenge Quiz, Mission Chest)
 * monotonically so logging out and back in or switching devices never unlocks them twice on the same day.
 */
export function mergeServerDailyClaims(
  local: Partial<
    Pick<
      UserProgress,
      'lastMysteryClaimDate' | 'lastChallengeDate' | 'lastChallengeScore' | 'lastChallengeTotal' | 'lastMissionChestDate'
    >
  >,
  server: CloudSyncResponse | null | undefined
): Partial<UserProgress> | null {
  const dc = server?.daily_claims;
  if (!dc || typeof dc !== 'object') return null;

  const patch: Partial<UserProgress> = {};
  const nextMystery = maxDateKey(local.lastMysteryClaimDate, dc.mystery_date);
  if (nextMystery && nextMystery !== local.lastMysteryClaimDate) {
    patch.lastMysteryClaimDate = nextMystery;
  }

  const nextChallenge = maxDateKey(local.lastChallengeDate, dc.challenge_date);
  if (nextChallenge && nextChallenge !== local.lastChallengeDate) {
    patch.lastChallengeDate = nextChallenge;
    if (typeof dc.challenge_score === 'number' && Number.isFinite(dc.challenge_score)) {
      patch.lastChallengeScore = dc.challenge_score;
    }
    if (typeof dc.challenge_total === 'number' && Number.isFinite(dc.challenge_total)) {
      patch.lastChallengeTotal = dc.challenge_total;
    }
  } else if (
    nextChallenge &&
    nextChallenge === dc.challenge_date &&
    local.lastChallengeScore === undefined &&
    typeof dc.challenge_score === 'number'
  ) {
    patch.lastChallengeScore = dc.challenge_score;
    if (typeof dc.challenge_total === 'number') {
      patch.lastChallengeTotal = dc.challenge_total;
    }
  }

  const nextMission = maxDateKey(local.lastMissionChestDate, dc.mission_chest_date);
  if (nextMission && nextMission !== local.lastMissionChestDate) {
    patch.lastMissionChestDate = nextMission;
  }

  return Object.keys(patch).length ? patch : null;
}
