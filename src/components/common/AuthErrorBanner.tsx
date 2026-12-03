import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { WarningIcon } from '../fun';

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
        <WarningIcon size={17} color="#E11D48" strokeWidth={2.5} />
      </View>
      <Text style={styles.messageText}>{message.trim()}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF1F2',
    borderWidth: 1.5,
    borderColor: '#FECDD3',
    borderLeftWidth: 4,
    borderLeftColor: '#E11D48',
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 13,
    marginBottom: 16,
    gap: 11,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  messageText: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '500',
    color: '#9F1239',
  },
});
