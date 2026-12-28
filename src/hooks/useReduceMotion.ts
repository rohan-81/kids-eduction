import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

let cachedReduceMotion = false;

/**
 * Tracks the OS "Reduce Motion" accessibility setting (cached in memory after first read).
 * Used to disable continuous decorative loops and heavy screen transitions on slow devices
 * or when the user prefers reduced motion.
 */
export function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState<boolean>(cachedReduceMotion);

  useEffect(() => {
    let active = true;
    if (typeof AccessibilityInfo?.isReduceMotionEnabled === 'function') {
      AccessibilityInfo.isReduceMotionEnabled()
        .then((enabled) => {
          cachedReduceMotion = Boolean(enabled);
          if (active) setReduceMotion(cachedReduceMotion);
        })
        .catch(() => {});
    }

    const sub =
      typeof AccessibilityInfo?.addEventListener === 'function'
        ? AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
            cachedReduceMotion = Boolean(enabled);
            if (active) setReduceMotion(cachedReduceMotion);
          })
        : null;

    return () => {
      active = false;
      sub?.remove?.();
    };
  }, []);

  return reduceMotion;
}

