import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ClayBlock } from '../clay/ClayBlock';
import { ClayEntrance } from '../clay/ClayEntrance';
import { clayInk, clayTones, type ClayTone, type ClayToneName } from '../../theme/clayTheme';

/**
 * Account / reward / parent / settings screens: a few composed clay pieces so every
 * screen shares the same panels, rows, round icons and inputs (A2 Toy-box Clay).
 */

/** Warm cream clay (reward card / big panels). */
export const clayCream: ClayTone = { c: '#FFFBF4', hi: '#FFFFFF', lo: '#FFF2DF', d: '#EAD6B8', ink: clayInk.ink };
/** Soft lilac-white clay for secondary panels. */
export const clayCloud: ClayTone = { c: '#FFFFFF', hi: '#FFFFFF', lo: '#F8F4FF', d: '#E4D9F3', ink: clayInk.ink };
/** Golden glow for earned rewards. */
export const clayGold: ClayTone = { c: '#FFD24A', hi: '#FFE68C', lo: '#FFC42E', d: '#D99A00', ink: '#6B3300' };

export type KitTone = ClayToneName | ClayTone;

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

/** Big clay panel (one shadow + lip), with optional staggered entrance. */
export const ClayPanel: React.FC<PanelProps> = ({
  tone = clayCloud,
  index,
  radius = 26,
  lip = 6,
  style,
  faceStyle,
  onPress,
  testID,
  accessibilityLabel,
  children,
}) => {
  const block = (
    <ClayBlock
      tone={tone}
      radius={radius}
      lip={lip}
      onPress={onPress}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      style={index === undefined ? style : undefined}
      faceStyle={[kit.panelFace, faceStyle]}
    >
      {children}
    </ClayBlock>
  );
  if (index === undefined) return block;
  return (
    <ClayEntrance index={index} style={style}>
      {block}
    </ClayEntrance>
  );
};

/** Round clay bubble holding an icon/emoji. */
export const ClayIconBadge: React.FC<{ tone?: KitTone; size?: number; children?: React.ReactNode; style?: StyleProp<ViewStyle> }> = ({
  tone = 'sky',
  size = 46,
  children,
  style,
}) => (
  <ClayBlock tone={tone} radius={size / 2} lip={4} style={[{ width: size, height: size + 7 }, style]} faceStyle={kit.badgeFace}>
    {children}
  </ClayBlock>
);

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

/** Menu / settings row: round clay icon, bold title, small subtitle, chevron or custom right part. */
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
    radius={22}
    lip={5}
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

/** Small round sky chevron used at the end of rows. */
export const ClayChevron: React.FC<{ tone?: ClayToneName }> = ({ tone = 'sky' }) => (
  <View style={[kit.chev, { backgroundColor: clayTones[tone].c, borderBottomColor: clayTones[tone].d, borderTopColor: clayTones[tone].hi }]}>
    <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
  </View>
);

/** Bold rounded section heading, optional right action node. */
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

/** Inner "plate": a lighter inset area inside a clay panel (tips, info boxes). */
export function clayInset(tone: ClayToneName | 'cream' = 'cream'): ViewStyle {
  if (tone === 'cream') {
    return { backgroundColor: '#FFF4E2', borderRadius: 18, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 3, borderBottomColor: '#F0DDBD' };
  }
  const t = clayTones[tone];
  return { backgroundColor: t.hi, borderRadius: 18, borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)', borderBottomWidth: 3, borderBottomColor: t.lo };
}

/** White clay text field shell. */
export const clayInput: ViewStyle = {
  backgroundColor: '#FFFFFF',
  borderRadius: 20,
  borderWidth: 2,
  borderColor: '#EEE6FA',
  borderBottomWidth: 5,
  borderBottomColor: '#DCCFEF',
  minHeight: 56,
};

export const clayText = StyleSheet.create({
  h1: { color: clayInk.ink, fontSize: 26, fontWeight: '900', letterSpacing: 0.2 },
  h2: { color: clayInk.ink, fontSize: 21, fontWeight: '900' },
  h3: { color: clayInk.ink, fontSize: 17, fontWeight: '900' },
  body: { color: clayInk.sub, fontSize: 15, lineHeight: 22, fontWeight: '700' },
  small: { color: clayInk.muted, fontSize: 15, fontWeight: '700' },
});

const kit = StyleSheet.create({
  panelFace: { padding: 16 },
  badgeFace: { alignItems: 'center', justifyContent: 'center' },
  rowOuter: { marginBottom: 10 },
  rowFace: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, gap: 12 },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { color: clayInk.ink, fontSize: 17, fontWeight: '900' },
  rowSub: { color: clayInk.sub, fontSize: 15, fontWeight: '600', marginTop: 2, lineHeight: 20 },
  chev: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 1.5,
    borderBottomWidth: 4,
  },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: 12, gap: 10 },
  sectionTitle: { flex: 1, color: clayInk.ink, fontSize: 22, fontWeight: '900', letterSpacing: 0.2 },
});
