import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, useWindowDimensions } from 'react-native';
import { clayInk, clayTones } from '../theme/clayTheme';
import { colors } from '../theme/colors';
import { spacing, radii, shadows } from '../theme/spacing';
import { useApp } from '../context/AppContext';
import { soundEffects } from '../services/soundEffects';
import { Remote3DImage } from './common/Remote3DImage';
import { characterAsset, type RemoteImageSource } from '../utils/remoteAssets';
import type { TimerHandle } from '../utils/runtime';

const MASCOT_3D_ART: Record<'🐵' | '🦁' | '🐰', RemoteImageSource> = {
  '🐵': characterAsset('3d_monkey'),
  '🦁': characterAsset('3d_lion'),
  '🐰': characterAsset('3d_hare'),
};

const MASCOT_MESSAGES_GU = [
  'ખૂબ સરસ દોસ્ત! તું બહુ હોશિયાર છે! 🌟',
  'શાબાશ! આગળ વધો અને નવા સ્ટાર્સ જીતો! 🚀',
  'ભૂલ પડે તો ચિંતા નહીં, ફરીથી પ્રયત્ન કરીએ! 💪',
  'આજે કંઈક નવું શીખવાની મજા આવી ને? 🎉',
  'રોજ ઘડિયા અને કક્કો બોલવાથી યાદ શક્તિ વધે છે! 🧠',
];

const MASCOT_MESSAGES_HI = [
  'बहुत बढ़िया दोस्त! तुम बहुत होशियार हो! 🌟',
  'शाबाश! आगे बढ़ो और नए सितारे जीतो! 🚀',
  'गलती हो तो कोई बात नहीं, फिर से कोशिश करते हैं! 💪',
  'आज कुछ नया सीखने में मज़ा आया ना? 🎉',
  'रोज़ पहाड़े और वर्णमाला बोलने से याददाश्त बढ़ती है! 🧠',
];

const MASCOT_MESSAGES_EN = [
  'Awesome job! You are super smart! 🌟',
  'Keep going to win more shining stars! 🚀',
  'Mistakes help us learn! Try again! 💪',
  'Learning something new is so much fun! 🎉',
  'Practicing every day makes you a champion! 🧠',
];

export const MascotGuide: React.FC = () => {
  const { language, speak } = useApp();
  const { width } = useWindowDimensions();
  const isCompact = width < 380;
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [character, setCharacter] = useState<'🐵' | '🦁' | '🐰'>('🐵');
  const timerRef = useRef<TimerHandle | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleTap = () => {
    soundEffects.playBubblePop();
    const messages =
      language === 'hi'
        ? MASCOT_MESSAGES_HI
        : language === 'en'
        ? MASCOT_MESSAGES_EN
        : MASCOT_MESSAGES_GU;
    const randomMsg = messages[Math.floor(Math.random() * messages.length)];
    setBubbleText(randomMsg);
    speak(randomMsg, language);

    // Cycle mascot
    setCharacter((prev) => (prev === '🐵' ? '🦁' : prev === '🦁' ? '🐰' : '🐵'));

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setBubbleText(null);
    }, 4500);
  };

  return (
    <View style={[styles.container]} pointerEvents="box-none">
      {bubbleText && (
        <View style={[styles.speechBubble, isCompact && styles.speechBubbleCompact, shadows.card]}>
          <Text style={[styles.bubbleText, isCompact && styles.bubbleTextCompact]}>{bubbleText}</Text>
          <View style={styles.bubbleArrow} />
        </View>
      )}

      <TouchableOpacity
        style={[styles.mascotButton, isCompact && styles.mascotButtonCompact, shadows.card]}
        onPress={handleTap}
        activeOpacity={0.8}
      >
        <Remote3DImage
          source={MASCOT_3D_ART[character]}
          style={{ width: isCompact ? 34 : 44, height: isCompact ? 34 : 44 }}
          contentFit="contain"
          fallback={<Text style={[styles.mascotEmoji, isCompact && styles.mascotEmojiCompact]}>{character}</Text>}
        />
        <View style={[styles.sparkleBadge, isCompact && styles.sparkleBadgeCompact]}>
          <Text style={styles.sparkleText}>✨</Text>
        </View>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    // Sits at the end of the page content so it never covers cards.
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
    marginTop: spacing.md,
  },
  // White clay speech bubble with a thick lilac lip and a tail.
  speechBubble: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: spacing.md + 4,
    paddingVertical: spacing.sm + 4,
    borderRadius: 22,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 6,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: clayTones.white.d,
    marginBottom: spacing.sm,
    maxWidth: 240,
  },
  speechBubbleCompact: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: 200,
  },
  bubbleText: {
    fontSize: 15,
    fontWeight: '800',
    color: clayInk.ink,
    lineHeight: 21,
  },
  bubbleTextCompact: {
    fontSize: 14,
    lineHeight: 19,
  },
  bubbleArrow: {
    position: 'absolute',
    bottom: -13,
    right: 18,
    width: 0,
    height: 0,
    borderLeftWidth: 9,
    borderRightWidth: 9,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: clayTones.white.d,
  },
  // Yellow clay ball holding the 3D mascot.
  mascotButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: clayTones.button.c,
    borderWidth: 2,
    borderColor: clayTones.button.hi,
    borderBottomWidth: 5,
    borderBottomColor: clayTones.button.d,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotButtonCompact: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderBottomWidth: 4,
  },
  mascotEmoji: {
    fontSize: 30,
  },
  mascotEmojiCompact: {
    fontSize: 24,
  },
  sparkleBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: '#FFFFFF',
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkleBadgeCompact: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    top: -2,
    right: -2,
  },
  sparkleText: {
    fontSize: 10,
  },
});
