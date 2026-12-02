import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getTodayDateKey, storageService } from '../services/storageService';

export type DailyLockKind = 'mystery' | 'challenge';

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const memoryLocks = new Map<string, string>();
const listeners = new Set<() => void>();

function normalizeDateKey(val: unknown): string | null {
  return typeof val === 'string' && DATE_KEY_RE.test(val) ? val : null;
}

function pickLatestDate(a: string | null | undefined, b: string | null | undefined): string | null {
  const validA = normalizeDateKey(a);
  const validB = normalizeDateKey(b);
  if (!validA) return validB;
  if (!validB) return validA;
  return validA >= validB ? validA : validB;
}

function getActiveScopeSegment(): { userSeg: string; profileSeg: string } {
  const userId = storageService.getUser();
  const profileId = storageService.getProfile() ?? storageService.getPrimaryProfileId() ?? '1';
  const userSeg =
    userId !== null && userId !== undefined && String(userId).trim().length > 0
      ? String(userId).trim()
      : 'guest';
  const profileSeg = String(profileId || '1').trim();
  return { userSeg, profileSeg };
}

/** Builds an account-and-profile-scoped AsyncStorage key (optionally suffixed by a date key). */
export function getScopedStorageKey(baseKey: string, dateKey?: string): string {
  const { userSeg, profileSeg } = getActiveScopeSegment();
  return dateKey
    ? `${baseKey}_u_${userSeg}_p_${profileSeg}_${dateKey}`
    : `${baseKey}_u_${userSeg}_p_${profileSeg}`;
}

const scopedSetCache = new Map<string, Set<string>>();

/** Reads a persisted set of IDs for a scoped AsyncStorage key. */
export async function loadScopedStringSet(storageKey: string): Promise<Set<string>> {
  const cached = scopedSetCache.get(storageKey);
  if (cached) return new Set(cached);
  const next = new Set<string>();
  try {
    const raw = await AsyncStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((v) => {
          if (typeof v === 'string' && v.length > 0) next.add(v);
        });
      }
    }
  } catch {}
  scopedSetCache.set(storageKey, next);
  return new Set(next);
}

/** Atomically checks & marks `itemId` in a scoped AsyncStorage set; returns true only on first claim. */
export async function claimScopedSetReward(storageKey: string, itemId: string): Promise<boolean> {
  const set = await loadScopedStringSet(storageKey);
  if (set.has(itemId)) return false;
  set.add(itemId);
  scopedSetCache.set(storageKey, set);
  try {
    await AsyncStorage.setItem(storageKey, JSON.stringify(Array.from(set)));
  } catch {}
  return true;
}

function buildLockKeys(kind: DailyLockKind): string[] {
  const { userSeg, profileSeg } = getActiveScopeSegment();
  const progressKey = storageService.getProgressKey();

  const keys = [
    `@kidszone_daily_lock_${kind}_u_${userSeg}_p_${profileSeg}`,
    `@kidszone_daily_lock_${kind}_${progressKey}`,
  ];
  if (kind === 'mystery') {
    keys.push(`@kidszone_mystery_last_claimed_${progressKey}`);
    keys.push(`@kidszone_mystery_last_claimed_u_${userSeg}_p_${profileSeg}`);
  }
  return Array.from(new Set(keys));
}

function notifyListeners() {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {}
  });
}

/** Synchronous in-memory lock date for the active user/profile scope. */
export function getCachedDailyLockDate(kind: DailyLockKind): string | null {
  let latest: string | null = null;
  for (const key of buildLockKeys(kind)) {
    latest = pickLatestDate(latest, memoryLocks.get(key));
  }
  return latest;
}

/** Reads persisted daily claim/completion date across all scoped AsyncStorage keys. */
export async function loadDailyLockDate(kind: DailyLockKind): Promise<string | null> {
  const keys = buildLockKeys(kind);
  let latest = getCachedDailyLockDate(kind);
  try {
    const values = await Promise.all(keys.map((k) => AsyncStorage.getItem(k).catch(() => null)));
    for (const val of values) {
      latest = pickLatestDate(latest, val);
    }
    if (latest) {
      for (const key of keys) {
        memoryLocks.set(key, latest);
      }
    }
  } catch {}
  return latest;
}

/** Saves the daily claim/completion date synchronously in memory and persistently in AsyncStorage. */
export async function saveDailyLockDate(kind: DailyLockKind, dateKey: string = getTodayDateKey()): Promise<void> {
  const valid = normalizeDateKey(dateKey);
  if (!valid) return;
  const keys = buildLockKeys(kind);
  for (const key of keys) {
    const next = pickLatestDate(memoryLocks.get(key), valid) || valid;
    memoryLocks.set(key, next);
  }
  notifyListeners();
  try {
    await Promise.all(keys.map((k) => AsyncStorage.setItem(k, valid).catch(() => {})));
  } catch {}
}

/** Clears scoped daily lock keys only on explicit parent progress reset. */
export async function clearDailyLockForCurrentScope(kind: DailyLockKind): Promise<void> {
  const keys = buildLockKeys(kind);
  for (const key of keys) {
    memoryLocks.delete(key);
  }
  notifyListeners();
  try {
    await Promise.all(keys.map((k) => AsyncStorage.removeItem(k).catch(() => {})));
  } catch {}
}

/**
 * Tracks whether a once-per-day feature (`mystery` or `challenge`) has been used today,
 * keeping memory cache, UserProgress, and AsyncStorage in sync with zero flicker.
 */
export function useDailyLock(
  kind: DailyLockKind,
  progressDate?: string | null,
  scopeToken?: string | number | null
): {
  claimedDate: string | null;
  isClaimedToday: boolean;
  isHydrated: boolean;
  today: string;
} {
  const [today, setToday] = useState<string>(() => getTodayDateKey());
  const [storedDate, setStoredDate] = useState<string | null>(() =>
    pickLatestDate(progressDate, getCachedDailyLockDate(kind))
  );
  const [isHydrated, setIsHydrated] = useState<boolean>(
    () => normalizeDateKey(progressDate) !== null || getCachedDailyLockDate(kind) !== null
  );

  const scopeKey = `${kind}:${buildLockKeys(kind).join('|')}:${String(scopeToken ?? '')}`;

  useEffect(() => {
    let active = true;
    const initial = pickLatestDate(progressDate, getCachedDailyLockDate(kind));
    setStoredDate(initial);
    setIsHydrated(initial !== null);

    loadDailyLockDate(kind)
      .then((val) => {
        if (!active) return;
        setStoredDate((prev) => pickLatestDate(prev, val));
        setIsHydrated(true);
      })
      .catch(() => {
        if (active) setIsHydrated(true);
      });

    const onChange = () => {
      if (!active) return;
      const latest = pickLatestDate(progressDate, getCachedDailyLockDate(kind));
      setStoredDate(latest);
    };
    listeners.add(onChange);

    return () => {
      active = false;
      listeners.delete(onChange);
    };
  }, [kind, scopeKey, progressDate]);

  useEffect(() => {
    const valid = normalizeDateKey(progressDate);
    if (valid && valid === today && getCachedDailyLockDate(kind) !== valid) {
      void saveDailyLockDate(kind, valid);
    }
  }, [kind, progressDate, today]);

  useEffect(() => {
    const interval = setInterval(() => {
      const nextToday = getTodayDateKey();
      setToday((prev) => (prev === nextToday ? prev : nextToday));
    }, 30_000);
    return () => clearInterval(interval);
  }, []);

  const claimedDate = pickLatestDate(progressDate, storedDate);
  const isClaimedToday = claimedDate === today;

  return { claimedDate, isClaimedToday, isHydrated, today };
}
