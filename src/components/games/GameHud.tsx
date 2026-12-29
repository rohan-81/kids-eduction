import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CloudIcon, CoinIcon, CloudPressable } from '../cloud';
import { cloudColors, cloudFont, cloudShadow, cloudSizes } from '../../theme/cloudTheme';
import { useCloudStyles } from './useCloudStyles';

export interface GameHudProps {
  /** Close (X) button: leaves the game. */
  onClose: () => void;
  closeLabel: string;
  /** Game name, shown small above the progress bar. */
  title: string;
  /** Hearts left; omit (with maxLives) for games without lives. */
  lives?: number;
  maxLives?: number;
  /** Shown in the left pill when the game has no lives (e.g. a gamepad / clock). */
  leftIcon?: React.ReactNode;
  /** Pre-formatted coin count (localised digits); omit to hide the coin pill. */
  coins?: string;
  /** Pre-formatted score (localised digits); omit to hide. */
  score?: string;
  /** Extra pill on the right (e.g. timer). */
  rightExtra?: React.ReactNode;
  /** "3 / 10" style counter shown next to the title. */
  counter?: string;
  /** 0..1 */
  progress: number;
  progressTone?: 'green' | 'orange' | 'sky' | 'purple' | 'pink';
  /** Draw the round tracker as N segments (05_game) instead of a smooth bar (N <= 14). */
  segments?: number;
}

/**
 * P3 Cloud Glass game HUD (05_game): round glass close button, hearts pill, coin pill,
 * then a small "game · 3 / 10" caption and a 10-segment round tracker
 * (green = done, navy = current, white = to do). Static: no idle motion.
 */
export const GameHud: React.FC<GameHudProps> = ({
  onClose,
  closeLabel,
  title,
  lives,
  maxLives,
  leftIcon,
  coins,
  score,
  rightExtra,
  counter,
  progress,
  segments,
}) => {
  const styles = useCloudStyles(baseStyles);
  const hasLives = typeof lives === 'number' && typeof maxLives === 'number' && maxLives > 0;
  const p = Math.max(0, Math.min(1, progress || 0));
  const segs = segments && segments > 1 && segments <= 14 ? segments : 0;
  const doneSegs = Math.round(p * segs);
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <CloudPressable onPress={onClose} accessibilityRole="button" accessibilityLabel={closeLabel} hitSlop={6} style={styles.round}>
          <CloudIcon name="close" size={20} color={cloudColors.navy} />
        </CloudPressable>
        <View style={styles.middle}>
          {hasLives ? (
            <View style={styles.pill} accessibilityLabel={`${lives} / ${maxLives}`}>
              {Array.from({ length: maxLives as number }, (_, i) => (
                <CloudIcon
                  key={i}
                  name="heart"
                  size={(maxLives as number) > 4 ? 17 : 20}
                  color={i < (lives as number) ? cloudColors.heart : '#E3E0F7'}
                  filled
                />
              ))}
            </View>
          ) : leftIcon ? (
            <View style={styles.pill}>{leftIcon}</View>
          ) : null}
        </View>
        {rightExtra}
        {score !== undefined ? (
          <View style={[styles.pill, styles.statPill]} accessibilityLabel={score}>
            <View style={styles.starDot}>
              <CloudIcon name="star" size={16} color={cloudColors.gold} filled />
            </View>
            <Text style={styles.num} numberOfLines={1}>
              {score}
            </Text>
          </View>
        ) : null}
        {coins !== undefined ? (
          <View style={[styles.pill, styles.statPill]} accessibilityLabel={coins}>
            <CoinIcon size={28} />
            <Text style={styles.num} numberOfLines={1}>
              {coins}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.titleRow}>
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        {counter ? (
          <Text style={styles.counterText} numberOfLines={1}>
            {counter}
          </Text>
        ) : null}
      </View>
      {segs ? (
        <View style={styles.segRow} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: segs, now: doneSegs }}>
          {Array.from({ length: segs }, (_, i) => (
            <View
              key={i}
              style={[styles.seg, i < doneSegs && styles.segDone, i === doneSegs && p < 1 && styles.segCurrent]}
            />
          ))}
        </View>
      ) : (
        <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }}>
          <View style={[styles.fill, { width: `${Math.max(p > 0 ? 6 : 0, p * 100)}%` }]} />
        </View>
      )}
    </View>
  );
};

const baseStyles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 620, alignSelf: 'center', gap: 10, marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  round: {
    width: cloudSizes.roundButton,
    height: cloudSizes.roundButton,
    borderRadius: cloudSizes.roundButton / 2,
    backgroundColor: cloudColors.glassStrong,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.small,
  },
  middle: { flex: 1, alignItems: 'center' },
  pill: {
    height: cloudSizes.hud,
    borderRadius: cloudSizes.hud / 2,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: cloudColors.glassStrong,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  statPill: { paddingLeft: 8, paddingRight: 14, gap: 7 },
  starDot: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFF3CC', alignItems: 'center', justifyContent: 'center' },
  num: { ...cloudFont('extrabold'), fontSize: 17, lineHeight: 22, color: cloudColors.navy },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  title: { ...cloudFont('bold'), flex: 1, fontSize: 15, lineHeight: 20, color: cloudColors.grey },
  counterText: { ...cloudFont('extrabold'), fontSize: 15, lineHeight: 20, color: cloudColors.navy },
  segRow: { flexDirection: 'row', gap: 6 },
  seg: { flex: 1, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF' },
  segDone: { backgroundColor: cloudColors.success },
  segCurrent: { backgroundColor: cloudColors.navy },
  track: { height: 10, borderRadius: 5, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5, backgroundColor: cloudColors.indigo },
});
