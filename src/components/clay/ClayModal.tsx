import React, { useEffect, useRef } from 'react';
import { Animated, Modal, Platform, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { clayInk, clayModal } from '../../theme/clayTheme';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { ClayIconButton } from './ClayIconButton';

const useNative = Platform.OS !== 'web';

export interface ClayModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** Show the round close (X) button (default true). */
  showClose?: boolean;
  closeLabel?: string;
  /** Tap on the dimmed backdrop closes (default true). */
  dismissOnBackdrop?: boolean;
  /** Optional art shown above the title (e.g. a 3D image). */
  art?: React.ReactNode;
  cardStyle?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/** Cream clay card on a dim lilac backdrop that pops in (scale 0.85 -> 1 spring). */
export const ClayModal: React.FC<ClayModalProps> = ({
  visible,
  onClose,
  title,
  showClose = true,
  closeLabel = 'Close',
  dismissOnBackdrop = true,
  art,
  cardStyle,
  children,
}) => {
  const reduceMotion = useReduceMotion();
  const pop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      pop.setValue(0);
      return;
    }
    if (reduceMotion) {
      pop.setValue(1);
      return;
    }
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 120, useNativeDriver: useNative }).start();
  }, [visible, reduceMotion, pop]);

  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={clayModal.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={dismissOnBackdrop ? onClose : undefined}
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
        />
        <Animated.View style={[clayModal.card, styles.card, { opacity: pop, transform: [{ scale }] }, cardStyle]}>
          {showClose ? (
            <ClayIconButton
              size={40}
              accessibilityLabel={closeLabel}
              onPress={onClose}
              style={styles.close}
              icon={
                <Svg width={18} height={18} viewBox="0 0 24 24">
                  <Path d="M6 6l12 12M18 6L6 18" stroke={clayInk.ink} strokeWidth={3.4} strokeLinecap="round" />
                </Svg>
              }
            />
          ) : null}
          {art ? <View style={styles.art}>{art}</View> : null}
          {title ? (
            <Text style={[clayModal.title, styles.title]} accessibilityRole="header">
              {title}
            </Text>
          ) : null}
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
};


const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 440,
    paddingTop: 28,
    paddingBottom: 22,
    paddingHorizontal: 22,
    alignItems: 'center',
  },
  close: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 2,
  },
  art: {
    marginBottom: 8,
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    lineHeight: 32,
    textAlign: 'center',
    marginBottom: 10,
    paddingHorizontal: 32,
  },
});
