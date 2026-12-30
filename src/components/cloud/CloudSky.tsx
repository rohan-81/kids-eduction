import React from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { cloudColors } from '../../theme/cloudTheme';
import { webStyle } from '../../utils/webStyle';

/** One small puffy cloud (rounded base + two bumps), white at 55%. */
const Puff: React.FC<{ x: number; y: number; w: number }> = ({ x, y, w }) => {
  const s = w / 70;
  return (
    <G opacity={0.55} transform={`translate(${x} ${y}) scale(${s})`}>
      <Rect x={0} y={16} width={70} height={26} rx={13} fill="#FFFFFF" />
      <Circle cx={29} cy={19} r={17} fill="#FFFFFF" />
      <Circle cx={50} cy={22} r={12} fill="#FFFFFF" />
    </G>
  );
};

/**
 * Cloud Glass sky: lavender 170deg gradient (#EEEBFD -> #E4E0FB -> #DAD5F7), two soft white
 * radial glows (top-left, bottom-right) and three small clouds. Static, drawn once.
 */
export const CloudSky = React.memo<{ id?: string; clouds?: boolean }>(({ id = 'cloudSky', clouds = true }) => {
  const { width, height } = useWindowDimensions();
  const gid = id.replace(/[^a-zA-Z0-9_]/g, '');
  const puffs = clouds ? (
    <>
      <Puff x={width * 0.66} y={height * 0.085} w={64} />
      <Puff x={-18} y={height * 0.46} w={58} />
      <Puff x={width * 0.78} y={height * 0.72} w={52} />
    </>
  ) : null;

  if (Platform.OS === 'web') {
    return (
      <View
        pointerEvents="none"
        style={[
          webStyle({
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: -1,
            willChange: 'transform',
            backgroundImage: [
              'radial-gradient(260px 200px at 50px 260px, rgba(255,255,255,0.75), rgba(255,255,255,0) 70%)',
              'radial-gradient(300px 240px at calc(100% - 30px) calc(100% - 290px), rgba(255,255,255,0.6), rgba(255,255,255,0) 70%)',
              `linear-gradient(170deg, ${cloudColors.bgTop} 0%, ${cloudColors.bgMid} 45%, ${cloudColors.bgBottom} 100%)`,
            ].join(', '),
          }),
        ]}
      >
        {clouds ? (
          <>
            <View style={{ position: 'absolute', left: '66%', top: '10%', width: 64, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.5)' }} />
            <View style={{ position: 'absolute', left: -16, top: '48%', width: 58, height: 22, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.48)' }} />
            <View style={{ position: 'absolute', left: '78%', top: '74%', width: 52, height: 20, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.45)' }} />
          </>
        ) : null}
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`${gid}_bg`} x1="0.41" y1="0" x2="0.59" y2="1">
            <Stop offset="0" stopColor={cloudColors.bgTop} />
            <Stop offset="0.45" stopColor={cloudColors.bgMid} />
            <Stop offset="1" stopColor={cloudColors.bgBottom} />
          </LinearGradient>
          <RadialGradient id={`${gid}_g1`} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.75} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${gid}_g2`} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.6} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${gid}_bg)`} />
        <Ellipse cx={50} cy={height * 0.3} rx={170} ry={130} fill={`url(#${gid}_g1)`} />
        <Ellipse cx={width + 30} cy={height * 0.66} rx={190} ry={150} fill={`url(#${gid}_g2)`} />
        {puffs}
      </Svg>
    </View>
  );
});
