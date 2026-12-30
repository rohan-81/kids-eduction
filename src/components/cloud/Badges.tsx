import React from 'react';
import { StyleSheet, View, Platform, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { cloudColors, cloudHighlight, cloudShadow, cloudSizes, type CloudHighlight } from '../../theme/cloudTheme';
import { CloudIcon } from './CloudIcon';
import { CloudText, scriptOf } from './CloudText';
import { CloudPressable } from './primitives';

/* ------------------------------ ProgressRing ------------------------------ */

export interface ProgressRingProps {
  value: number;
  total: number;
  size?: number;
  stroke?: number;
  /** 'peach' (default) or 'green' (done). */
  tone?: 'peach' | 'green' | 'indigo';
  /** Override the centre text (default "value/total"). */
  label?: string;
  style?: StyleProp<ViewStyle>;
}

/** 54px ring badge labelled "2/5". */
export const ProgressRing = React.memo<ProgressRingProps>(
  ({ value, total, size = cloudSizes.ring, stroke = 6, tone = 'peach', label, style }) => {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const pct = total > 0 ? Math.max(0, Math.min(1, value / total)) : 0;
    const color = tone === 'green' ? cloudColors.success : tone === 'indigo' ? cloudColors.indigo : cloudColors.peach;
    return (
      <View
        style={[{ width: size, height: size }, style]}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: total, now: value }}
      >
        <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={cloudColors.track} strokeWidth={stroke} fill="rgba(255,255,255,0.65)" />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={c * (1 - pct)}
          />
        </Svg>
        <View style={[StyleSheet.absoluteFill, styles.center, styles.ringLabelPad]}>
          <CloudText
            variant="number"
            weight="bold"
            size={12}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.72}
            style={styles.ringLabelText}
          >
            {label ?? `${value}/${total}`}
          </CloudText>
        </View>
      </View>
    );
  },
);

/* ------------------------------ CategoryBubble ------------------------------ */

export interface CategoryBubbleProps {
  label: string;
  /** 3D art node (an <Image> sized ~54) */
  art: React.ReactNode;
  onPress?: () => void;
  selected?: boolean;
  size?: number;
  accessibilityLabel?: string;
  testID?: string;
}

/** 72px white circle holding 3D art + 14px label underneath. */
export const CategoryBubble: React.FC<CategoryBubbleProps> = ({
  label,
  art,
  onPress,
  selected,
  size = cloudSizes.bubble,
  accessibilityLabel,
  testID,
}) => (
  <CloudPressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel ?? label}
    accessibilityState={{ selected: !!selected }}
    testID={testID}
    style={[styles.bubbleWrap, { width: size + 6 }]}
  >
    <View
      style={[
        styles.bubble,
        { width: size, height: size, borderRadius: size / 2 },
        selected && { borderColor: cloudColors.peach },
        cloudShadow.small,
      ]}
    >
      {art}
    </View>
    <CloudText variant="bodyStrong" size={14} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
      {label}
    </CloudText>
  </CloudPressable>
);

/* ------------------------------ HighlightHeadline ------------------------------ */

export interface HighlightHeadlineProps {
  /** Text before the highlighted word. */
  before?: string;
  /** The word that sits in the tilted colour block. */
  highlight: string;
  after?: string;
  color?: CloudHighlight;
  size?: 'h1' | 'h2';
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  numberOfLines?: number;
}

/** One Text per word: Android can mis-measure a multi-word Text in a row and drop its last word. */
const words = (s?: string) => (s ?? '').split(/\s+/).filter(Boolean);

/** H1 with one word in a tilted (-2deg) peach / lav / mint / sun block. */
export const HighlightHeadline: React.FC<HighlightHeadlineProps> = ({
  before,
  highlight,
  after,
  color = 'peach',
  size = 'h1',
  style,
  textStyle,
}) => {
  const lang = scriptOf(`${before ?? ''}${highlight}${after ?? ''}`);
  return (
    <View style={[styles.hlRow, style]} accessibilityRole="header" accessibilityLabel={`${before ?? ''}${highlight}${after ?? ''}`.trim()}>
      {words(before).map((w, i) => (
        <CloudText key={`b${i}`} variant={size} lang={lang} style={textStyle} numberOfLines={1} ellipsizeMode="clip">
          {w}
        </CloudText>
      ))}
      <View style={[styles.hlBlock, { backgroundColor: cloudHighlight[color] }]}>
        <CloudText variant={size} lang={lang} style={textStyle} numberOfLines={1} ellipsizeMode="clip">
          {highlight}
        </CloudText>
      </View>
      {words(after).map((w, i) => (
        <CloudText key={`a${i}`} variant={size} lang={lang} style={textStyle} numberOfLines={1} ellipsizeMode="clip">
          {w}
        </CloudText>
      ))}
    </View>
  );
};

/* ------------------------------ Coin / StatPill ------------------------------ */

/** Glossy CSS-style gold coin (until the 3D coin art exists). */
export const CoinIcon = React.memo<{ size?: number }>(({ size = 28 }) => (
  <View style={{ width: size, height: size }}>
    <Svg width={size} height={size} viewBox="0 0 28 28">
      <Defs>
        <RadialGradient id="cloudCoin" cx="35%" cy="30%" r="75%">
          <Stop offset="0" stopColor="#FFE9A3" />
          <Stop offset="0.45" stopColor="#FFC93D" />
          <Stop offset="1" stopColor="#F0A01C" />
        </RadialGradient>
      </Defs>
      <Circle cx={14} cy={14} r={13} fill="url(#cloudCoin)" />
      <Circle cx={14} cy={14} r={11} stroke="rgba(255,255,255,0.4)" strokeWidth={2} fill="none" />
    </Svg>
    <View style={[StyleSheet.absoluteFill, styles.center]}>
      <CloudIcon name="star" size={size * 0.46} color={cloudColors.goldInk} strokeWidth={1.5} />
    </View>
  </View>
));

export interface StatPillProps {
  kind?: 'coin' | 'star' | 'heart' | 'custom';
  value: number | string;
  icon?: React.ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** White glass pill (40) with a coin / star / heart and a number. */
export const StatPill: React.FC<StatPillProps> = ({ kind = 'coin', value, icon, onPress, accessibilityLabel, style }) => {
  const lead =
    icon ??
    (kind === 'coin' ? (
      <CoinIcon size={28} />
    ) : kind === 'star' ? (
      <View style={[styles.statIcon, { backgroundColor: '#FFF3CC' }]}>
        <CloudIcon name="star" size={18} color={cloudColors.gold} />
      </View>
    ) : kind === 'heart' ? (
      <View style={[styles.statIcon, { backgroundColor: '#FFE1E7' }]}>
        <CloudIcon name="heart" size={17} color={cloudColors.heart} />
      </View>
    ) : null);
  return (
    <CloudPressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={accessibilityLabel ?? `${value} ${kind === 'custom' ? '' : kind}`.trim()}
      style={[styles.pill, style]}
    >
      {lead}
      <CloudText variant="number">
        {String(value)}
      </CloudText>
    </CloudPressable>
  );
};

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  ringLabelPad: { paddingHorizontal: 7 },
  ringLabelText: { letterSpacing: 0.4, textAlign: 'center' },
  bubbleWrap: { alignItems: 'center', gap: 8 },
  bubble: {
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  hlRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Platform.OS === 'android' ? 4 : 8, rowGap: 2 },
  hlBlock: {
    paddingHorizontal: 11,
    // The line height already leaves room for matras; pull the block in a little so it hugs the word.
    marginVertical: -2,
    borderRadius: 12,
    transform: [{ rotate: '-2deg' }],
  },
  pill: {
    height: cloudSizes.statPill,
    minHeight: cloudSizes.statPill,
    paddingLeft: 6,
    paddingRight: 14,
    borderRadius: cloudSizes.statPill / 2,
    backgroundColor: cloudColors.glassStrong,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    ...cloudShadow.small,
  },
  statIcon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
