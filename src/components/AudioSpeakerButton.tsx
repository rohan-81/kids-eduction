import React, { useState, useEffect, useRef } from 'react';
import { TouchableOpacity, Text, StyleSheet, View, ActivityIndicator } from 'react-native';
import { colors } from '../theme/colors';
import { radii, shadows, spacing } from '../theme/spacing';
import { audioService } from '../services/audioService';

import { AppIcon } from './AppIcon';

interface AudioSpeakerButtonProps {
  onPress: () => void;
  size?: number;
  label?: string;
  labelColor?: string;
  testID?: string;
}

export const AudioSpeakerButton: React.FC<AudioSpeakerButtonProps> = ({
  onPress,
  size = 56,
  label,
  labelColor,
  testID,
}) => {
  const [isPressing, setIsPressing] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsub = audioService.addSpeechLoadingListener(setIsAudioLoading);
    return () => {
      unsub();
      if (pressTimerRef.current) {
        clearTimeout(pressTimerRef.current);
        pressTimerRef.current = null;
      }
    };
  }, []);

  const handlePress = () => {
    setIsPressing(true);
    onPress();
    if (pressTimerRef.current) clearTimeout(pressTimerRef.current);
    pressTimerRef.current = setTimeout(() => {
      pressTimerRef.current = null;
      setIsPressing(false);
    }, 500);
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={label}
        activeOpacity={0.7}
        style={[
          styles.button,
          shadows.card,
          {
            width: size,
            height: size,
            borderRadius: radii.full,
            backgroundColor: isPressing || isAudioLoading ? '#E9D5FF' : '#F3E8FF',
            borderColor: '#DDD6FE',
          },
        ]}
        testID={testID}
      >
        {isAudioLoading ? (
          <ActivityIndicator size="small" color="#7C3AED" />
        ) : (
          <AppIcon name="speaker" size={Math.round(size * 0.52)} />
        )}
      </TouchableOpacity>
      {label ? <Text style={[styles.label, labelColor && { color: labelColor }]}>{label}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.sm,
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.white,
  },
  label: {
    marginTop: spacing.xs,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
