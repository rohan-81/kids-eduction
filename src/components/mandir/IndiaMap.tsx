import React from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { indiaPath } from '../../data/mandir/india';
import { JYOTIRLINGAS, type TempleId } from '../../data/mandir';
import { cloudColors, cloudShadow } from '../../theme/cloudTheme';
import { webStyle } from '../../utils/webStyle';
import { CloudText, GradientFill } from '../cloud';
import { useSanskritLang } from '../sanskrit/kit';

const W = 366;
const H = 420;
const x = (lon: number) => 30 + (lon - 68) * 11.31;
const y = (lat: number) => 26 + (37.1 - lat) * 12.2;
const LAND = indiaPath(x, y);
const DEPTH = [10, 8, 6, 4, 2];
const DEEP_BLUE = '#5B57CC';
const ORANGE = '#F07B3F';

/** Label corner and the point where its line ends, in map units (366 x 420). */
const LABELS: Partial<Record<TempleId, { left: number; top: number; end: readonly [number, number] }>> = {
  somnath: { left: 6, top: 250, end: [57, 253] },
  mallikarjun: { left: 240, top: 308, end: [244, 322] },
  mahakal: { left: 6, top: 122, end: [100, 138] },
  omkar: { left: 240, top: 200, end: [244, 214] },
  kedar: { left: 206, top: 68, end: [210, 82] },
  bhima: { left: 6, top: 284, end: [84, 288] },
  kashi: { left: 204, top: 106, end: [222, 131] },
  trimbak: { left: 240, top: 272, end: [244, 286] },
  vaidya: { left: 240, top: 144, end: [258, 169] },
  nagesh: { left: 6, top: 168, end: [42, 193] },
  ramesh: { left: 222, top: 358, end: [226, 372] },
  grish: { left: 240, top: 236, end: [244, 250] },
};

interface MapProps {
  selected: TempleId;
  seen: ReadonlySet<string>;
  onSelect: (id: TempleId) => void;
}

/** Raised map of India with a numbered label for each jyotirlinga. */
export const JyotirlingaMap: React.FC<MapProps> = ({ selected, seen, onSelect }) => {
  const { language, tr, n } = useSanskritLang();
  // English names are the widest, so the right-hand labels start a little earlier.
  const latin = language === 'en';
  const shift = (left: number) => (latin && left >= 200 ? -18 : 0);
  const width = Math.min(useWindowDimensions().width - 24, 460);
  const s = width / W;
  const toneOf = (id: TempleId) => (id === selected ? ORANGE : seen.has(`temple:${id}`) ? cloudColors.success : DEEP_BLUE);
  return (
    <View style={[styles.sea, { width, height: H * s }]}>
      <GradientFill colors={['#E4F1FF', '#B9DBFF']} angle={165} radius={32} />
      <Svg width={width} height={H * s} viewBox={`0 0 ${W} ${H}`} fill="none" style={styles.land}>
        <Defs>
          <LinearGradient id="mandirLand" x1="0" y1="0" x2="0.3" y2="1">
            <Stop offset="0" stopColor="#FFF6DC" />
            <Stop offset="0.5" stopColor="#FFE7B4" />
            <Stop offset="1" stopColor="#FFD48F" />
          </LinearGradient>
        </Defs>
        <Path d={LAND} transform="translate(3 16)" fill="#3C5FB8" opacity={0.18} />
        {DEPTH.map((d) => (
          <Path key={d} d={LAND} transform={`translate(0 ${d})`} fill={d > 7 ? '#C98A4E' : '#DDA362'} />
        ))}
        <Path d={LAND} fill="url(#mandirLand)" stroke="#FFFFFF" strokeWidth={1.8} strokeLinejoin="round" />
        <G fill="#F3BE74">
          <Circle cx={x(92.8)} cy={y(12.6)} r={2.6} />
          <Circle cx={x(92.7)} cy={y(11.6)} r={2.2} />
          <Circle cx={x(93.7)} cy={y(7.2)} r={2.2} />
          <Circle cx={x(72.6)} cy={y(11)} r={1.8} />
          <Circle cx={x(73)} cy={y(10)} r={1.8} />
        </G>
        {JYOTIRLINGAS.map((t) => {
          const l = LABELS[t.id];
          return t.at && l ? (
            <Path key={t.id} d={`M${x(t.at.lon)} ${y(t.at.lat)}L${l.end[0] + shift(l.left)} ${l.end[1]}`} stroke={cloudColors.navy} strokeOpacity={0.45} strokeWidth={1.6} />
          ) : null;
        })}
        {JYOTIRLINGAS.map((t) =>
          t.at ? (
            <G key={t.id}>
              {t.id === selected ? <Circle cx={x(t.at.lon)} cy={y(t.at.lat)} r={11} fill={ORANGE} opacity={0.28} /> : null}
              <Circle cx={x(t.at.lon)} cy={y(t.at.lat)} r={t.id === selected ? 6 : 4.8} fill={toneOf(t.id)} stroke="#FFFFFF" strokeWidth={1.8} />
            </G>
          ) : null,
        )}
      </Svg>
      {JYOTIRLINGAS.map((t, i) => {
        const l = LABELS[t.id];
        if (!l) return null;
        const on = t.id === selected;
        return (
          <Pressable
            key={t.id}
            onPress={() => onSelect(t.id)}
            hitSlop={{ top: 4, bottom: 4, left: 6, right: 6 }}
            accessibilityRole="button"
            accessibilityLabel={`${n(i + 1)}. ${tr(t.name)}`}
            accessibilityState={{ selected: on }}
            style={[styles.label, { left: (l.left + shift(l.left)) * s, top: l.top * s, maxWidth: (W - l.left - shift(l.left) - 4) * s }, on && styles.labelOn, webStyle({ cursor: 'pointer' })]}
          >
            <View style={[styles.num, { backgroundColor: on ? cloudColors.navy : toneOf(t.id) }]}>
              <CloudText variant="number" size={11} color={cloudColors.white} align="center">
                {n(i + 1)}
              </CloudText>
            </View>
            <CloudText variant="small" size={latin ? 11 : 12} weight="bold" color={cloudColors.navy} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.shrink}>
              {tr(t.name)}
            </CloudText>
          </Pressable>
        );
      })}
    </View>
  );
};

const mx = (lon: number) => 6 + (lon - 68) * 2.62;
const my = (lat: number) => 4 + (37.1 - lat) * 2.82;
const MINI = indiaPath(mx, my);

/** Small map with one marked point, for the quiz options. */
export const IndiaMini: React.FC<{ lat: number; lon: number; height?: number }> = React.memo(({ lat, lon, height = 92 }) => (
  <Svg width={(height * 88) / 92} height={height} viewBox="0 0 88 92">
    <Path d={MINI} transform="translate(0 4)" fill="#D39A5A" />
    <Path d={MINI} transform="translate(0 2)" fill="#D39A5A" />
    <Path d={MINI} fill="#FFE9BC" stroke="#FFFFFF" />
    <Circle cx={mx(lon)} cy={my(lat)} r={8} fill={ORANGE} opacity={0.25} />
    <Circle cx={mx(lon)} cy={my(lat)} r={4.6} fill={ORANGE} stroke="#FFFFFF" strokeWidth={1.6} />
  </Svg>
));
IndiaMini.displayName = 'IndiaMini';

const styles = StyleSheet.create({
  sea: { alignSelf: 'center', borderRadius: 32, borderWidth: 1.5, borderColor: cloudColors.white, overflow: 'hidden', ...cloudShadow.card },
  land: { position: 'absolute', left: 0, top: 0 },
  label: { position: 'absolute', height: 28, borderRadius: 14, paddingLeft: 4, paddingRight: 9, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: cloudColors.white, ...cloudShadow.small },
  labelOn: { backgroundColor: cloudColors.peachTop },
  num: { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  shrink: { flexShrink: 1 },
});
