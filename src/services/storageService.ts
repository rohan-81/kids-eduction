import { evaluateEarnedCertificates } from '../data/certificatesData';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { evaluateBadgeUnlocksAndBonuses } from '../data/badgesData';
import { AppLanguage, GameType, UserPreferences, UserProgress } from '../types';

const STORAGE_KEYS = {
  PREFERENCES: '@kidszone_preferences',
  PROGRESS: '@kidszone_progress',
  PRIMARY_PROFILE: '@kidszone_primary_profile_id',
} as const;

let currentUserId: string | number | null = null;
let currentProfileId: string | number | null = null;
let primaryProfileId: string | number | null = 1;

export const getProgressKeyForUser = (
  userId: string | number | null,
  profileId?: string | number | null
): string => {
  const baseKey =
    userId !== null && userId !== undefined && String(userId).trim().length > 0
      ? `@kidszone_progress_user_${userId}`
      : STORAGE_KEYS.PROGRESS;

  const targetProfileId = profileId !== undefined ? profileId : currentProfileId;
  if (
    targetProfileId !== null &&
    targetProfileId !== undefined &&
    String(targetProfileId) !== '1' &&
    String(targetProfileId) !== String(primaryProfileId) &&
    String(targetProfileId).trim().length > 0
  ) {
    return `${baseKey}_profile_${targetProfileId}`;
  }
  return baseKey;
};

export const getRemainingTimeToMidnight = (): string => {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
  const hh = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const ss = String(diffSec % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
};

export const getTodayDateKey = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getYesterdayDateKey = (): string => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const calculateUpdatedStreak = (
  streakDays: number | undefined,
  lastStreakDate: string | undefined
): { streakDays: number; lastStreakDate: string; changed: boolean } => {
  const today = getTodayDateKey();
  const yesterday = getYesterdayDateKey();

  if (lastStreakDate === today) {
    return { streakDays: streakDays || 1, lastStreakDate: today, changed: false };
  }

  if (lastStreakDate === yesterday) {
    const updated = (streakDays || 0) + 1;
    return { streakDays: updated, lastStreakDate: today, changed: true };
  }

  // First launch or missed streak -> 1 day
  return { streakDays: 1, lastStreakDate: today, changed: true };
};

let saveQueue: Promise<unknown> = Promise.resolve();
let prefSaveQueue: Promise<unknown> = Promise.resolve();

export const DEFAULT_PREFERENCES: UserPreferences = {
  language: 'en',
  ageGroup: '2-4',
  soundEnabled: true,
  hasCompletedOnboarding: false,
  hasSeenLanguageTutorial: false,
  isGuest: false,
};

/**
 * Per-user / per-child keys removed by resetAllData() (account deletion). Every key built with
 * getScopedStorageKey() must be covered here; tests/accountDeletionCleanup.test.ts checks that.
 * Magic stories include the child's name, so leaving them behind would keep personal data on the device.
 */
export const CHILD_DATA_KEY_PREFIXES: readonly string[] = [
  '@kidszone_progress',
  '@kidszone_daily_lock_',
  '@kidszone_pending_avatar_',
  '@kidszone_pending_reset_',
  '@kidszone_wordbuilder_awarded',
  '@kidszone_daily_habits',
  '@kidszone_seen_unlocked_stickers',
  '@kidszone_drawing_best_stars',
  '@kidszone_magic_stories',
  '@kidszone_story_choices',
  '@kidszone_story_finish_bonus',
  '@kidszone_lesson_bonus',
  '@kidszone_mission_rewards',
  '@kidszone_daily_mission_activity',
  '@kidszone_daily_games_v1:',
  '@kidszone_ghadiya_listened',
  '@kidszone_sanskrit_progress',
  '@kidszone_sanskrit_rewards',
  '@kidszone_mandir_progress',
  '@kidszone_mandir_rewards',
];

export const DEFAULT_PROGRESS: UserProgress = {
  childName: '',
  firstName: '',
  lastName: '',
  dob: '',
  hasCompletedFirstTimeName: false,
  favoriteColor: '#6366F1',
  streakDays: 1,
  lastStreakDate: '',
  completedLessons: [],
  stars: 0,
  coins: 50,
  coinsBaseline: 50,
  seeds: 5,
  water: 10,
  seedsSpentTotal: 0,
  waterSpentTotal: 0,
  seedsBaseline: 5,
  waterBaseline: 10,
  adventureLevel: 1,
  earnedBadges: ['badge-welcome'],
  rewardedBadges: ['badge-welcome'],
  earnedCertificates: [],
  gameStats: {},
  lastActive: new Date().toISOString(),
  lastSpinDate: '',
  gardenPlants: [
    { id: 'plant-1', nameGu: 'ગુલાબ', nameHi: 'गुलाब', nameEn: 'Rose', icon: '🌹', stage: 1, maxStage: 3 },
    { id: 'plant-2', nameGu: 'સૂર્યમુખી', nameHi: 'सूरजमुखी', nameEn: 'Sunflower', icon: '🌻', stage: 0, maxStage: 3 },
  ],
  currentAvatar: {
    character: '🦁',
    hat: '👑',
    accessory: '🎒',
  },
  unlockedAvatarItems: ['item-hat-crown', 'item-acc-backpack', 'avatar-lion', 'avatar-bunny'],
  unlockedStickers: [],
  unlockedSceneBackdrops: [],
  gardenDecorations: [],
  placedStickers: [],
  wrongAnswers: [],
  wrongAnswerTombstones: {},
};

export const storageService = {
  setUser(userId: string | number | null) {
    currentUserId = userId;
  },

  getUser(): string | number | null {
    return currentUserId;
  },

  setProfile(profileId: string | number | null) {
    currentProfileId = profileId;
  },

  getProfile(): string | number | null {
    return currentProfileId;
  },

  setPrimaryProfileId(id: string | number | null) {
    primaryProfileId = id;
    if (id !== null && id !== undefined) {
      AsyncStorage.setItem(STORAGE_KEYS.PRIMARY_PROFILE, String(id)).catch(() => {});
    } else {
      AsyncStorage.removeItem(STORAGE_KEYS.PRIMARY_PROFILE).catch(() => {});
    }
  },

  getPrimaryProfileId(): string | number | null {
    return primaryProfileId;
  },

  async loadPrimaryProfileId(): Promise<string | number | null> {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.PRIMARY_PROFILE);
      if (stored !== null && stored !== undefined && stored.trim().length > 0) {
        primaryProfileId = stored;
        return stored;
      }
    } catch {}
    return primaryProfileId;
  },

  async removeProfileProgress(profileId: string | number): Promise<void> {
    try {
      const key = getProgressKeyForUser(currentUserId, profileId);
      await AsyncStorage.removeItem(key);
    } catch (e) {
      console.warn('Failed to remove profile progress:', e);
    }
  },

  /**
   * Moves a profile's saved progress to a new id (used when an offline-created profile receives
   * its server id). Never overwrites progress already stored under the new id.
   */
  async renameProfileProgress(oldId: string | number, newId: string | number): Promise<void> {
    try {
      const oldKey = getProgressKeyForUser(currentUserId, oldId);
      const newKey = getProgressKeyForUser(currentUserId, newId);
      if (oldKey !== newKey) {
        const [oldVal, newVal] = await Promise.all([AsyncStorage.getItem(oldKey), AsyncStorage.getItem(newKey)]);
        if (oldVal && !newVal) await AsyncStorage.setItem(newKey, oldVal);
        if (oldVal) await AsyncStorage.removeItem(oldKey);
      }
      if (currentProfileId !== null && String(currentProfileId) === String(oldId)) {
        currentProfileId = newId;
      }
    } catch (e) {
      console.warn('Failed to move profile progress:', e);
    }
  },

  /**
   * Keeps primaryProfileId stable across profile list reorderings, and safely rotates away
   * from a remotely-deleted primary profile so its progress never leaks into another child.
   */
  async reconcilePrimaryProfile(profiles: Array<{ id: number | string }>): Promise<string | number> {
    const saved = await this.loadPrimaryProfileId();
    if (!profiles || profiles.length === 0) {
      return saved ?? 1;
    }
    if (saved !== null && saved !== undefined && profiles.some((p) => String(p.id) === String(saved))) {
      this.setPrimaryProfileId(saved);
      return saved;
    }
    // Never wipe a signed-in user's real primary profile progress when getProfiles() falls back offline to DEFAULT_PROFILES ([{ id: 1 }]).
    const isOfflineDefaultFallback =
      currentUserId !== null &&
      currentUserId !== undefined &&
      profiles.length === 1 &&
      String(profiles[0].id) === '1' &&
      saved !== null &&
      saved !== undefined &&
      String(saved) !== '1';
    if (isOfflineDefaultFallback) {
      this.setPrimaryProfileId(saved);
      return saved;
    }

    const nextPrimary = profiles[0].id;
    if (saved !== null && saved !== undefined && String(saved) !== String(nextPrimary)) {
      try {
        const baseKey = getProgressKeyForUser(currentUserId, saved);
        const nextOldKey = getProgressKeyForUser(currentUserId, nextPrimary);
        if (nextOldKey !== baseKey) {
          const nextVal = await AsyncStorage.getItem(nextOldKey);
          await AsyncStorage.removeItem(baseKey);
          if (nextVal) {
            await AsyncStorage.setItem(baseKey, nextVal);
            await AsyncStorage.removeItem(nextOldKey);
          }
        }
      } catch {}
    }
    this.setPrimaryProfileId(nextPrimary);
    return nextPrimary;
  },

  getProgressKey(): string {
    return getProgressKeyForUser(currentUserId, currentProfileId);
  },

  async flushSaveQueue(): Promise<void> {
    await saveQueue.catch(() => {});
  },

  async overwriteProgress(progress: UserProgress): Promise<UserProgress> {
    const targetKey = this.getProgressKey();
    const task = saveQueue.then(async () => {
      try {
        await AsyncStorage.setItem(targetKey, JSON.stringify(progress));
      } catch (e) {
        console.warn('Failed to overwrite progress:', e);
      }
      return progress;
    });
    saveQueue = task.catch(() => {});
    return task;
  },

  async resetUserProgress(
    preservedChildName?: string,
    preservedDetails?: Partial<Pick<UserProgress, 'firstName' | 'lastName' | 'dob' | 'hasCompletedFirstTimeName'>>
  ): Promise<UserProgress> {
    const targetKey = this.getProgressKey();
    const task = saveQueue.then(async () => {
      try {
        const fresh: UserProgress = {
          ...DEFAULT_PROGRESS,
          childName: preservedChildName || '',
          firstName: preservedDetails?.firstName ?? '',
          lastName: preservedDetails?.lastName ?? '',
          dob: preservedDetails?.dob ?? '',
          hasCompletedFirstTimeName: preservedDetails?.hasCompletedFirstTimeName ?? false,
          streakDays: 1,
          lastStreakDate: getTodayDateKey(),
          completedLessons: [],
          stars: 0,
          coins: 50,
          coinsSpentTotal: 0,
          seeds: 5,
          water: 10,
          adventureLevel: 1,
          earnedBadges: ['badge-welcome'],
  rewardedBadges: ['badge-welcome'],
          earnedCertificates: [],
          gameStats: {},
          wrongAnswers: [],
          lastActive: new Date().toISOString(),
        };
        await AsyncStorage.setItem(targetKey, JSON.stringify(fresh));
        return fresh;
      } catch (e) {
        console.warn('Failed to reset user progress:', e);
        return { ...DEFAULT_PROGRESS };
      }
    });
    saveQueue = task.catch(() => {});
    return task;
  },

  async getPreferences(): Promise<UserPreferences> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.PREFERENCES);
      if (data) {
        return { ...DEFAULT_PREFERENCES, ...JSON.parse(data) };
      }
    } catch (e) {
      console.warn('Failed to read preferences from storage:', e);
    }
    return DEFAULT_PREFERENCES;
  },

  async savePreferences(preferences: Partial<UserPreferences>): Promise<UserPreferences> {
    const task = prefSaveQueue.then(async () => {
      try {
        const current = await this.getPreferences();
        const updated = { ...current, ...preferences };
        await AsyncStorage.setItem(STORAGE_KEYS.PREFERENCES, JSON.stringify(updated));
        return updated;
      } catch (e) {
        console.warn('Failed to save preferences to storage:', e);
        return { ...DEFAULT_PREFERENCES, ...preferences };
      }
    });
    prefSaveQueue = task.catch(() => {});
    return task;
  },

  async _readProgressSnapshot(
    keyOverride?: string,
    profileOverride?: string | number | null
  ): Promise<{ key: string; base: UserProgress; streakChanged: boolean }> {
    const key = keyOverride ?? this.getProgressKey();
    const profId = profileOverride !== undefined ? profileOverride : currentProfileId;
    let data = await AsyncStorage.getItem(key);
    if (!data && profId && String(profId) === String(primaryProfileId)) {
      const altKey = `${key}_profile_${profId}`;
      const altData = await AsyncStorage.getItem(altKey);
      if (altData) {
        data = altData;
      }
    }
    let base: UserProgress = { ...DEFAULT_PROGRESS };
    if (data) {
      const parsed = JSON.parse(data);
      base = {
        ...DEFAULT_PROGRESS,
        ...parsed,
        coins: parsed.coins ?? DEFAULT_PROGRESS.coins,
        seeds: parsed.seeds ?? DEFAULT_PROGRESS.seeds,
        water: parsed.water ?? DEFAULT_PROGRESS.water,
        adventureLevel: parsed.adventureLevel ?? DEFAULT_PROGRESS.adventureLevel,
        gardenPlants: parsed.gardenPlants ?? DEFAULT_PROGRESS.gardenPlants,
        currentAvatar: parsed.currentAvatar ?? DEFAULT_PROGRESS.currentAvatar,
        unlockedAvatarItems: parsed.unlockedAvatarItems ?? DEFAULT_PROGRESS.unlockedAvatarItems,
        unlockedStickers: parsed.unlockedStickers ?? DEFAULT_PROGRESS.unlockedStickers,
        unlockedSceneBackdrops: parsed.unlockedSceneBackdrops ?? DEFAULT_PROGRESS.unlockedSceneBackdrops,
        gardenDecorations: parsed.gardenDecorations ?? DEFAULT_PROGRESS.gardenDecorations,
        placedStickers: parsed.placedStickers ?? DEFAULT_PROGRESS.placedStickers,
        earnedCertificates: parsed.earnedCertificates ?? DEFAULT_PROGRESS.earnedCertificates ?? [],
        wrongAnswers: parsed.wrongAnswers ?? DEFAULT_PROGRESS.wrongAnswers,
      };
    }

    const evaluatedCerts = evaluateEarnedCertificates(base, base.earnedCertificates || [], profId ?? '01');
    if (evaluatedCerts.length !== (base.earnedCertificates || []).length) {
      base.earnedCertificates = evaluatedCerts;
    }

    const streakResult = calculateUpdatedStreak(base.streakDays, base.lastStreakDate);
    if (streakResult.changed) {
      base.streakDays = streakResult.streakDays;
      base.lastStreakDate = streakResult.lastStreakDate;
    }
    return { key, base, streakChanged: streakResult.changed };
  },

  async getProgress(): Promise<UserProgress> {
    try {
      const { key, base, streakChanged } = await this._readProgressSnapshot();
      if (streakChanged) {
        // Persist rolled streak through the serialized save queue so it never clobbers concurrent mutations.
        const persistTask = saveQueue.then(async () => {
          if (this.getProgressKey() !== key) return;
          const latest = await AsyncStorage.getItem(key);
          const merged = latest ? { ...JSON.parse(latest), streakDays: base.streakDays, lastStreakDate: base.lastStreakDate } : base;
          await AsyncStorage.setItem(key, JSON.stringify(merged));
        });
        saveQueue = persistTask.catch(() => {});
      }
      return base;
    } catch (e) {
      console.warn('Failed to read progress from storage:', e);
    }
    return DEFAULT_PROGRESS;
  },

  async saveProgress(progress: Partial<UserProgress>): Promise<UserProgress> {
    return (await this.mutateProgress(() => ({ patch: progress, result: null }))).progress;
  },

  /**
   * Atomic read-modify-write of the active profile's progress. `fn` runs inside the save queue
   * with the latest stored progress, so concurrent updates (rapid taps, coins from a game and a
   * mission at once) cannot read the same value and overwrite each other. Return `patch: null`
   * to write nothing.
   */
  async mutateProgress<R>(
    fn: (current: UserProgress) => { patch: Partial<UserProgress> | null; result: R } | Promise<{ patch: Partial<UserProgress> | null; result: R }>,
    requirePersistence = false
  ): Promise<{ progress: UserProgress; result: R }> {
    // Capture caller's scope key & profile synchronously so profile switches or logout cannot redirect an in-flight write.
    const targetKey = this.getProgressKey();
    const targetProfile = currentProfileId;
    const task = saveQueue.then(async () => {
      let current: UserProgress = DEFAULT_PROGRESS;
      try {
        current = (await this._readProgressSnapshot(targetKey, targetProfile)).base;
      } catch (e) {
        if (requirePersistence) throw e;
        console.warn('Failed to read progress inside mutation:', e);
      }
      const { patch, result } = await fn(current);
      if (!patch) return { progress: current, result };
      const mergedUpdated = { ...current, ...patch, lastActive: new Date().toISOString() };
      const earnedCertificates = evaluateEarnedCertificates(
        mergedUpdated,
        mergedUpdated.earnedCertificates || [],
        targetProfile ?? '01'
      );
      const updated = { ...mergedUpdated, earnedCertificates };
      try {
        await AsyncStorage.setItem(targetKey, JSON.stringify(updated));
      } catch (e) {
        if (requirePersistence) throw e;
        console.warn('Failed to save progress to storage:', e);
      }
      return { progress: updated, result };
    });
    saveQueue = task.catch(() => {});
    return task;
  },

  async claimMissionRewards(
    date: string,
    rewards: { id: string; coins: number }[],
    legacyKey: string,
    authorize?: (ids: string[]) => Promise<string[]>,
  ) {
    const scope = this.getProgressKey();
    const allowed = authorize ? new Set(await authorize(rewards.map(reward => reward.id))) : null;
    if (this.getProgressKey() !== scope) return { progress: DEFAULT_PROGRESS, result: false };
    return this.mutateProgress(async (current) => {
      const claims = current.missionRewards;
      const raw = claims?.date === date ? null : await AsyncStorage.getItem(legacyKey);
      let legacy: unknown;
      try {
        legacy = raw ? JSON.parse(raw) : [];
      } catch {
        legacy = [];
      }
      const claimed = new Set<string>(claims?.date === date ? claims.ids : Array.isArray(legacy) ? legacy : []);
      let coins = 0;
      for (const reward of rewards) {
        if (claimed.has(reward.id) || (allowed && !allowed.has(reward.id))) continue;
        claimed.add(reward.id);
        coins += reward.coins;
      }
      if (!coins) return { patch: null, result: false };
      return {
        patch: { coins: current.coins + coins, missionRewards: { date, ids: [...claimed] } },
        result: true,
      };
    }, true);
  },

  async claimMissionChest(date: string, reward: { coins: number; stars: number; water: number }) {
    return this.mutateProgress((current) => {
      if (current.lastMissionChestDate === date) return { patch: null, result: false };
      return {
        patch: {
          coins: current.coins + reward.coins,
          stars: current.stars + reward.stars,
          water: (current.water || 0) + reward.water,
          lastMissionChestDate: date,
        },
        result: true,
      };
    }, true);
  },

  async claimMysteryReward(date: string, stars: number, coins: number, stickerId?: string) {
    return this.mutateProgress((current) => {
      if (current.lastMysteryClaimDate === date) return { patch: null, result: false };
      const stickers = current.unlockedStickers || [];
      return {
        patch: {
          stars: (current.stars || 0) + stars,
          coins: (current.coins || 0) + coins,
          unlockedStickers: stickerId && !stickers.includes(stickerId) ? [...stickers, stickerId] : stickers,
          lastMysteryClaimDate: date,
          mysteryRewardsClaimedCount: (current.mysteryRewardsClaimedCount || 0) + 1,
        },
        result: true,
      };
    }, true);
  },

  async unlockDailyStreakSticker(stickerId: string) {
    return this.mutateProgress(current => {
      const stickers = current.unlockedStickers || [];
      if (stickers.includes(stickerId)) return { patch: null, result: false };
      return { patch: { unlockedStickers: [...stickers, stickerId] }, result: true };
    }, true);
  },

  async claimLocalCoinReward(legacyKey: string, itemId: string, coins: number, stars = 0) {
    return this.mutateProgress(async (current) => {
      const ledger = current.localRewardClaims || {};
      const claims = ledger[legacyKey] || [];
      if (claims.includes(itemId)) return { patch: null, result: false };

      const previous = JSON.parse((await AsyncStorage.getItem(legacyKey)) || '[]');
      if (Array.isArray(previous) && previous.includes(itemId)) return { patch: null, result: false };

      // Keep dated claims for the active day and permanent claims for completed stories.
      const today = getTodayDateKey();
      const retained = Object.fromEntries(Object.entries(ledger).filter(([key]) =>
        !/_\d{4}-\d{2}-\d{2}$/.test(key) || key.endsWith(today) || key === legacyKey
      ));
      return {
        patch: {
          coins: (current.coins || 0) + coins,
          ...(stars > 0 ? { stars: (current.stars || 0) + stars } : {}),
          localRewardClaims: { ...retained, [legacyKey]: [...claims, itemId] },
        },
        result: true,
      };
    }, true);
  },

  async addCoins(amount: number): Promise<UserProgress> {
    return (await this.mutateProgress((current) => ({
      patch: { coins: (current.coins || 0) + amount },
      result: null,
    }))).progress;
  },

  async markLessonCompleted(lessonId: string): Promise<{ isFirstTime: boolean; newStars: number }> {
    try {
      const { result } = await this.mutateProgress((current) => {
        if (current.completedLessons.includes(lessonId)) {
          return { patch: null, result: { isFirstTime: false, newStars: current.stars } };
        }
        const completedLessons = [...current.completedLessons, lessonId];
        const stars = current.stars + 1;
        const baseCoins = (current.coins || 0) + 10;
        const nextSnapshot: UserProgress = {
          ...current,
          completedLessons,
          stars,
          coins: baseCoins,
        };
        const { earnedBadges, rewardedBadges, bonusCoins } = evaluateBadgeUnlocksAndBonuses(nextSnapshot);
        return {
          patch: {
            completedLessons,
            stars,
            coins: baseCoins + bonusCoins,
            seeds: (current.seeds || 0) + 1,
            water: (current.water || 0) + 2,
            earnedBadges,
            rewardedBadges,
          },
          // A double tap on "complete" now rewards (and celebrates) exactly once.
          result: { isFirstTime: true, newStars: stars },
        };
      });
      return result;
    } catch (e) {
      console.warn('Error marking lesson complete:', e);
      return { isFirstTime: false, newStars: 0 };
    }
  },

  async recordGameScore(
    gameType: string,
    score: number,
    options?: { starsEarned?: number; skipBonusCoins?: boolean }
  ): Promise<void> {
    try {
      await this.mutateProgress((current) => {
        const existing = current.gameStats[gameType] || { highScore: 0, timesPlayed: 0 };
        const nextGameStats = {
          ...current.gameStats,
          [gameType]: { highScore: Math.max(existing.highScore, score), timesPlayed: existing.timesPlayed + 1 },
        };
        const starsDelta =
          typeof options?.starsEarned === 'number'
            ? Math.max(0, Math.min(10, Math.floor(options.starsEarned)))
            : score > 0
              ? 1
              : 0;
        const coinsDelta = options?.skipBonusCoins ? 0 : 5;
        const nextStars = current.stars + starsDelta;
        const baseCoins = (current.coins || 0) + coinsDelta;
        const nextSnapshot: UserProgress = {
          ...current,
          gameStats: nextGameStats,
          stars: nextStars,
          coins: baseCoins,
        };
        const { earnedBadges, rewardedBadges, bonusCoins } = evaluateBadgeUnlocksAndBonuses(nextSnapshot);
        return {
          patch: {
            gameStats: nextGameStats,
            stars: nextStars,
            coins: baseCoins + bonusCoins,
            water: (current.water || 0) + 1,
            earnedBadges,
            rewardedBadges,
          },
          result: null,
        };
      });
    } catch (e) {
      console.warn('Error recording game score:', e);
    }
  },

  async recordCreativeCompletion(activity: 'drawing' | 'coloring'): Promise<void> {
    try {
      await this.mutateProgress((current) => {
        const existing = current.gameStats[activity] || { highScore: 0, timesPlayed: 0 };
        const nextGameStats = {
          ...current.gameStats,
          [activity]: { highScore: Math.max(existing.highScore, 3), timesPlayed: existing.timesPlayed + 1 },
        };
        const nextSnapshot: UserProgress = {
          ...current,
          gameStats: nextGameStats,
        };
        const { earnedBadges, rewardedBadges, bonusCoins } = evaluateBadgeUnlocksAndBonuses(nextSnapshot);
        return {
          patch: {
            gameStats: nextGameStats,
            coins: (current.coins || 0) + bonusCoins,
            earnedBadges,
            rewardedBadges,
          },
          result: null,
        };
      });
    } catch (e) {
      console.warn('Error recording creative completion:', e);
    }
  },

  async syncBadgeRewards(): Promise<void> {
    try {
      await this.mutateProgress((current) => {
        const { earnedBadges, rewardedBadges, bonusCoins } = evaluateBadgeUnlocksAndBonuses(current);
        const earnedChanged =
          earnedBadges.length !== (current.earnedBadges?.length || 0) ||
          earnedBadges.some((id, idx) => current.earnedBadges?.[idx] !== id);
        const rewardedChanged =
          !Array.isArray(current.rewardedBadges) ||
          rewardedBadges.length !== current.rewardedBadges.length ||
          rewardedBadges.some((id, idx) => current.rewardedBadges?.[idx] !== id);
        if (!earnedChanged && !rewardedChanged && bonusCoins === 0) {
          return { patch: null, result: null };
        }
        return {
          patch: {
            earnedBadges,
            rewardedBadges,
            ...(bonusCoins > 0 ? { coins: (current.coins || 0) + bonusCoins } : {}),
          },
          result: null,
        };
      });
    } catch (e) {
      console.warn('Error syncing badge rewards:', e);
    }
  },

  async recordWrongAnswer(wrong: {
    id: string;
    prompt: string;
    correctOption: string;
    hint?: string;
    language?: AppLanguage;
    gameType?: GameType;
  }): Promise<void> {
    try {
      await this.mutateProgress((current) => {
        const existing = current.wrongAnswers || [];
        const tombstones = { ...(current.wrongAnswerTombstones || {}) };
        const prevTomb = tombstones[wrong.id] ?? 0;
        const now = Math.max(Date.now(), prevTomb + 1);
        const entry = { ...wrong, updatedAt: now };
        const idx = existing.findIndex((w) => w.id === wrong.id);
        const nextWrong = idx >= 0 ? existing.map((w, i) => (i === idx ? entry : w)) : [...existing, entry];
        return { patch: { wrongAnswers: nextWrong }, result: null };
      });
    } catch (e) {
      console.warn('Error recording wrong answer:', e);
    }
  },

  async clearWrongAnswer(id: string): Promise<void> {
    try {
      await this.mutateProgress((current) => {
        const existing = current.wrongAnswers || [];
        const removed = existing.find((w) => w.id === id);
        const filtered = existing.filter((w) => w.id !== id);
        const tombstones = { ...(current.wrongAnswerTombstones || {}) };
        const minTs = (removed?.updatedAt ?? 0) + 1;
        const prevTs = tombstones[id] ?? 0;
        const clearedAt = Math.max(Date.now(), minTs, prevTs + 1);
        tombstones[id] = clearedAt;
        return {
          patch: {
            ...(filtered.length !== existing.length ? { wrongAnswers: filtered } : {}),
            wrongAnswerTombstones: tombstones,
          },
          result: null,
        };
      });
    } catch (e) {
      console.warn('Error clearing wrong answer:', e);
    }
  },

  /**
   * Spends coins and (optionally) grants what was bought in the SAME queued write, so a purchase
   * can never charge coins without unlocking the item (e.g. the app closing between two saves).
   * `grant` receives the latest stored progress, not a possibly stale screen snapshot.
   */
  async spendCoins(
    amount: number,
    grant?: (current: UserProgress) => Partial<UserProgress>
  ): Promise<boolean> {
    try {
      if (!Number.isFinite(amount) || amount < 0) return false;
      // Check and deduct in one queued step: two rapid purchases can no longer both pass the check.
      const { result } = await this.mutateProgress((current) => {
        if ((current.coins || 0) < amount) return { patch: null, result: false };
        const granted = grant ? grant(current) : {};
        if (amount === 0) {
          // Free item: nothing to deduct.
          return { patch: Object.keys(granted).length ? granted : null, result: true };
        }
        return {
          patch: {
            ...granted,
            coins: (current.coins || 0) - amount,
            coinsSpentTotal: (current.coinsSpentTotal || 0) + amount,
          },
          result: true,
        };
      });
      return result;
    } catch (e) {
      console.warn('Error spending coins:', e);
      return false;
    }
  },

  async resetAllData(): Promise<void> {
    const task = saveQueue.then(async () => {
      try {
        const key = this.getProgressKey();
        primaryProfileId = 1;
        await AsyncStorage.removeItem(STORAGE_KEYS.PREFERENCES);
        await AsyncStorage.removeItem(STORAGE_KEYS.PROGRESS);
        await AsyncStorage.removeItem(STORAGE_KEYS.PRIMARY_PROFILE);
        await AsyncStorage.removeItem('@kidszone_active_profile_id');
        await AsyncStorage.removeItem('@kidszone_child_profiles');
        await AsyncStorage.removeItem('@kidszone_profile_outbox');
        if (key !== STORAGE_KEYS.PROGRESS) {
          await AsyncStorage.removeItem(key);
        }
        if (typeof AsyncStorage.getAllKeys === 'function') {
          const allKeys = await AsyncStorage.getAllKeys();
          const keysToRemove = allKeys.filter((k) => CHILD_DATA_KEY_PREFIXES.some((p) => k.startsWith(p)));
          for (const extraKey of keysToRemove) {
            await AsyncStorage.removeItem(extraKey);
          }
        }
      } catch (e) {
        console.warn('Error clearing storage:', e);
      }
    });
    saveQueue = task.catch(() => {});
    await saveQueue;
  },
};
