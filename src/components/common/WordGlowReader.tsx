import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  type StyleProp,
  type ViewStyle
} from 'react-native';
import { AppLanguage } from '../../types';
import { soundEffects } from '../../services/soundEffects';
import { audioService, WordBoundaryEvent } from '../../services/audioService';
import { clayInk, clayTints, clayTones } from '../../theme/clayTheme';
import { webStyle } from '../../utils/webStyle';

interface WordGlowReaderProps {
  text: string;
  language: AppLanguage;
  isNarrating?: boolean;
  speechRate?: number;
  onNarrationEnd?: () => void;
  onWordTap?: () => void;
  style?: StyleProp<ViewStyle>;
  eyeComfort?: boolean;
}

interface WordSpan {
  word: string;
  start: number;
  end: number;
}

export const WordGlowReader: React.FC<WordGlowReaderProps> = ({
  text,
  language,
  isNarrating = false,
  speechRate,
  onNarrationEnd,
  onWordTap,
  style,
  eyeComfort = false,
}) => {
  const [activeWordIdx, setActiveWordIdx] = useState<number>(-1);
  const [spokenThroughIdx, setSpokenThroughIdx] = useState<number>(-1);
  const [tappedWordIdx, setTappedWordIdx] = useState<number>(-1);

  // Compute exact word spans with start and end character offsets in the source text
  const wordSpans = useMemo<WordSpan[]>(() => {
    if (!text) return [];
    const spans: WordSpan[] = [];
    const regex = /\S+/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      spans.push({
        word: match[0],
        start: match.index,
        end: match.index + match[0].length,
      });
    }
    return spans;
  }, [text]);

  // Fast O(1) character-offset to word-index mapping array
  const charToWordIndex = useMemo(() => {
    if (!text || wordSpans.length === 0) return new Int32Array(0);
    const map = new Int32Array(text.length + 1).fill(-1);
    for (let i = 0; i < wordSpans.length; i++) {
      const span = wordSpans[i];
      for (let c = span.start; c < span.end && c <= text.length; c++) {
        map[c] = i;
      }
      const nextStart = i + 1 < wordSpans.length ? wordSpans[i + 1].start : text.length;
      for (let c = span.end; c < nextStart && c <= text.length; c++) {
        map[c] = i;
      }
    }
    return map;
  }, [text, wordSpans]);

  const activeIdxRef = useRef<number>(-1);
  const isNarratingRef = useRef<boolean>(isNarrating);
  const activeSessionIdRef = useRef<number | null>(null);
  const onNarrationEndRef = useRef(onNarrationEnd);
  const tappedWordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  isNarratingRef.current = isNarrating;
  onNarrationEndRef.current = onNarrationEnd;

  useEffect(() => {
    return () => {
      if (tappedWordTimerRef.current) {
        clearTimeout(tappedWordTimerRef.current);
        tappedWordTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isNarrating || wordSpans.length === 0) {
      setActiveWordIdx(-1);
      setSpokenThroughIdx(-1);
      activeIdxRef.current = -1;
      activeSessionIdRef.current = null;
      return;
    }

    activeIdxRef.current = -1;
    setActiveWordIdx(-1);
    setSpokenThroughIdx(-1);

    const handleSpeechStart = () => {
      if (!isNarratingRef.current) return;
      activeSessionIdRef.current = null;
      if (activeIdxRef.current < 0) {
        activeIdxRef.current = 0;
        setActiveWordIdx(0);
        setSpokenThroughIdx(0);
      }
    };

    // 100% Audio-Driven Synchronization:
    // The active highlight updates ONLY when the audio emits word boundary events
    const handleBoundary = (evt: WordBoundaryEvent) => {
      if (!isNarratingRef.current || wordSpans.length === 0) return;

      if (typeof evt.sessionId === 'number') {
        if (activeSessionIdRef.current === null || evt.sessionId >= activeSessionIdRef.current) {
          activeSessionIdRef.current = evt.sessionId;
        } else {
          // Genuinely stale event from an older prior playback session; ignore to prevent race condition
          return;
        }
      }

      let targetIdx = -1;
      if (typeof evt.wordIndex === 'number' && evt.wordIndex >= 0) {
        targetIdx = evt.wordIndex;
      } else if (typeof evt.charIndex === 'number' && evt.charIndex >= 0) {
        if (charToWordIndex.length > 0) {
          const clampedChar = Math.min(charToWordIndex.length - 1, Math.max(0, evt.charIndex));
          targetIdx = charToWordIndex[clampedChar];
        }
        if (targetIdx === -1) {
          targetIdx = wordSpans.findIndex((s) => evt.charIndex >= s.start && evt.charIndex < s.end);
        }
      } else if (typeof evt.progress === 'number' && evt.progress >= 0) {
        targetIdx = Math.min(
          wordSpans.length - 1,
          Math.max(0, Math.floor(evt.progress * wordSpans.length))
        );
      }

      if (targetIdx >= 0 && targetIdx < wordSpans.length) {
        if (targetIdx !== activeIdxRef.current) {
          activeIdxRef.current = targetIdx;
          setActiveWordIdx(targetIdx);
          setSpokenThroughIdx(targetIdx);
        }
      }
    };

    const handleSpeechEnd = () => {
      activeIdxRef.current = -1;
      setActiveWordIdx(-1);
      setSpokenThroughIdx(wordSpans.length - 1);
      activeSessionIdRef.current = null;
      onNarrationEndRef.current?.();
    };

    const unsubStart = audioService.addSpeechStartListener(handleSpeechStart);
    const unsubBoundary = audioService.addWordBoundaryListener(handleBoundary);
    const unsubEnd = audioService.addSpeechEndListener(handleSpeechEnd);

    const activeSnapshot = audioService.getActiveSpeechHighlightState?.();
    if (activeSnapshot?.lastBoundary) {
      handleBoundary(activeSnapshot.lastBoundary);
    } else if (activeSnapshot?.started) {
      handleSpeechStart();
    }

    return () => {
      unsubStart();
      unsubBoundary();
      unsubEnd();
    };
  }, [isNarrating, text, wordSpans, charToWordIndex]);

  const handleWordTap = (word: string, index: number) => {
    soundEffects.playBubblePop();
    setTappedWordIdx(index);
    onWordTap?.();

    // If whole-scene narration is currently active, cleanly notify parent to reset isNarrating
    if (isNarratingRef.current) {
      audioService.stop();
      activeIdxRef.current = -1;
      setActiveWordIdx(-1);
      activeSessionIdRef.current = null;
      onNarrationEndRef.current?.();
    }

    // Strip trailing punctuation and quotes for clean TTS pronunciation
    const cleanWord = word.replace(/[.,/#!$%^&*;:{}=\-_`~()?"'–—।|“’”«»]/g, '').trim();
    if (cleanWord) {
      audioService.speak(cleanWord, language);
    }

    if (tappedWordTimerRef.current) clearTimeout(tappedWordTimerRef.current);
    tappedWordTimerRef.current = setTimeout(() => {
      tappedWordTimerRef.current = null;
      setTappedWordIdx(-1);
    }, 1200);
  };

  const hintText =
    language === 'gu'
      ? 'કોઈપણ શબ્દ સાંભળવા માટે તેના પર ટેપ કરો'
      : language === 'hi'
        ? 'किसी भी शब्द को सुनने के लिए उस पर टैप करें'
        : 'Tap any word to hear it!';

  return (
    <View style={[styles.container, style]}>
      {/* Interactive Word Glow Paragraph */}
      <View style={styles.wordsWrapper}>
        {wordSpans.map((span, idx) => {
          const w = span.word;
          const isGlowing = isNarrating && idx === activeWordIdx;
          const isTapped = idx === tappedWordIdx;

          return (
            <TouchableOpacity
              key={`w-${idx}-${w}`}
              onPress={() => handleWordTap(w, idx)}
              activeOpacity={0.7}
              style={[
                styles.wordPill,
                isGlowing && styles.glowingPill,
                isTapped && styles.tappedPill,
                isGlowing && webStyle({ boxShadow: '0 5px 12px rgba(207, 66, 50, 0.30)' }),
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Word: ${w}`}
            >
              <Text
                style={[
                  styles.wordText,
                  eyeComfort && styles.eyeComfortWordText,
                  isGlowing && styles.glowingWordText,
                  isTapped && styles.tappedWordText,
                  !isGlowing &&
                    !isTapped &&
                    isNarrating &&
                    idx <= spokenThroughIdx &&
                    (eyeComfort ? styles.eyeComfortSpokenWordText : styles.spokenWordText),
                ]}
              >
                {w}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Gentle Literacy Helper Tag */}
      <View style={styles.hintContainer}>
        <Text style={[styles.hintLabel, eyeComfort && styles.eyeComfortHintLabel]}>{hintText}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginVertical: 8,
  },
  wordsWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  wordPill: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 14,
    borderTopWidth: 2,
    borderBottomWidth: 4,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    backgroundColor: 'transparent',
  },
  // Word being read aloud: coral clay pill (rim light + darker lip), slightly lifted.
  glowingPill: {
    backgroundColor: clayTones.coral.c,
    borderTopColor: clayTones.coral.hi,
    borderBottomColor: clayTones.coral.d,
    transform: [{ scale: 1.08 }],
    shadowColor: '#CF4232',
    shadowOffset: { width: 1, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
    elevation: 3,
  },
  // Word the child tapped: soft sunshine clay pill.
  tappedPill: {
    backgroundColor: clayTints.yellow,
    borderTopColor: '#FFFFFF',
    borderBottomColor: clayTones.yellow.hi,
    transform: [{ scale: 1.05 }],
  },
  wordText: {
    fontSize: 19,
    fontWeight: '800',
    color: clayInk.ink,
    lineHeight: 28,
  },
  glowingWordText: {
    color: '#FFFFFF',
    fontWeight: '900',
    textShadowColor: clayTones.coral.d,
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 1,
  },
  tappedWordText: {
    color: clayTones.yellow.ink,
    fontWeight: '900',
  },
  spokenWordText: {
    color: clayInk.muted,
  },
  eyeComfortWordText: {
    color: '#FEF3C7',
  },
  eyeComfortSpokenWordText: {
    color: '#94A3B8',
  },
  hintContainer: {
    marginTop: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: clayTones.purple.d,
    backgroundColor: clayTints.purple,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 14,
    overflow: 'hidden',
  },
  eyeComfortHintLabel: {
    color: '#FDE68A',
    backgroundColor: '#334155',
  },
});
