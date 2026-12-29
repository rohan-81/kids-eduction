import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { cloudColors, cloudMotion, cloudTints, type CloudTint } from '../../theme/cloudTheme';
import { ConfettiCelebration } from '../common/ConfettiCelebration';
import { CoinIcon } from './Badges';
import { GhostButton, PeachButton } from './CloudButtons';
import { CloudIcon } from './CloudIcon';
import { CloudText } from './CloudText';
import { GlassModal } from './GlassModal';
import { GradientFill } from './primitives';

export interface RewardTile {
  label: string;
  value: string;
  /** Art node (coin, star, sticker image). */
  art?: React.ReactNode;
  tint?: Exclude<CloudTint, 'glass'>;
}

export interface RewardPopupProps {
  visible: boolean;
  /** Celebration word shown in the sun highlight block, e.g. "શાબાશ!". */
  title: string;
  subtitle?: string;
  /** Second, softer line (e.g. kid's name). */
  note?: string;
  /** Trophy / medal art overlapping the top edge. */
  art?: React.ReactNode;
  /** Up to 3 result tiles (coins, stars, sticker). */
  tiles?: RewardTile[];
  primary?: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
  onClose?: () => void;
  /** Fire confetti behind the popup (default true). */
  confetti?: boolean;
  testID?: string;
}

/** 06_reward: dim + confetti, trophy over the top edge, sun-block title, result tiles, Play again / Next. */
export const RewardPopup: React.FC<RewardPopupProps> = ({
  visible,
  title,
  subtitle,
  note,
  art,
  tiles = [],
  primary,
  secondary,
  onClose,
  confetti = true,
  testID,
}) => {
  const reduceMotion = useReduceMotion();
  const tileAnims = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    if (!visible) {
      tileAnims.forEach((a) => a.setValue(0));
      return;
    }
    if (reduceMotion) {
      tileAnims.forEach((a) => a.setValue(1));
      return;
    }
    Animated.stagger(
      150,
      tileAnims.map((a) =>
        Animated.spring(a, { toValue: 1, damping: 12, stiffness: 200, useNativeDriver: cloudMotion.native, delay: 220 }),
      ),
    ).start();
  }, [visible, reduceMotion, tileAnims]);

  return (
    <GlassModal
      visible={visible}
      onClose={onClose}
      showClose={false}
      art={art}
      artSize={132}
      testID={testID}
      overlay={confetti ? <ConfettiCelebration visible={visible} speakPraise={false} /> : null}
    >
      <View style={styles.titleRow}>
        <CloudIcon name="star" size={30} color={cloudColors.gold} />
        <View style={styles.titleBlock}>
          <CloudText variant="h1" align="center" accessibilityRole="header">
            {title}
          </CloudText>
        </View>
        <CloudIcon name="star" size={30} color={cloudColors.gold} />
      </View>
      {subtitle ? (
        <CloudText variant="body" align="center">
          {subtitle}
        </CloudText>
      ) : null}
      {note ? (
        <CloudText variant="bodyStrong" align="center" style={styles.note}>
          {note}
        </CloudText>
      ) : null}
      {tiles.length ? (
        <View style={styles.tiles}>
          {tiles.slice(0, 3).map((t, i) => {
            const tint = t.tint ?? (i === 0 ? 'sun' : i === 1 ? 'lav' : 'mint');
            const a = tileAnims[i];
            return (
              <Animated.View
                key={`${t.label}-${i}`}
                style={[
                  styles.tile,
                  { opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] },
                ]}
              >
                <GradientFill colors={cloudTints[tint]} angle={160} radius={22} />
                {t.art ?? <CoinIcon />}
                <CloudText variant="h3" size={18} weight="extrabold" align="center" numberOfLines={1} adjustsFontSizeToFit>
                  {t.value}
                </CloudText>
                <CloudText variant="small" align="center" numberOfLines={1}>
                  {t.label}
                </CloudText>
              </Animated.View>
            );
          })}
        </View>
      ) : null}
      {primary || secondary ? (
        <View style={styles.actions}>
          {secondary ? (
            <View style={styles.action}>
              <GhostButton label={secondary.label} onPress={secondary.onPress} icon="refresh" fullWidth />
            </View>
          ) : null}
          {primary ? (
            <View style={styles.action}>
              <PeachButton label={primary.label} onPress={primary.onPress} trailingIcon="arrowRight" fullWidth />
            </View>
          ) : null}
        </View>
      ) : null}
    </GlassModal>
  );
};

/** Pop-in "+10" chip that flies up (correct answer feedback). */
export const PlusChip: React.FC<{ value: string; visible: boolean }> = ({ value, visible }) => {
  const reduceMotion = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible) return;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: reduceMotion ? 200 : 900, easing: Easing.out(Easing.cubic), useNativeDriver: cloudMotion.native }).start();
  }, [visible, v, reduceMotion]);
  if (!visible) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.plus,
        {
          opacity: v.interpolate({ inputRange: [0, 0.15, 0.8, 1], outputRange: [0, 1, 1, 0] }),
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, reduceMotion ? 0 : -40] }) }],
        },
      ]}
    >
      <CloudText variant="number" color={cloudColors.white} lang="en">
        {value}
      </CloudText>
      <CoinIcon size={20} />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  titleBlock: {
    backgroundColor: '#FFE08A',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingBottom: 2,
    transform: [{ rotate: '-2deg' }],
    flexShrink: 1,
  },
  note: { marginTop: -6 },
  tiles: { flexDirection: 'row', gap: 10, marginTop: 6 },
  tile: {
    flex: 1,
    minHeight: 112,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 12,
    paddingHorizontal: 6,
  },
  actions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  action: { flex: 1 },
  plus: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 17,
    backgroundColor: cloudColors.success,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});
