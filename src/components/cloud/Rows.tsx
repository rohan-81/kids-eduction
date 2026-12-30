import React, { useState } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { cloudColors, cloudFont, cloudRadii, cloudShadow, cloudSizes, type CloudTint } from '../../theme/cloudTheme';
import { webStyle } from '../../utils/webStyle';
import { CloudIcon, type CloudIconName } from './CloudIcon';
import { CloudText } from './CloudText';
import { CloudToggle } from './Chips';
import { GlassCard } from './GlassCard';
import { CloudPressable } from './primitives';

/* ------------------------------ SearchBar / Input ------------------------------ */

export interface SearchBarProps extends Omit<TextInputProps, 'style'> {
  icon?: CloudIconName | null;
  style?: StyleProp<ViewStyle>;
  /** Right-side element (e.g. a filter RoundButton). */
  right?: React.ReactNode;
}

/** White 58px field, radius 20; focus = indigo border + 4px indigo halo. Also used as a plain text input. */
export const SearchBar = React.forwardRef<React.ElementRef<typeof TextInput>, SearchBarProps>(
  ({ icon = 'search', style, right, onFocus, onBlur, ...input }, ref) => {
    const [focused, setFocused] = useState(false);
    return (
      <View style={[styles.field, focused && styles.fieldOn, style]}>
        {icon ? <CloudIcon name={icon} size={20} color={focused ? cloudColors.indigo : cloudColors.hint} /> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={cloudColors.hint}
          {...input}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, cloudFont('semibold'), webStyle({ outlineStyle: 'none' })]}
        />
        {right}
      </View>
    );
  },
);
SearchBar.displayName = 'SearchBar';

/* ------------------------------ ListGroup / ListRow ------------------------------ */

/** Glass group card that holds ListRows (settings / menu). */
export const ListGroup: React.FC<{ title?: string; style?: StyleProp<ViewStyle>; children?: React.ReactNode }> = ({
  title,
  style,
  children,
}) => {
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={style}>
      {title ? (
        <CloudText variant="label" style={styles.groupTitle}>
          {title}
        </CloudText>
      ) : null}
      <GlassCard padding={0} style={styles.group}>
        <View style={styles.groupInner}>
          {rows.map((child, i) => (
            <View key={i} style={i < rows.length - 1 ? styles.divider : null}>
              {child}
            </View>
          ))}
        </View>
      </GlassCard>
    </View>
  );
};

const ICON_TINT: Record<Exclude<CloudTint, 'glass'>, { bg: string; fg: string }> = {
  peach: { bg: '#FFE8DA', fg: '#E9814A' },
  lav: { bg: '#ECE9FE', fg: cloudColors.indigo },
  blue: { bg: '#DCEBFF', fg: '#4A86E8' },
  mint: { bg: '#DAF3E8', fg: '#2FA571' },
  sun: { bg: '#FFF0C7', fg: '#D99A00' },
  rose: { bg: '#FFE1E7', fg: cloudColors.heart },
};

export interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: CloudIconName;
  /** Tint for the 42px rounded icon tile. */
  iconTint?: Exclude<CloudTint, 'glass'>;
  /** Custom leading node instead of the icon tile. */
  leading?: React.ReactNode;
  /** Right text (e.g. current value). */
  value?: string;
  /** Show a toggle on the right. */
  toggle?: { value: boolean; onValueChange: (v: boolean) => void; disabled?: boolean };
  /** Show the chevron (default true when onPress is set and no toggle). */
  chevron?: boolean;
  /** Red destructive style (log out / delete). */
  danger?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}

/** 62px settings / menu row: icon tile, title, optional value, toggle or chevron. */
export const ListRow: React.FC<ListRowProps> = ({
  title,
  subtitle,
  icon,
  iconTint = 'lav',
  leading,
  value,
  toggle,
  chevron,
  danger,
  onPress,
  accessibilityLabel,
  testID,
}) => {
  const tint = danger ? ICON_TINT.rose : ICON_TINT[iconTint];
  const showChevron = chevron ?? (!!onPress && !toggle);
  const body = (
    <>
      {leading ??
        (icon ? (
          <View style={[styles.iconTile, { backgroundColor: tint.bg }]}>
            <CloudIcon name={icon} size={20} color={tint.fg} />
          </View>
        ) : null)}
      <View style={styles.rowText}>
        <CloudText variant="bodyStrong" size={16} weight="bold" color={danger ? cloudColors.heart : cloudColors.navy} numberOfLines={2}>
          {title}
        </CloudText>
        {subtitle ? (
          <CloudText variant="small" numberOfLines={2}>
            {subtitle}
          </CloudText>
        ) : null}
      </View>
      {value ? (
        <CloudText variant="body" size={14} weight="semibold" numberOfLines={1}>
          {value}
        </CloudText>
      ) : null}
      {toggle ? (
        <CloudToggle
          value={toggle.value}
          onValueChange={toggle.onValueChange}
          disabled={toggle.disabled}
          accessibilityLabel={accessibilityLabel ?? title}
        />
      ) : null}
      {showChevron ? <CloudIcon name="chevronRight" size={20} color={cloudColors.hint} /> : null}
    </>
  );
  if (onPress && !toggle) {
    return (
      <CloudPressable
        onPress={onPress}
        pressScale={0.98}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        testID={testID}
        style={styles.row}
      >
        {body}
      </CloudPressable>
    );
  }
  return (
    <View style={styles.row} testID={testID}>
      {body}
    </View>
  );
};

/* ------------------------------ PromptPill ------------------------------ */

export interface PromptPillProps {
  /** Small grey line above, e.g. "Round 6 of 10". */
  caption?: string;
  /** The instruction; wrap the key letter/word in `highlight`. */
  text: string;
  /** Optional highlighted token shown in a peach block before the text. */
  highlight?: string;
  onSpeak?: () => void;
  speakLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** Game / lesson instruction card with a peach speaker button (05_game). */
export const PromptPill: React.FC<PromptPillProps> = ({ caption, text, highlight, onSpeak, speakLabel = 'Listen', style }) => (
  <GlassCard radius={26} padding={14} shadow="small" style={[styles.prompt, style]}>
    <View style={styles.promptText}>
      {caption ? <CloudText variant="small">{caption}</CloudText> : null}
      <View style={styles.promptLine}>
        {highlight ? (
          <View style={styles.promptHl}>
            <CloudText variant="h3" size={19}>
              {highlight}
            </CloudText>
          </View>
        ) : null}
        <CloudText variant="h3" size={19} style={styles.promptMain}>
          {text}
        </CloudText>
      </View>
    </View>
    {onSpeak ? (
      <CloudPressable onPress={onSpeak} accessibilityRole="button" accessibilityLabel={speakLabel} style={styles.speak}>
        <CloudIcon name="volume" size={22} color={cloudColors.navy} />
      </CloudPressable>
    ) : null}
  </GlassCard>
);

const styles = StyleSheet.create({
  field: {
    height: cloudSizes.input,
    borderRadius: cloudRadii.input,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    boxShadow: '0px 4px 12px -6px rgba(76,66,170,0.2)',
  },
  fieldOn: { borderColor: cloudColors.indigo, boxShadow: '0px 0px 0px 4px rgba(124,121,230,0.18)' },
  input: { flex: 1, fontSize: 16, color: cloudColors.navy, paddingVertical: 0, height: '100%' },
  groupTitle: { marginBottom: 8, marginLeft: 6 },
  group: { borderRadius: 26, overflow: 'hidden' },
  groupInner: { paddingHorizontal: 16, paddingVertical: 6 },
  divider: { borderBottomWidth: 1.5, borderBottomColor: cloudColors.divider },
  row: { minHeight: cloudSizes.listRow, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 },
  iconTile: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 2 },
  prompt: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 18 },
  promptText: { flex: 1, gap: 4 },
  promptLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  promptHl: {
    backgroundColor: '#FFC9A6',
    borderRadius: 10,
    paddingHorizontal: 8,
    transform: [{ rotate: '-2deg' }],
  },
  promptMain: { flexShrink: 1 },
  speak: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: cloudColors.peach,
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.peach,
  },
});
