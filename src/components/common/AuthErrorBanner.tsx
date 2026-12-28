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
    backgroundColor: '#FFF0EE',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: '#F5C2BC',
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 16,
    gap: 11,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 3,
    borderBottomColor: '#F5C2BC',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  messageText: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
    color: '#A32A1C',
  },
});
