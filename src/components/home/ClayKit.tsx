import React from 'react';
import { StyleProp, StyleSheet, TextStyle, View, ViewStyle } from 'react-native';
import { ScriptText as Text } from './ScriptText';
import { clayInk, type ClayTone, type ClayToneName } from '../../theme/clayTheme';
import { cloudColors, cloudFont, cloudTints, type CloudTint } from '../../theme/cloudTheme';
import { CloudEntrance, CloudIcon, GlassCard, GradientFill } from '../cloud';

/**
 * Account / reward / parent / settings screens: a few composed pieces so every screen shares
 * the same panels, rows, round icons and inputs. The names stay "Clay" for compatibility, but
 * everything now renders in the P3 Cloud Glass look (frosted glass, pastel tints, navy ink).
 */

/** Warm cream panel (reward card / big panels) -> plain frosted glass. */
export const clayCream: ClayTone = { c: '#FFFBF4', hi: '#FFFFFF', lo: '#FFF2DF', d: '#EAD6B8', ink: clayInk.ink };
/** Soft white panel for secondary panels -> plain frosted glass. */
export const clayCloud: ClayTone = { c: '#FFFFFF', hi: '#FFFFFF', lo: '#F8F4FF', d: '#E4D9F3', ink: clayInk.ink };
/** Golden glow for earned rewards -> sun tint. */
export const clayGold: ClayTone = { c: '#FFD24A', hi: '#FFE68C', lo: '#FFC42E', d: '#D99A00', ink: '#6B3300' };

export type KitTone = ClayToneName | ClayTone;

const NAMED_TINT: Record<ClayToneName, CloudTint> = {
  orange: 'peach',
  pink: 'rose',
  sky: 'blue',
  green: 'mint',
  purple: 'lav',
  teal: 'mint',
  yellow: 'sun',
  coral: 'rose',
  button: 'sun',
  white: 'glass',
};

/** Map an old clay tone to its Cloud Glass tint. */
export function kitTint(tone?: KitTone): CloudTint {
  if (!tone) return 'glass';
  if (typeof tone === 'string') return NAMED_TINT[tone] ?? 'glass';
  if (tone === clayGold) return 'sun';
  return 'glass';
}

interface PanelProps {
  tone?: KitTone;
  index?: number;
  radius?: number;
  lip?: number;
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
  onPress?: () => void;
  testID?: string;
  accessibilityLabel?: string;
  children?: React.ReactNode;
}

/** Big frosted glass panel (one soft shadow), with optional staggered entrance. */
export const ClayPanel: React.FC<PanelProps> = ({
  tone = clayCloud,
  index,
  radius = 28,
  style,
  faceStyle,
  onPress,
  testID,
  accessibilityLabel,
  children,
}) => {
  const card = (
    <GlassCard
      tint={kitTint(tone)}
      radius={radius}
      padding={0}
      onPress={onPress}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      containerStyle={index === undefined ? style : undefined}
      style={[kit.panelFace, onPress || index !== undefined ? null : style, faceStyle]}
    >
      {children}
    </GlassCard>
  );
  if (index === undefined) return card;
  return (
    <CloudEntrance index={index} style={style}>
      {card}
    </CloudEntrance>
  );
};

/** Round tinted bubble holding an icon/emoji. */
export const ClayIconBadge: React.FC<{ tone?: KitTone; size?: number; children?: React.ReactNode; style?: StyleProp<ViewStyle> }> = ({
  tone = 'sky',
  size = 46,
  children,
  style,
}) => {
  const tint = kitTint(tone);
  return (
    <View style={[kit.badge, { width: size, height: size, borderRadius: size / 2 }, style]}>
      {tint !== 'glass' ? <GradientFill colors={cloudTints[tint]} angle={160} radius={size / 2} /> : null}
      {children}
    </View>
  );
};

interface RowProps {
  icon?: React.ReactNode;
  iconTone?: KitTone;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  tone?: KitTone;
  index?: number;
  testID?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
  chevron?: boolean;
}

/** Menu / settings row: round tinted icon, bold title, small subtitle, chevron or custom right part. */
export const ClayRow: React.FC<RowProps> = ({
  icon,
  iconTone = 'sky',
  title,
  subtitle,
  right,
  onPress,
  tone = clayCloud,
  index,
  testID,
  accessibilityLabel,
  style,
  titleStyle,
  chevron = true,
}) => (
  <ClayPanel
    tone={tone}
    index={index}
    radius={24}
    lip={0}
    onPress={onPress}
    testID={testID}
    accessibilityLabel={accessibilityLabel ?? title}
    style={[kit.rowOuter, style]}
    faceStyle={kit.rowFace}
  >
    {icon ? <ClayIconBadge tone={iconTone}>{icon}</ClayIconBadge> : null}
    <View style={kit.rowText}>
      <Text style={[kit.rowTitle, titleStyle]} numberOfLines={2}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={kit.rowSub} numberOfLines={3}>
          {subtitle}
        </Text>
      ) : null}
    </View>
    {right ?? (chevron && onPress ? <ClayChevron /> : null)}
  </ClayPanel>
);

/** Small round navy chevron used at the end of rows. */
export const ClayChevron: React.FC<{ tone?: ClayToneName }> = () => (
  <View style={kit.chev}>
    <CloudIcon name="chevronRight" size={18} color={cloudColors.white} />
  </View>
);

/** Section heading (Cloud H2, navy), optional right action node. */
export const ClaySectionTitle: React.FC<{ title: string; right?: React.ReactNode; style?: StyleProp<ViewStyle>; emoji?: string }> = ({
  title,
  right,
  style,
  emoji,
}) => (
  <View style={[kit.sectionRow, style]}>
    <Text style={kit.sectionTitle} numberOfLines={2}>
      {emoji ? `${emoji} ` : ''}
      {title}
    </Text>
    {right}
  </View>
);

/** Inner "plate": a soft tinted inset area inside a panel (tips, info boxes). */
export function clayInset(tone: ClayToneName | 'cream' = 'cream'): ViewStyle {
  const tint: CloudTint = tone === 'cream' ? 'lav' : NAMED_TINT[tone] ?? 'lav';
  return {
    backgroundColor: tint === 'glass' ? 'rgba(255,255,255,0.7)' : cloudTints[tint][1],
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  };
}

/** White text field shell (58 high, radius 20). */
export const clayInput: ViewStyle = {
  backgroundColor: '#FFFFFF',
  borderRadius: 20,
  borderWidth: 1.5,
  borderColor: '#ECE9FB',
  minHeight: 58,
};

export const clayText = StyleSheet.create({
  h1: { ...cloudFont('extrabold'), color: cloudColors.navy, fontSize: 26, letterSpacing: -0.3 },
  h2: { ...cloudFont('extrabold'), color: cloudColors.navy, fontSize: 21 },
  h3: { ...cloudFont('bold'), color: cloudColors.navy, fontSize: 17 },
  body: { ...cloudFont('medium'), color: cloudColors.grey, fontSize: 15, lineHeight: 22 },
  small: { ...cloudFont('semibold'), color: cloudColors.grey, fontSize: 15 },
});

const kit = StyleSheet.create({
  panelFace: { padding: 18 },
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
  },
  rowOuter: { marginBottom: 10 },
  rowFace: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, gap: 12, minHeight: 66 },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { ...cloudFont('bold'), color: cloudColors.navy, fontSize: 17 },
  rowSub: { ...cloudFont('medium'), color: cloudColors.grey, fontSize: 15, marginTop: 2, lineHeight: 20 },
  chev: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cloudColors.navy,
  },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: 12, gap: 10 },
  sectionTitle: { ...cloudFont('extrabold'), flex: 1, color: cloudColors.navy, fontSize: 21 },
});
