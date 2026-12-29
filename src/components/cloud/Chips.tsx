import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { cloudColors, cloudMotion, cloudShadow, cloudSizes } from '../../theme/cloudTheme';
import { webStyle } from '../../utils/webStyle';
import { CloudIcon, type CloudIconName } from './CloudIcon';
import { CloudText } from './CloudText';
import { CloudPressable } from './primitives';

/* --------------------------------- Chip --------------------------------- */

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: CloudIconName | React.ReactNode;
  accessibilityLabel?: string;
  testID?: string;
}

/** Glass chip (44 high). Selected chip is navy with white text. */
export const Chip: React.FC<ChipProps> = ({ label, selected, onPress, icon, accessibilityLabel, testID }) => {
  const fg = selected ? cloudColors.white : cloudColors.navy;
  return (
    <CloudPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: !!selected }}
      hitSlop={4}
      testID={testID}
      style={[styles.chip, selected ? styles.chipOn : null]}
    >
      {typeof icon === 'string' ? <CloudIcon name={icon as CloudIconName} size={18} color={fg} /> : icon ?? null}
      <CloudText variant="buttonSm" color={fg} numberOfLines={1}>
        {label}
      </CloudText>
    </CloudPressable>
  );
};

export interface ChipItem<K extends string = string> {
  key: K;
  label: string;
  icon?: CloudIconName | React.ReactNode;
}

export interface ChipRowProps<K extends string = string> {
  items: readonly ChipItem<K>[];
  selected?: K | null;
  onSelect?: (key: K) => void;
  /** Horizontal scroll (default) so the last chip peeks out half-cut. */
  scroll?: boolean;
  contentPadding?: number;
  style?: StyleProp<ViewStyle>;
}

/** Sideways-scrolling chip row; selected chip is navy. */
export function ChipRow<K extends string = string>({
  items,
  selected,
  onSelect,
  scroll = true,
  contentPadding = 22,
  style,
}: ChipRowProps<K>) {
  const chips = items.map((it) => (
    <Chip key={it.key} label={it.label} icon={it.icon} selected={selected === it.key} onPress={() => onSelect?.(it.key)} />
  ));
  if (!scroll) return <View style={[styles.row, styles.wrap, style]}>{chips}</View>;
  return (
    <ScrollView
      horizontal
      nestedScrollEnabled={true}
      showsHorizontalScrollIndicator={false}
      style={style}
      contentContainerStyle={[styles.row, { paddingHorizontal: contentPadding, paddingVertical: 6 }]}
    >
      {chips}
    </ScrollView>
  );
}

/* ------------------------------ Segmented ------------------------------ */

export interface SegmentedProps<K extends string = string> {
  items: readonly ChipItem<K>[];
  selected: K;
  onSelect: (key: K) => void;
  style?: StyleProp<ViewStyle>;
}

/** Glass track with a navy selected segment (language, class pickers). */
export function Segmented<K extends string = string>({ items, selected, onSelect, style }: SegmentedProps<K>) {
  return (
    <View style={[styles.seg, style]} accessibilityRole="radiogroup">
      {items.map((it) => {
        const on = it.key === selected;
        return (
          <Pressable
            key={it.key}
            onPress={() => onSelect(it.key)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, selected: on }}
            accessibilityLabel={it.label}
            style={[styles.segItem, on && styles.segOn, on && cloudShadow.navy, webStyle({ cursor: 'pointer' })]}
          >
            <CloudText variant="buttonSm" color={on ? cloudColors.white : cloudColors.grey} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {it.label}
            </CloudText>
          </Pressable>
        );
      })}
    </View>
  );
}

/* -------------------------------- Toggle -------------------------------- */

export interface CloudToggleProps {
  value: boolean;
  onValueChange?: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}

/** Indigo toggle 52x30. */
export const CloudToggle: React.FC<CloudToggleProps> = ({ value, onValueChange, disabled, accessibilityLabel }) => {
  const reduceMotion = useReduceMotion();
  const x = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(x, { toValue: value ? 1 : 0, duration: reduceMotion ? 0 : 160, useNativeDriver: cloudMotion.native }).start();
  }, [value, x, reduceMotion]);
  const translateX = x.interpolate({ inputRange: [0, 1], outputRange: [0, cloudSizes.toggleW - 30] });
  return (
    <Pressable
      onPress={() => onValueChange?.(!value)}
      disabled={disabled}
      hitSlop={10}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      style={[
        styles.toggle,
        { backgroundColor: value ? cloudColors.indigo : cloudColors.toggleOff, opacity: disabled ? 0.5 : 1 },
        webStyle({ cursor: 'pointer' }),
      ]}
    >
      <Animated.View style={[styles.knob, { transform: [{ translateX }] }]} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexWrap: 'wrap' },
  chip: {
    height: cloudSizes.chip,
    minHeight: cloudSizes.chip,
    paddingHorizontal: 18,
    borderRadius: cloudSizes.chip / 2,
    backgroundColor: cloudColors.glassChip,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    ...cloudShadow.chip,
  },
  chipOn: { backgroundColor: cloudColors.navy, borderColor: cloudColors.navy },
  seg: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderRadius: 22,
    padding: 4,
    gap: 4,
  },
  segItem: { flex: 1, height: 44, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  segOn: { backgroundColor: cloudColors.navy },
  toggle: { width: cloudSizes.toggleW, height: cloudSizes.toggleH, borderRadius: 15, padding: 3, justifyContent: 'center' },
  knob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    boxShadow: '0px 2px 4px rgba(0,0,0,0.15)',
  },
});
