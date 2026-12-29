import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { cloudColors, cloudGradients, cloudRadii, cloudShadow } from '../../theme/cloudTheme';
import { CloudText } from './CloudText';
import { CloudPressable, GradientFill } from './primitives';

/* ------------------------------ ProgressBar ------------------------------ */

export interface ProgressBarProps {
  /** 0..1 */
  value: number;
  /** 'banner' = peach on translucent white (on IndigoBanner); 'light' = indigo on lavender track. */
  tone?: 'banner' | 'light';
  height?: number;
  style?: StyleProp<ViewStyle>;
}

export const ProgressBar = React.memo<ProgressBarProps>(({ value, tone = 'light', height = 12, style }) => {
  const reduceMotion = useReduceMotion();
  const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const anim = useRef(new Animated.Value(reduceMotion ? clamped : 0)).current;
  useEffect(() => {
    Animated.timing(anim, {
      toValue: clamped,
      duration: reduceMotion ? 0 : 600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [anim, clamped, reduceMotion]);
  const width = anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View
      style={[
        styles.track,
        { height, borderRadius: height / 2, backgroundColor: tone === 'banner' ? cloudColors.trackOnBanner : cloudColors.track },
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <Animated.View style={{ width, height: '100%', borderRadius: height / 2, overflow: 'hidden' }}>
        <GradientFill
          colors={tone === 'banner' ? cloudGradients.barOnBanner : cloudGradients.barOnLight}
          angle={90}
          radius={height / 2}
        />
      </Animated.View>
    </View>
  );
});

/* ------------------------------ IndigoBanner ------------------------------ */

export interface IndigoBannerProps {
  /** Small white tag above the title, e.g. "Class 1-2". */
  tag?: string;
  title: string;
  subtitle?: string;
  /** 0..1 progress; omit to hide the bar. */
  progress?: number;
  /** Text at the end of the bar, e.g. "12/20". */
  progressLabel?: string;
  /** 3D art (e.g. trophy). Rendered top-right and may overlap the edge. */
  art?: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  children?: React.ReactNode;
}

/** The one indigo hero card per screen: level / progress / featured. */
export const IndigoBanner: React.FC<IndigoBannerProps> = ({
  tag,
  title,
  subtitle,
  progress,
  progressLabel,
  art,
  onPress,
  style,
  accessibilityLabel,
  children,
}) => {
  const content = (
    <>
      <GradientFill colors={cloudGradients.indigo} angle={135} radius={cloudRadii.banner} />
      <View style={[styles.textCol, art ? styles.textColWithArt : null]}>
        {tag ? (
          <View style={styles.tag}>
            <CloudText variant="small" color={cloudColors.white} weight="bold">
              {tag}
            </CloudText>
          </View>
        ) : null}
        <CloudText variant="h2" size={20} color={cloudColors.white} numberOfLines={2}>
          {title}
        </CloudText>
        {subtitle ? (
          <CloudText variant="body" color="rgba(255,255,255,0.88)" numberOfLines={2} style={styles.subtitle}>
            {subtitle}
          </CloudText>
        ) : null}
      </View>
      {typeof progress === 'number' ? (
        <View style={[styles.progressRow, art ? styles.progressWithArt : null]}>
          <ProgressBar value={progress} tone="banner" style={styles.bar} />
          {progressLabel ? (
            <CloudText variant="number" color={cloudColors.white} size={13}>
              {progressLabel}
            </CloudText>
          ) : null}
        </View>
      ) : null}
      {children}
      {art ? (
        <View pointerEvents="none" style={styles.art}>
          {art}
        </View>
      ) : null}
    </>
  );
  if (onPress) {
    return (
      <CloudPressable
        onPress={onPress}
        style={[styles.banner, style]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
      >
        {content}
      </CloudPressable>
    );
  }
  return (
    <View style={[styles.banner, style]} accessibilityLabel={accessibilityLabel}>
      {content}
    </View>
  );
};

const styles = StyleSheet.create({
  track: { overflow: 'hidden', width: '100%' },
  banner: {
    borderRadius: cloudRadii.banner,
    backgroundColor: cloudColors.indigo,
    paddingHorizontal: 20,
    paddingVertical: 18,
    minHeight: 124,
    ...cloudShadow.banner,
  },
  textCol: { gap: 4 },
  textColWithArt: { paddingRight: 108 },
  tag: {
    alignSelf: 'flex-start',
    height: 28,
    paddingHorizontal: 11,
    borderRadius: 14,
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
    marginBottom: 4,
  },
  subtitle: { marginTop: -2 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  progressWithArt: { paddingRight: 116 },
  bar: { flex: 1 },
  art: { position: 'absolute', right: 4, top: -24, width: 128, height: 128, alignItems: 'center', justifyContent: 'center' },
});
