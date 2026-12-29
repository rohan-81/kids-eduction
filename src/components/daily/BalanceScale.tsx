import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { DailyVisual3D } from './DailyVisual3D';

interface BalanceScaleProps {
  left?: string;
  right?: string;
  /** Which pan sinks; null keeps the beam level (nothing given away before a hint). */
  tilt: 'left' | 'right' | null;
}

/** Glossy golden balance (34_daily_scale) with the two things being compared sitting on its pans. */
export const BalanceScale: React.FC<BalanceScaleProps> = ({ left, right, tilt }) => {
  const [h, setH] = useState(0);
  const w = h * 1.55;
  const k = h / 200;
  const dip = tilt === 'left' ? 16 : tilt === 'right' ? -16 : 0;
  const ly = 52 + dip;
  const ry = 52 - dip;
  const art = 74 * k;
  const pan = (x: number, y: number) => (
    <>
      <Path d={`M${x} ${y} L${x - 44} ${y + 74} M${x} ${y} L${x + 44} ${y + 74}`} stroke="#D99A2B" strokeWidth="3" strokeLinecap="round" />
      <Path d={`M${x - 52} ${y + 74} H${x + 52} Q${x + 46} ${y + 98} ${x} ${y + 98} Q${x - 46} ${y + 98} ${x - 52} ${y + 74} Z`} fill="url(#bsGold)" />
      <Ellipse cx={x} cy={y + 74} rx="52" ry="7" fill="#FFE29A" />
    </>
  );
  return (
    <View style={styles.fill} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      {h > 0 ? (
        <View style={{ width: w, height: h }}>
          <Svg width={w} height={h} viewBox="0 0 310 200">
            <Defs>
              <LinearGradient id="bsGold" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#FFD873" />
                <Stop offset="1" stopColor="#E08F1E" />
              </LinearGradient>
            </Defs>
            <Ellipse cx="155" cy="191" rx="66" ry="7" fill="#5A50C8" opacity="0.18" />
            <Rect x="148" y="44" width="14" height="134" rx="7" fill="url(#bsGold)" />
            <Path d="M104 190 Q104 170 155 170 Q206 170 206 190 Z" fill="url(#bsGold)" />
            <Path d={`M66 ${ly} L155 48 L244 ${ry}`} stroke="url(#bsGold)" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <Path d={`M68 ${ly - 3} L155 45 L242 ${ry - 3}`} stroke="#FFF0C2" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.8" />
            <Circle cx="155" cy="44" r="15" fill="url(#bsGold)" />
            <Circle cx="151" cy="39" r="5" fill="#FFF3CF" />
            {pan(66, ly)}
            {pan(244, ry)}
          </Svg>
          {left ? (
            <View style={[styles.item, { width: art, left: 66 * k - art / 2, top: (ly + 78) * k - art }]}>
              <DailyVisual3D visual={left} size={art} />
            </View>
          ) : null}
          {right ? (
            <View style={[styles.item, { width: art, left: 244 * k - art / 2, top: (ry + 78) * k - art }]}>
              <DailyVisual3D visual={right} size={art} />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  item: { position: 'absolute', alignItems: 'center' },
});
