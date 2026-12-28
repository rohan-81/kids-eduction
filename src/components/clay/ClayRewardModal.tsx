import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Modal, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { clayInk, clayTones } from '../../theme/clayTheme';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { ICON_3D_STAR } from '../../utils/imageHelper';
import { ConfettiCelebration } from '../common/ConfettiCelebration';
import { ClayButton } from './ClayButton';
import { ClayIconButton } from './ClayIconButton';
import { ClayStatPill } from './ClayStatPill';

const useNative = Platform.OS !== 'web';

export interface ClayRewardItem {
  icon: React.ReactNode;
  value: string;
  accessibilityLabel?: string;
}

export interface ClayRewardModalProps {
  visible: boolean;
  /** Ribbon text, e.g. "શાબાશ!" */
  title: string;
  /** Line under the art, e.g. "લેવલ ૩ પૂરું થયું!" */
  subtitle?: string;
  /** 0-3 stars earned (default 3). */
  stars?: number;
  /** Reward pills (stars, coins...). */
  rewards?: ClayRewardItem[];
  /** Character / trophy art in the card. */
  art?: React.ReactNode;
  primaryLabel: string;
  onPrimary: () => void;
  /** Optional round replay button. */
  onReplay?: () => void;
  replayLabel?: string;
  onClose?: () => void;
  /** Confetti burst + level-up sound (default true). */
  celebrate?: boolean;
}

/**
 * A2 reward screen: gold glow with slowly turning rays, three stars that thump in,
 * a cream clay card with a coral ribbon title, reward pills and a big green clay button.
 */
export const ClayRewardModal: React.FC<ClayRewardModalProps> = ({
  visible,
  title,
  subtitle,
  stars = 3,
  rewards = [],
  art,
  primaryLabel,
  onPrimary,
  onReplay,
  replayLabel = 'Replay',
  onClose,
  celebrate = true,
}) => {
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const spin = useRef(new Animated.Value(0)).current;
  const starAnims = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const cardPop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      starAnims.forEach((a) => a.setValue(0));
      cardPop.setValue(0);
      spin.setValue(0);
      return;
    }
    if (reduceMotion) {
      starAnims.forEach((a) => a.setValue(1));
      cardPop.setValue(1);
      return;
    }
    Animated.spring(cardPop, { toValue: 1, friction: 6, tension: 110, useNativeDriver: useNative }).start();
    Animated.stagger(
      220,
      starAnims.map((a) => Animated.spring(a, { toValue: 1, friction: 4, tension: 140, useNativeDriver: useNative }))
    ).start();
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 30000, easing: Easing.linear, useNativeDriver: useNative }));
    loop.start();
    return () => loop.stop();
  }, [visible, reduceMotion, spin, starAnims, cardPop]);

  const w = Math.min(width, 520);
  const raySize = w * 2;
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const rays = Array.from({ length: 18 }, (_, i) => {
    const a0 = (i * 20 * Math.PI) / 180;
    const a1 = ((i * 20 + 9) * Math.PI) / 180;
    const R = raySize / 2;
    return `M${R} ${R} L${R + Math.cos(a0) * R} ${R + Math.sin(a0) * R} L${R + Math.cos(a1) * R} ${R + Math.sin(a1) * R} Z`;
  }).join(' ');

  const starSize = [w * 0.24, w * 0.31, w * 0.24];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose ?? onPrimary} statusBarTranslucent>
      <View style={styles.overlay}>
        {/* Slowly turning gold rays + glow (SVG only, no blur). */}
        <Animated.View pointerEvents="none" style={[styles.rays, { width: raySize, height: raySize, top: -raySize * 0.32, transform: [{ rotate }] }]}>
          <Svg width="100%" height="100%">
            <Defs>
              <RadialGradient id="rewardRayFade" cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0.1" stopColor="#FFD65A" stopOpacity="0.38" />
                <Stop offset="0.55" stopColor="#FFD65A" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <G>
              <Path d={rays} fill="url(#rewardRayFade)" />
            </G>
          </Svg>
        </Animated.View>
        <View pointerEvents="none" style={[styles.glow, { width: w * 1.2, height: w * 1.05 }]}>
          <Svg width="100%" height="100%">
            <Defs>
              <RadialGradient id="rewardGoldGlow" cx="50%" cy="45%" rx="50%" ry="50%">
                <Stop offset="0" stopColor="#FFE26E" stopOpacity="0.85" />
                <Stop offset="0.4" stopColor="#FFB43C" stopOpacity="0.35" />
                <Stop offset="0.7" stopColor="#FFB43C" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#rewardGoldGlow)" />
          </Svg>
        </View>

        {/* Star trio */}
        <View style={styles.starRow} accessibilityRole="text" accessibilityLabel={`${stars} / 3`}>
          {starAnims.map((a, i) => {
            const on = i < stars;
            const tilt = i === 0 ? '-16deg' : i === 2 ? '16deg' : '0deg';
            return (
              <Animated.View
                key={i}
                style={{
                  marginTop: i === 1 ? 0 : w * 0.1,
                  opacity: on ? a : 0.35,
                  transform: [{ rotate: tilt }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }],
                }}
              >
                <Image source={ICON_3D_STAR} style={{ width: starSize[i], height: starSize[i], opacity: on ? 1 : 0.4 }} contentFit="contain" />
              </Animated.View>
            );
          })}
        </View>

        {/* Clay card with ribbon */}
        <Animated.View style={[styles.cardWrap, { maxWidth: w - 32, opacity: cardPop, transform: [{ scale: cardPop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }]}>
          <View style={styles.cardLip} />
          <View style={styles.card}>
            {art ? <View style={styles.art}>{art}</View> : null}
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            {rewards.length ? (
              <View style={styles.rewardRow}>
                {rewards.map((r, i) => (
                  <ClayStatPill
                    key={i}
                    style={styles.rewardPill}
                    icon={r.icon}
                    value={r.value}
                    accessibilityLabel={r.accessibilityLabel}
                    tone={{ ...clayTones.white, d: '#E2C9A4' }}
                  />
                ))}
              </View>
            ) : null}
            <View style={styles.actions}>
              <ClayButton title={primaryLabel} onPress={onPrimary} tone="green" size="lg" style={styles.primary} />
              {onReplay ? (
                <ClayIconButton
                  tone="sky"
                  size={60}
                  accessibilityLabel={replayLabel}
                  onPress={onReplay}
                  icon={
                    <Svg width={30} height={30} viewBox="0 0 24 24">
                      <Path d="M19 12a7 7 0 1 1-2.1-5" stroke="#FFFFFF" strokeWidth={3} fill="none" strokeLinecap="round" />
                      <Path d="M18 2v5h-5" stroke="#FFFFFF" strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    </Svg>
                  }
                />
              ) : null}
            </View>
          </View>
          {/* Coral ribbon banner across the top of the card */}
          <View style={styles.ribbonRow} pointerEvents="none">
            <View style={[styles.ribbonTail, styles.ribbonTailLeft]} />
            <View style={[styles.ribbonTail, styles.ribbonTailRight]} />
            <View style={styles.ribbon}>
              <Text style={styles.ribbonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {title}
              </Text>
            </View>
          </View>
        </Animated.View>

        {celebrate ? <ConfettiCelebration visible={visible} speakPraise={false} /> : null}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(40, 30, 90, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    overflow: 'hidden',
  },
  rays: {
    position: 'absolute',
    alignSelf: 'center',
  },
  glow: {
    position: 'absolute',
    top: 0,
    alignSelf: 'center',
  },
  starRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    marginBottom: -10,
    zIndex: 2,
  },
  cardWrap: {
    width: '100%',
    marginTop: 28,
    paddingBottom: 9,
  },
  cardLip: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 9,
    bottom: 0,
    borderRadius: 34,
    backgroundColor: '#E2C9A4',
  },
  card: {
    backgroundColor: '#FFF6E8',
    borderRadius: 34,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    paddingTop: 52,
    paddingBottom: 20,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  art: {
    alignItems: 'center',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 22,
    lineHeight: 30,
    fontWeight: '900',
    color: clayInk.ink,
    textAlign: 'center',
    marginBottom: 12,
  },
  rewardRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
  rewardPill: {
    flex: 1,
    maxWidth: 150,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    alignSelf: 'stretch',
  },
  primary: {
    flex: 1,
  },
  ribbonRow: {
    position: 'absolute',
    top: -26,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  ribbonTail: {
    position: 'absolute',
    top: 18,
    width: 56,
    height: 44,
    backgroundColor: '#BE3A2A',
    borderRadius: 8,
  },
  ribbonTailLeft: {
    left: -10,
    transform: [{ skewY: '-8deg' }],
  },
  ribbonTailRight: {
    right: -10,
    transform: [{ skewY: '8deg' }],
  },
  ribbon: {
    minWidth: '78%',
    maxWidth: '92%',
    paddingHorizontal: 24,
    minHeight: 62,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: clayTones.coral.c,
    borderTopWidth: 2.5,
    borderTopColor: clayTones.coral.hi,
    borderBottomWidth: 7,
    borderBottomColor: '#B9362A',
  },
  ribbonText: {
    fontSize: 36,
    lineHeight: 46,
    fontWeight: '900',
    color: '#FFFFFF',
    textShadowColor: '#B9362A',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 1,
  },
});
