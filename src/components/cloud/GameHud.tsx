import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { cloudColors, cloudShadow, cloudSizes } from '../../theme/cloudTheme';
import { CoinIcon } from './Badges';
import { CloudIcon } from './CloudIcon';
import { CloudText } from './CloudText';
import { CloudPressable } from './primitives';

/** White glass HUD pill (48). */
export const HudPill: React.FC<{ children?: React.ReactNode; style?: StyleProp<ViewStyle>; accessibilityLabel?: string }> = ({
  children,
  style,
  accessibilityLabel,
}) => (
  <View style={[styles.hud, style]} accessibilityLabel={accessibilityLabel}>
    {children}
  </View>
);

export type RoundState = 'done' | 'wrong' | 'current' | 'todo';

/** 10-segment round tracker: green = right, rose = wrong, navy = current, white = to do. */
export const RoundTracker: React.FC<{ rounds: readonly RoundState[]; style?: StyleProp<ViewStyle> }> = ({ rounds, style }) => (
  <View
    style={[styles.track, style]}
    accessibilityRole="progressbar"
    accessibilityValue={{ min: 0, max: rounds.length, now: rounds.filter((r) => r === 'done' || r === 'wrong').length }}
  >
    {rounds.map((r, i) => (
      <View
        key={i}
        style={[
          styles.seg,
          r === 'done' && { backgroundColor: cloudColors.success },
          r === 'wrong' && { backgroundColor: cloudColors.heart },
          r === 'current' && { backgroundColor: cloudColors.navy },
        ]}
      />
    ))}
  </View>
);

export interface GameHudProps {
  /** Lives left / max (hearts). Omit to hide. */
  hearts?: { left: number; max: number };
  coins?: number;
  onPause?: () => void;
  pauseLabel?: string;
  /** Optional tracker under the HUD row. */
  rounds?: readonly RoundState[];
  /** Extra centre content instead of hearts. */
  center?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** 05_game top bar: pause (round glass), hearts pill, coins pill, optional 10-segment tracker. */
export const GameHud: React.FC<GameHudProps> = ({ hearts, coins, onPause, pauseLabel = 'Pause', rounds, center, style }) => (
  <View style={[styles.wrap, style]}>
    <View style={styles.row}>
      {onPause ? (
        <CloudPressable onPress={onPause} accessibilityRole="button" accessibilityLabel={pauseLabel} hitSlop={6} style={styles.pause}>
          <CloudIcon name="pause" size={20} color={cloudColors.navy} />
        </CloudPressable>
      ) : (
        <View style={styles.spacer} />
      )}
      {center ??
        (hearts ? (
          <HudPill accessibilityLabel={`${hearts.left} / ${hearts.max}`}>
            {Array.from({ length: hearts.max }, (_, i) => (
              <CloudIcon
                key={i}
                name="heart"
                size={20}
                color={i < hearts.left ? cloudColors.heart : '#E3E0F7'}
                filled
              />
            ))}
          </HudPill>
        ) : (
          <View />
        ))}
      {typeof coins === 'number' ? (
        <HudPill style={styles.coinPill} accessibilityLabel={`${coins}`}>
          <CoinIcon size={28} />
          <CloudText variant="number" lang="en">
            {String(coins)}
          </CloudText>
        </HudPill>
      ) : (
        <View style={styles.spacer} />
      )}
    </View>
    {rounds?.length ? <RoundTracker rounds={rounds} /> : null}
  </View>
);

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  hud: {
    height: cloudSizes.hud,
    borderRadius: cloudSizes.hud / 2,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: cloudColors.glassStrong,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  coinPill: { paddingLeft: 8 },
  pause: {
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
  spacer: { width: cloudSizes.roundButton },
  track: { flexDirection: 'row', gap: 6 },
  seg: { flex: 1, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF' },
});
