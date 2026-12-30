import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSettings } from '../../context/AppContext';
import { audioService } from '../../services/audioService';
import { speakable } from '../../utils/sanskritText';
import type { AppLanguage } from '../../types';

const SLOW = 0.7;

export interface SayOptions {
  /** Voice language; Sanskrit lines use the Hindi voice (default). */
  lang?: AppLanguage;
  slow?: boolean;
  from?: number;
  /** Runs only when every line was really spoken (not when muted, stopped or failed). */
  onDone?: () => void;
}

/** Speaks lines one after another and reports which one is being spoken. */
export function useSanskritVoice() {
  const { soundEnabled } = useSettings();
  const [at, setAt] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const run = useRef(0);
  const off = useRef<(() => void) | null>(null);

  const release = useCallback(() => {
    run.current += 1;
    off.current?.();
    off.current = null;
    audioService.setSpeechRateScale(1);
  }, []);

  const stop = useCallback(() => {
    release();
    audioService.stop();
    setAt(null);
  }, [release]);

  const say = useCallback(
    (lines: readonly string[], { lang = 'hi', slow = false, from = 0, onDone }: SayOptions = {}): boolean => {
      release();
      if (!soundEnabled || !lines.length) return false;
      const id = run.current;
      let broken = false;
      setFailed(false);
      audioService.setSpeechRateScale(slow ? SLOW : 1);
      off.current = audioService.addSpeechFailureListener(() => {
        broken = true;
      });
      const step = (i: number) => {
        if (run.current !== id) return;
        if (broken || i >= lines.length) {
          release();
          setAt(null);
          if (broken) setFailed(true);
          else onDone?.();
          return;
        }
        setAt(i);
        audioService.speak(lang === 'hi' ? speakable(lines[i]) : lines[i], lang, () => step(i + 1));
      };
      step(from);
      return true;
    },
    [release, soundEnabled],
  );

  useEffect(() => {
    if (!soundEnabled) stop();
  }, [soundEnabled, stop]);
  useFocusEffect(useCallback(() => stop, [stop]));

  return { at, playing: at !== null, failed, muted: !soundEnabled, say, stop };
}
