import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';

export interface GameHillsProps {
  /** Hill band height in dp. */
  height?: number;
}

/**
 * Soft green clay hills along the bottom of a game screen (mockup A2_game). Pure decoration:
 * one static SVG, no touches, drawn behind the play area.
 */
export const GameHills: React.FC<GameHillsProps> = React.memo(({ height = 150 }) => (
  <View pointerEvents="none" style={[styles.wrap, { height }]}>
    <Svg width="100%" height="100%" viewBox="0 0 412 150" preserveAspectRatio="none">
      <Path d="M0 64 C 90 26, 210 28, 300 54 C 350 68, 390 62, 412 52 L 412 150 L 0 150 Z" fill="#B8EBA4" />
      <Path d="M0 64 C 90 26, 210 28, 300 54 C 350 68, 390 62, 412 52 L 412 60 C 390 70, 350 76, 300 62 C 210 36, 90 34, 0 72 Z" fill="#D4F5C6" />
      <Path d="M170 150 C 200 96, 300 72, 412 84 L 412 150 Z" fill="#8EDC78" />
      <Path d="M170 150 C 200 96, 300 72, 412 84 L 412 92 C 300 80, 210 102, 182 150 Z" fill="#A9E796" />
      <Ellipse cx="70" cy="104" rx="26" ry="5" fill="#A2E28C" opacity={0.7} />
      <Ellipse cx="330" cy="122" rx="30" ry="6" fill="#7BCF63" opacity={0.6} />
    </Svg>
  </View>
));

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
