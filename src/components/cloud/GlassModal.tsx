import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { cloudColors, cloudGradients, cloudMotion, cloudRadii, cloudShadow } from '../../theme/cloudTheme';
import { webStyle } from '../../utils/webStyle';
import { CloudIcon } from './CloudIcon';
import { CloudText } from './CloudText';
import { CloudFloat, GradientFill } from './primitives';

/** Round white close button used by popups and sheets. */
export const CloseButton: React.FC<{ onPress: () => void; accessibilityLabel?: string; style?: StyleProp<ViewStyle> }> = ({
  onPress,
  accessibilityLabel = 'Close',
  style,
}) => (
  <Pressable
    onPress={onPress}
    hitSlop={8}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    style={({ pressed }) => [styles.close, pressed && { transform: [{ scale: 0.94 }] }, webStyle({ cursor: 'pointer' }), style]}
  >
    <CloudIcon name="close" size={20} color={cloudColors.navy} strokeWidth={2.6} />
  </Pressable>
);

export interface GlassModalProps {
  visible: boolean;
  /** Close (X, Android back, backdrop tap). Omit to make it non-dismissable. */
  onClose?: () => void;
  title?: string;
  subtitle?: string;
  /** 3D art that overlaps the top edge (trophy, lock...). */
  art?: React.ReactNode;
  artSize?: number;
  /** Close when tapping the dim backdrop. */
  dismissOnBackdrop?: boolean;
  showClose?: boolean;
  closeLabel?: string;
  maxWidth?: number;
  /** Rendered above the dim (e.g. confetti). */
  overlay?: React.ReactNode;
  cardStyle?: StyleProp<ViewStyle>;
  testID?: string;
  children?: React.ReactNode;
}

/** Centered popup: white -> #F4F2FF, radius 38, over a navy 48% dim; scales 0.85 -> 1. */
export const GlassModal: React.FC<GlassModalProps> = ({
  visible,
  onClose,
  title,
  subtitle,
  art,
  artSize = 120,
  dismissOnBackdrop = false,
  showClose = true,
  closeLabel,
  maxWidth = 420,
  overlay,
  cardStyle,
  testID,
  children,
}) => {
  const reduceMotion = useReduceMotion();
  const fade = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      fade.setValue(0);
      pop.setValue(0);
      return;
    }
    if (reduceMotion) {
      pop.setValue(1);
      Animated.timing(fade, { toValue: 1, duration: 160, useNativeDriver: cloudMotion.native }).start();
      return;
    }
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: cloudMotion.native }),
      Animated.spring(pop, { toValue: 1, damping: 13, stiffness: 180, mass: 0.8, useNativeDriver: cloudMotion.native }),
    ]).start();
  }, [visible, reduceMotion, fade, pop]);

  if (!visible) return null;
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });
  const overlap = art ? artSize * 0.55 : 0;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose ?? (() => {})}>
      <Animated.View style={[styles.dim, { opacity: fade }]} testID={testID}>
        {overlay}
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={dismissOnBackdrop && onClose ? onClose : undefined}
              accessible={false}
            />
            <Animated.View style={[styles.wrap, { maxWidth, marginTop: overlap, transform: [{ scale }] }]}>
              <View
                style={[styles.card, { paddingTop: art ? overlap + 12 : 28 }, cardStyle]}
                accessibilityViewIsModal
              >
                <GradientFill colors={cloudGradients.popup} radius={cloudRadii.popup} />
                {title ? (
                  <CloudText variant="h2" align="center" accessibilityRole="header">
                    {title}
                  </CloudText>
                ) : null}
                {subtitle ? (
                  <CloudText variant="body" align="center">
                    {subtitle}
                  </CloudText>
                ) : null}
                {children}
              </View>
              {art ? (
                <CloudFloat style={[styles.art, { width: artSize, height: artSize, top: -artSize * 0.55 }]}>
                  <View pointerEvents="none" style={styles.artInner}>
                    {art}
                  </View>
                </CloudFloat>
              ) : null}
              {onClose && showClose ? <CloseButton onPress={onClose} accessibilityLabel={closeLabel} style={styles.closePos} /> : null}
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  );
};

export interface BottomSheetProps {
  visible: boolean;
  onClose?: () => void;
  title?: string;
  subtitle?: string;
  dismissOnBackdrop?: boolean;
  maxHeightRatio?: number;
  testID?: string;
  children?: React.ReactNode;
}

/** Bottom sheet: radius 36 top corners, grab handle, slides up over the navy dim. */
export const BottomSheet: React.FC<BottomSheetProps> = ({
  visible,
  onClose,
  title,
  subtitle,
  dismissOnBackdrop = true,
  maxHeightRatio = 0.86,
  testID,
  children,
}) => {
  const reduceMotion = useReduceMotion();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible) {
      v.setValue(0);
      return;
    }
    Animated.timing(v, {
      toValue: 1,
      duration: reduceMotion ? 160 : 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: cloudMotion.native,
    }).start();
  }, [visible, reduceMotion, v]);
  if (!visible) return null;
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [reduceMotion ? 0 : 400, 0] });
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose ?? (() => {})}>
      <Animated.View style={[styles.dim, { opacity: v }]} testID={testID}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={dismissOnBackdrop && onClose ? onClose : undefined}
          accessibilityRole={dismissOnBackdrop && onClose ? 'button' : undefined}
          accessibilityLabel={dismissOnBackdrop && onClose ? 'Close' : undefined}
        />
      </Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetHost} pointerEvents="box-none">
        <Animated.View
          style={[styles.sheet, { maxHeight: height * maxHeightRatio, paddingBottom: Math.max(insets.bottom, 12) + 22, transform: [{ translateY }] }]}
          accessibilityViewIsModal
        >
          <GradientFill colors={cloudGradients.popup} style={styles.sheetFill} />
          <View style={styles.grab} />
          {title ? (
            <CloudText variant="h2" accessibilityRole="header">
              {title}
            </CloudText>
          ) : null}
          {subtitle ? <CloudText variant="body">{subtitle}</CloudText> : null}
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetBody}>
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: cloudColors.dim },
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, paddingVertical: 40 },
  wrap: { width: '100%' },
  card: {
    borderRadius: cloudRadii.popup,
    backgroundColor: cloudColors.popupBottom,
    paddingHorizontal: 22,
    paddingBottom: 22,
    alignItems: 'stretch',
    gap: 12,
    ...cloudShadow.popup,
  },
  art: { position: 'absolute', alignSelf: 'center' },
  artInner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.small,
  },
  closePos: { position: 'absolute', top: 14, right: 14, zIndex: 5 },
  sheetHost: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    backgroundColor: cloudColors.popupBottom,
    paddingHorizontal: 22,
    paddingTop: 12,
    gap: 8,
    overflow: 'hidden',
    ...cloudShadow.sheet,
  },
  sheetFill: { borderTopLeftRadius: 36, borderTopRightRadius: 36 },
  grab: { width: 44, height: 5, borderRadius: 3, backgroundColor: '#D9D6F2', alignSelf: 'center', marginBottom: 10 },
  sheetBody: { paddingTop: 8, gap: 12 },
});
