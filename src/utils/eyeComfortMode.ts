import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const EYE_COMFORT_KEY = '@kidszone_eye_comfort_mode';

let cachedEyeComfort = false;
const listeners = new Set<(val: boolean) => void>();

/** Warm, low-glare twilight theme colors for bedtime Story & Rhyme sessions. */
export const BEDTIME_THEME = {
  screenDimBg: 'rgba(15, 23, 42, 0.84)',
  barBg: '#1E2538',
  barBorder: '#334155',
  cardBg: '#232B42',
  cardBorder: '#3B4664',
  paperBg: '#2A334D',
  textWarm: '#FEF3C7',
  textBody: '#FDE68A',
  textMuted: '#CBD5E1',
  pillBg: '#334155',
  pillText: '#FDE68A',
} as const;

export async function getEyeComfortMode(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(EYE_COMFORT_KEY);
    if (raw === 'true' || raw === 'false') {
      cachedEyeComfort = raw === 'true';
    }
  } catch {}
  return cachedEyeComfort;
}

export async function setEyeComfortMode(next: boolean): Promise<boolean> {
  cachedEyeComfort = next;
  listeners.forEach((cb) => {
    try {
      cb(next);
    } catch {}
  });
  try {
    await AsyncStorage.setItem(EYE_COMFORT_KEY, String(next));
  } catch {}
  return next;
}

/** Shared hook keeping Bedtime Eye-Comfort Mode synced across Stories & Rhymes. */
export function useEyeComfortMode(): [boolean, () => void] {
  const [enabled, setEnabled] = useState<boolean>(cachedEyeComfort);

  useEffect(() => {
    let active = true;
    const listener = (val: boolean) => {
      if (active) setEnabled(val);
    };
    listeners.add(listener);
    void getEyeComfortMode().then((stored) => {
      if (active) setEnabled(stored);
    });
    return () => {
      active = false;
      listeners.delete(listener);
    };
  }, []);

  const toggle = useCallback(() => {
    void setEyeComfortMode(!cachedEyeComfort);
  }, []);

  return [enabled, toggle];
}

