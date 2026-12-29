import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ClayBlock } from '../clay/ClayBlock';
import { ClayHeartRow } from '../clay/ClayHeartRow';
import { ClayIconButton } from '../clay/ClayIconButton';
import { ClayProgressBar } from '../clay/ClayProgressBar';
import { ClayStatPill } from '../clay/ClayStatPill';
import { Glyph } from '../fun/KidIcons';
import { GoldCoinIcon } from '../common/GoldCoinIcon';
import { StarArt } from '../art3d/Art3D';
import { clayInk, clayTones } from '../../theme/clayTheme';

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
}

/**
 * A2 clay game HUD (mockup A2_game): round white close button, hearts pill, coin + star pills,
 * then the game name / counter and a chunky green progress bar. Static: no idle motion.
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
  progressTone = 'green',
}) => {
  const hasLives = typeof lives === 'number' && typeof maxLives === 'number' && maxLives > 0;
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <ClayIconButton
          tone="white"
          size={46}
          accessibilityLabel={closeLabel}
          onPress={onClose}
          icon={<Glyph name="close" size={22} color={clayInk.ink} strokeWidth={3.6} />}
        />
        {hasLives || leftIcon ? (
          <ClayBlock tone="white" radius={18} lip={5} faceStyle={styles.livesFace}>
            {hasLives ? <ClayHeartRow filled={Math.max(0, lives as number)} total={maxLives as number} size={maxLives! > 4 ? 22 : 26} /> : leftIcon}
          </ClayBlock>
        ) : null}
        <View style={styles.spacer} />
        {rightExtra}
        {coins !== undefined ? (
          <ClayStatPill tone="white" icon={<GoldCoinIcon size={22} />} value={coins} style={styles.pill} />
        ) : null}
        {score !== undefined ? (
          <ClayStatPill
            tone="button"
            icon={<StarArt size={24} />}
            value={score}
            color={clayTones.button.ink}
            style={styles.pill}
          />
        ) : null}
      </View>
      <View style={styles.titleRow}>
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        {counter ? (
          <View style={styles.counter}>
            <Text style={styles.counterText} numberOfLines={1}>
              {counter}
            </Text>
          </View>
        ) : null}
      </View>
      <ClayProgressBar progress={progress} tone={progressTone} height={16} trackColor="#FFFFFF" />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 620, alignSelf: 'center', gap: 8, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  livesFace: { minHeight: 46, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  spacer: { flex: 1 },
  pill: { minWidth: 72 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, marginTop: 2 },
  title: { flex: 1, fontSize: 17, lineHeight: 24, fontWeight: '900', color: clayInk.ink },
  counter: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderBottomWidth: 3,
    borderBottomColor: clayTones.white.d,
  },
  counterText: { fontSize: 15, lineHeight: 21, fontWeight: '900', color: clayInk.sub },
});
