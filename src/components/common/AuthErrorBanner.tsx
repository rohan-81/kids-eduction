import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { WarningIcon } from '../fun';
import { cloudColors, cloudFontFor, cloudShadow } from '../../theme/cloudTheme';

interface AuthErrorBannerProps {
  message?: string | null;
  testID?: string;
  style?: ViewStyle;
}

/**
 * Unified Kid-friendly error banner for Login, Registration, and Password Reset flows.
 */
export const AuthErrorBanner: React.FC<AuthErrorBannerProps> = ({ message, testID, style }) => {
  if (!message || !message.trim()) return null;

  return (
    <View
      style={[styles.banner, style]}
      testID={testID}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <View style={styles.iconCircle}>
        <WarningIcon size={18} color={cloudColors.heart} strokeWidth={2.4} />
      </View>
      <Text style={[styles.messageText, cloudFontFor(message, 'semibold')]}>{message.trim()}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF1F4',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 16,
    gap: 12,
    ...cloudShadow.small,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: cloudColors.rose,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  messageText: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    lineHeight: 21,
    color: '#B4233F',
  },
});
