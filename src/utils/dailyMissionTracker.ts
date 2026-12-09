import AsyncStorage from '@react-native-async-storage/async-storage';
import { getScopedStorageKey } from './dailyLocks';

export type DailyMissionActivityKey = 'ghadiya' | 'game' | 'garden' | 'tracing';

export interface DailyMissionActivity {
  ghadiya: boolean;
  game: boolean;
  garden: boolean;
  tracing: boolean;
}

const DEFAULT_ACTIVITY: DailyMissionActivity = {
  ghadiya: false,
  game: false,
  garden: false,
  tracing: false,
};

function getActivityKey(dateKey: string): string {
  return getScopedStorageKey('@kidszone_daily_mission_activity', dateKey);
}

/** Reads today's per-user/profile mission activity flags (always starts false on a new day). */
export async function getDailyMissionActivity(dateKey: string): Promise<DailyMissionActivity> {
  try {
    const raw = await AsyncStorage.getItem(getActivityKey(dateKey));
    if (!raw) return { ...DEFAULT_ACTIVITY };
    const parsed = JSON.parse(raw) as Partial<DailyMissionActivity>;
    return {
      ghadiya: Boolean(parsed.ghadiya),
      game: Boolean(parsed.game),
      garden: Boolean(parsed.garden),
      tracing: Boolean(parsed.tracing),
    };
  } catch {
    return { ...DEFAULT_ACTIVITY };
  }
}

/** Records a qualifying activity strictly for the current local date and user/profile scope. */
export async function recordDailyMissionEvent(
  event: DailyMissionActivityKey,
  dateKey: string
): Promise<void> {
  try {
    const current = await getDailyMissionActivity(dateKey);
    if (current[event]) return;
    const next: DailyMissionActivity = { ...current, [event]: true };
    await AsyncStorage.setItem(getActivityKey(dateKey), JSON.stringify(next));
  } catch {}
}

/** Clears today's per-user/profile mission activity flags (used on progress reset). */
export async function clearDailyMissionActivity(dateKey: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(getActivityKey(dateKey));
  } catch {}
}

