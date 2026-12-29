import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, useWindowDimensions } from 'react-native';
import { cloudColors, cloudFontFor, cloudShadow } from '../theme/cloudTheme';
import { CloudIcon } from './cloud/CloudIcon';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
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
        <View style={[styles.speechBubble, isCompact && styles.speechBubbleCompact]}>
          <Text style={[styles.bubbleText, cloudFontFor(bubbleText, 'bold'), isCompact && styles.bubbleTextCompact]}>{bubbleText}</Text>
          <View style={styles.bubbleArrow} />
        </View>
      )}

      <TouchableOpacity
        style={[styles.mascotButton, isCompact && styles.mascotButtonCompact]}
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
          <CloudIcon name="sparkle" size={isCompact ? 11 : 13} color={cloudColors.navy} strokeWidth={2.4} />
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
  // White glass speech bubble with a tail.
  speechBubble: {
    backgroundColor: '#FBFAFF',
    paddingHorizontal: spacing.md + 4,
    paddingVertical: spacing.sm + 4,
    borderRadius: 22,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 6,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    marginBottom: spacing.sm,
    maxWidth: 240,
    ...cloudShadow.small,
  },
  speechBubbleCompact: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: 200,
  },
  bubbleText: {
    fontSize: 15,
    color: cloudColors.navy,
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
    borderTopColor: '#FBFAFF',
  },
  // Round white glass bubble holding the 3D mascot.
  mascotButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.small,
  },
  mascotButtonCompact: {
    width: 48,
    height: 48,
    borderRadius: 24,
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
    backgroundColor: cloudColors.peach,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkleBadgeCompact: {
    width: 18,
    height: 18,
    borderRadius: 9,
    top: -2,
    right: -2,
  },
});
