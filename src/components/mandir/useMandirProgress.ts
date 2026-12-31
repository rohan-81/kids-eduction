import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '../../context/AppContext';
import { getScopedStorageKey } from '../../utils/dailyLocks';
import {
  EMPTY_MANDIR_PROGRESS,
  MANDIR_PROGRESS_KEY,
  MANDIR_REWARD_KEY,
  onMandirProgressChange,
  parseMandirProgress,
  updateMandirProgress,
  type MandirProgress,
} from '../../utils/mandirProgress';
import { SANSKRIT_COINS } from '../../utils/sanskritProgress';

/** Local temple and rushi progress for the active child. */
export function useMandirProgress() {
  const { claimLocalCoinReward, activeProfileId, progress: child } = useApp();
  const [progress, setProgress] = useState<MandirProgress>(EMPTY_MANDIR_PROGRESS);

  useEffect(() => {
    let alive = true;
    const load = () => {
      AsyncStorage.getItem(getScopedStorageKey(MANDIR_PROGRESS_KEY))
        .then((raw) => alive && setProgress(parseMandirProgress(raw)))
        .catch(() => {});
    };
    load();
    const off = onMandirProgressChange(load);
    return () => {
      alive = false;
      off();
    };
  }, [activeProfileId]);

  const mark = useCallback(
    (item: string) => updateMandirProgress((p) => (p.done.includes(item) ? p : { ...p, done: [...p.done, item] })),
    [],
  );

  const toggleFav = useCallback(
    (item: string) =>
      updateMandirProgress((p) => ({ ...p, favs: p.favs.includes(item) ? p.favs.filter((x) => x !== item) : [...p.favs, item] })),
    [],
  );

  /** Marks the quiz as passed. Resolves true when it paid its first-time star and coins. */
  const finishQuiz = useCallback(async (): Promise<boolean> => {
    await mark('quiz');
    return claimLocalCoinReward(getScopedStorageKey(MANDIR_REWARD_KEY), 'quiz', SANSKRIT_COINS, 1);
  }, [claimLocalCoinReward, mark]);

  return { ...progress, coins: child.coins || 0, mark, toggleFav, finishQuiz };
}
