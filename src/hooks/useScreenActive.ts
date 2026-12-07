import { useCallback, useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useFocusEffect } from 'expo-router';

/**
 * Returns true only while the enclosing screen is focused AND the app is in the foreground.
 * Used to pause continuous Animated.loop animations off-screen so background tabs consume zero CPU/GPU.
 */
export function useScreenActive(): boolean {
  const [isFocused, setIsFocused] = useState(true);
  const [isForeground, setIsForeground] = useState(() => AppState.currentState !== 'background');

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      setIsForeground(nextState !== 'background');
    });
    return () => sub.remove();
  }, []);

  return isFocused && isForeground;
}

