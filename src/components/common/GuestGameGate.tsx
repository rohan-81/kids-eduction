import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { useApp } from '../../context/AppContext';
import { incrementDailyGuestGames, isGuestDailyGamesLimitReached } from '../../utils/guestLimits';
import { GuestLimitationModal } from './GuestLimitationModal';

/** Lets a closing popup (victory, checkout) finish first: iOS drops a modal opened over another. */
const MODAL_HANDOFF_MS = 350;

/**
 * Guest mode's 5 free games a day, shared by every game screen.
 *
 * A game counts when its round is finished (`countGame`). The limit is checked when a game screen
 * opens, when the game on it changes, and before a replay (`guard`), so a round in progress is never
 * interrupted. Signed-in families are never limited. Render `modal` inside the screen.
 */
export function useGuestGameGate(gameKey: string, onBlocked?: () => void) {
  const router = useRouter();
  const { isGuest, language } = useApp();
  const [blocked, setBlocked] = useState(false);
  const onBlockedRef = useRef(onBlocked);
  onBlockedRef.current = onBlocked;
  const handoffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (handoffTimerRef.current) clearTimeout(handoffTimerRef.current);
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setBlocked(false);
      if (isGuest && gameKey) {
        isGuestDailyGamesLimitReached().then((reached) => {
          if (!active || !reached) return;
          onBlockedRef.current?.();
          setBlocked(true);
        });
      }
      return () => {
        active = false;
      };
    }, [isGuest, gameKey])
  );

  /** Counts one finished game. */
  const countGame = () => {
    if (isGuest) void incrementDailyGuestGames();
  };

  /** Runs `start` (replay, next puzzle …) unless today's free games are used up. */
  const guard = async (start: () => void) => {
    if (!isGuest || !(await isGuestDailyGamesLimitReached())) {
      start();
      return;
    }
    onBlockedRef.current?.();
    handoffTimerRef.current = setTimeout(() => setBlocked(true), MODAL_HANDOFF_MS);
  };

  const modal = (
    <GuestLimitationModal
      visible={blocked}
      limitType="games"
      language={language}
      onClose={() => router.replace('/games')}
      onAction={() => router.replace('/register')}
    />
  );

  return { blocked, countGame, guard, modal };
}
