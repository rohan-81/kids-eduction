import React from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { cloudColors, cloudGradients, cloudShadow, cloudSizes } from '../../theme/cloudTheme';
import { CloudIcon, type CloudIconName } from './CloudIcon';
import { CloudText } from './CloudText';
import { CloudPressable, GlassEdge, GradientFill } from './primitives';

export type CloudButtonVariant = 'peach' | 'navy' | 'ghost';

export interface CloudButtonProps {
  label: string;
  onPress?: () => void;
  /** Leading icon (inline) - or `iconCircle` for the navy 36px circle used in primary CTAs. */
  icon?: CloudIconName | React.ReactNode;
  /** Trailing icon, e.g. 'arrowRight'. */
  trailingIcon?: CloudIconName;
  /** Put the leading icon in a 36px navy circle (primary buttons). */
  iconCircle?: boolean;
  /** Put the trailing icon in a 36px navy circle (primary buttons). */
  trailingCircle?: boolean;
  size?: 'md' | 'sm';
  fullWidth?: boolean;
  disabled?: boolean;
  loading?: boolean;
  numberOfLines?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

const LOOK: Record<CloudButtonVariant, { text: string; bg: string }> = {
  peach: { text: cloudColors.navy, bg: cloudColors.peach },
  navy: { text: cloudColors.white, bg: cloudColors.navy },
  ghost: { text: cloudColors.navy, bg: 'rgba(255,255,255,0.8)' },
};

const CloudButton: React.FC<CloudButtonProps & { variant: CloudButtonVariant }> = ({
  variant,
  label,
  onPress,
  icon,
  trailingIcon,
  iconCircle,
  trailingCircle,
  size = 'md',
  fullWidth,
  disabled,
  loading,
  numberOfLines = 1,
  style,
  accessibilityLabel,
  accessibilityHint,
  testID,
}) => {
  const h = size === 'sm' ? cloudSizes.buttonSm : cloudSizes.button;
  const look = LOOK[variant];
  const iconSize = size === 'sm' ? 18 : 20;
  const shadow = variant === 'peach' ? cloudShadow.peach : variant === 'navy' ? cloudShadow.navy : cloudShadow.small;
  const lead =
    typeof icon === 'string' ? (
      iconCircle ? (
        <View style={styles.iconCircle}>
          <CloudIcon name={icon as CloudIconName} size={18} color={cloudColors.white} />
        </View>
      ) : (
        <CloudIcon name={icon as CloudIconName} size={iconSize} color={look.text} />
      )
    ) : (
      icon ?? null
    );
  return (
    <CloudPressable
      onPress={onPress}
      disabled={disabled || loading}
      containerStyle={fullWidth ? styles.full : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      testID={testID}
      style={[
        styles.base,
        {
          height: h,
          minHeight: h,
          borderRadius: h / 2,
          paddingHorizontal: size === 'sm' ? 16 : 22,
          paddingLeft: iconCircle ? 10 : undefined,
          backgroundColor: look.bg,
          opacity: disabled ? 0.5 : 1,
        },
        disabled ? null : shadow,
        fullWidth && styles.full,
        style,
      ]}
    >
      {variant === 'peach' && <GradientFill colors={cloudGradients.peach} angle={180} radius={h / 2} />}
      {variant === 'ghost' && <GlassEdge radius={h / 2} width={1.5} color="#FFFFFF" />}
      {loading ? (
        <ActivityIndicator color={look.text} />
      ) : (
        <>
          {lead}
          <CloudText
            variant={size === 'sm' ? 'buttonSm' : 'button'}
            color={look.text}
            numberOfLines={numberOfLines}
            adjustsFontSizeToFit={numberOfLines === 1}
            minimumFontScale={0.75}
            style={styles.label}
          >
            {label}
          </CloudText>
          {trailingIcon && trailingCircle ? (
            <View style={styles.iconCircle}>
              <CloudIcon name={trailingIcon} size={18} color={cloudColors.white} />
            </View>
          ) : trailingIcon ? (
            <CloudIcon name={trailingIcon} size={iconSize} color={look.text} />
          ) : null}
        </>
      )}
    </CloudPressable>
  );
};

/** Primary pill: peach gradient with navy text. */
export const PeachButton: React.FC<CloudButtonProps> = (p) => <CloudButton {...p} variant="peach" />;
/** Dark pill: navy with white text. */
export const NavyButton: React.FC<CloudButtonProps> = (p) => <CloudButton {...p} variant="navy" />;
/** Secondary pill: white glass with navy text. */
export const GhostButton: React.FC<CloudButtonProps> = (p) => <CloudButton {...p} variant="ghost" />;

/* ------------------------------ Round buttons ------------------------------ */

export interface RoundButtonProps {
  icon?: CloudIconName;
  /** Custom content instead of an icon. */
  children?: React.ReactNode;
  onPress?: () => void;
  /** navy (default), white glass, or peach. */
  tone?: 'navy' | 'white' | 'peach';
  /** 48 (md), 64 (lg), 84 (play). */
  size?: 'md' | 'lg' | 'play';
  disabled?: boolean;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export const RoundButton: React.FC<RoundButtonProps> = ({
  icon,
  children,
  onPress,
  tone = 'navy',
  size = 'md',
  disabled,
  accessibilityLabel,
  style,
  testID,
}) => {
  const d = size === 'play' ? cloudSizes.roundButtonPlay : size === 'lg' ? cloudSizes.roundButtonLg : cloudSizes.roundButton;
  const fg = tone === 'navy' ? cloudColors.white : cloudColors.navy;
  return (
    <CloudPressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={6}
      testID={testID}
      style={[
        styles.round,
        {
          width: d,
          height: d,
          borderRadius: d / 2,
          backgroundColor:
            tone === 'navy' ? cloudColors.navy : tone === 'white' ? 'rgba(255,255,255,0.85)' : cloudColors.peach,
          opacity: disabled ? 0.5 : 1,
        },
        tone === 'navy' ? cloudShadow.round : tone === 'peach' ? cloudShadow.peach : cloudShadow.small,
        style,
      ]}
    >
      {tone === 'peach' && <GradientFill colors={cloudGradients.peach} radius={d / 2} />}
      {tone === 'white' && <GlassEdge radius={d / 2} color="#FFFFFF" />}
      <View pointerEvents="none" style={styles.roundIconLayer}>
        {children ?? (icon ? <CloudIcon name={icon} size={size === 'md' ? 22 : size === 'lg' ? 28 : 36} color={fg} /> : null)}
      </View>
    </CloudPressable>
  );
};

/** Navy round arrow (48) used to open cards / go next. */
export const RoundArrowButton: React.FC<
  Omit<RoundButtonProps, 'icon' | 'accessibilityLabel'> & { direction?: 'left' | 'right'; accessibilityLabel?: string }
> = ({ direction = 'right', accessibilityLabel, ...rest }) => (
  <RoundButton
    {...rest}
    icon={direction === 'left' ? 'arrowLeft' : 'arrowRight'}
    accessibilityLabel={accessibilityLabel ?? (direction === 'left' ? 'Back' : 'Next')}
  />
);

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    alignSelf: 'flex-start',
  },
  full: { alignSelf: 'stretch', width: '100%' },
  label: { flexShrink: 1, textAlign: 'center' },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: cloudColors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundIconLayer: {
    position: 'relative',
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  round: { alignItems: 'center', justifyContent: 'center' },
});
