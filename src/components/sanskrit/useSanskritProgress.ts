import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '../../context/AppContext';
import { getTodayDateKey } from '../../services/storageService';
import { getScopedStorageKey } from '../../utils/dailyLocks';
import {
  EMPTY_SANSKRIT_PROGRESS,
  SANSKRIT_COINS,
  SANSKRIT_PROGRESS_KEY,
  SANSKRIT_REWARD_KEY,
  onSanskritProgressChange,
  parseSanskritProgress,
  streakOf,
  updateSanskritProgress,
  weekOf,
  type SanskritProgress,
} from '../../utils/sanskritProgress';

const MAX_DAYS = 400;

/** Local Sanskrit progress for the active child, plus one-time rewards through the app's reward ledger. */
export function useSanskritProgress() {
  const { claimLocalCoinReward, activeProfileId } = useApp();
  const [progress, setProgress] = useState<SanskritProgress>(EMPTY_SANSKRIT_PROGRESS);

  useEffect(() => {
    let alive = true;
    const load = () => {
      AsyncStorage.getItem(getScopedStorageKey(SANSKRIT_PROGRESS_KEY))
        .then((raw) => alive && setProgress(parseSanskritProgress(raw)))
        .catch(() => {});
    };
    load();
    const off = onSanskritProgressChange(load);
    return () => {
      alive = false;
      off();
    };
  }, [activeProfileId]);

  /** Marks an item as seen or heard, without a reward. */
  const mark = useCallback(
    (item: string) => updateSanskritProgress((p) => (p.done.includes(item) ? p : { ...p, done: [...p.done, item] })),
    [],
  );

  /** Marks an item finished. Resolves true when it paid its first-time star. */
  const finish = useCallback(
    async (item: string): Promise<boolean> => {
      await mark(item);
      return claimLocalCoinReward(getScopedStorageKey(SANSKRIT_REWARD_KEY), item, SANSKRIT_COINS, 1);
    },
    [claimLocalCoinReward, mark],
  );

  /** Records today's recitation. Resolves true when it paid today's star. */
  const practisedToday = useCallback(async (): Promise<boolean> => {
    const today = getTodayDateKey();
    await updateSanskritProgress((p) => (p.days.includes(today) ? p : { ...p, days: [...p.days, today].sort().slice(-MAX_DAYS) }));
    return claimLocalCoinReward(getScopedStorageKey(`${SANSKRIT_REWARD_KEY}_daily`, today), 'recite', SANSKRIT_COINS, 1);
  }, [claimLocalCoinReward]);

  return { ...progress, streak: streakOf(progress.days), week: weekOf(progress.days), mark, finish, practisedToday };
}
