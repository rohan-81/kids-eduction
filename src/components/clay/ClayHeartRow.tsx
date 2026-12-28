import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';

export interface ClayHeartRowProps {
  /** Hearts still full. */
  filled: number;
  total: number;
  size?: number;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** Row of glossy clay hearts (lives in games): full red hearts, then empty lilac ones. */
export const ClayHeartRow: React.FC<ClayHeartRowProps> = React.memo(({ filled, total, size = 28, accessibilityLabel, style }) => (
  <View style={[styles.row, style]} accessibilityRole="text" accessibilityLabel={accessibilityLabel ?? `${filled}/${total}`}>
    {Array.from({ length: Math.max(0, total) }, (_, i) => {
      const on = i < filled;
      return (
        <Svg key={i} width={size} height={size * 0.92} viewBox="0 0 24 22">
          <Path d="M12 21C5 15 1 11 1 6.5A5.5 5.5 0 0 1 12 4a5.5 5.5 0 0 1 11 2.5C23 11 19 15 12 21z" fill={on ? '#FF5468' : '#E1DDEE'} />
          {on ? <Ellipse cx="7" cy="6.5" rx="2.6" ry="1.6" fill="#FFFFFF" opacity={0.7} /> : null}
        </Svg>
      );
    })}
  </View>
));

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
