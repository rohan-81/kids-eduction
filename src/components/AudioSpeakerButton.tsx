import React, { useState, useEffect, useRef } from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { spacing } from '../theme/spacing';
import { clayInk, clayTones } from '../theme/clayTheme';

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
  const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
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

  const lip = Math.max(4, Math.round(size * 0.09));

  return (
    <View style={styles.container}>
      <TouchableOpacity
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={label}
        activeOpacity={0.85}
        style={{ width: size, height: size + lip }}
        testID={testID}
      >
        {/* Coral clay speaker: soft halo ring, darker lip, face lit from the top-left; sinks while pressed. */}
        <View pointerEvents="none" style={[styles.halo, { width: size + 14, height: size + 14, borderRadius: (size + 14) / 2, top: -7, left: -7 }]} />
        <View pointerEvents="none" style={[styles.lip, { width: size, height: size, borderRadius: size / 2, top: lip }]} />
        <View
          style={[
            styles.face,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              transform: [{ translateY: isPressing ? lip - 1 : 0 }, { scale: isPressing ? 0.96 : 1 }],
            },
          ]}
        >
          <Svg width={Math.round(size * 0.5)} height={Math.round(size * 0.5)} viewBox="0 0 24 24">
            <Path d="M3 9h4l5-4v14l-5-4H3z" fill="#FFFFFF" />
            <Path d="M15 8.5a5 5 0 0 1 0 7M17.5 6a8.5 8.5 0 0 1 0 12" stroke="#FFFFFF" strokeWidth={2.2} fill="none" strokeLinecap="round" />
          </Svg>
        </View>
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
  halo: {
    position: 'absolute',
    borderWidth: 4,
    borderColor: 'rgba(255,117,99,0.22)',
  },
  lip: {
    position: 'absolute',
    left: 0,
    backgroundColor: clayTones.coral.d,
  },
  face: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: clayTones.coral.c,
    borderTopWidth: 2.5,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderTopColor: clayTones.coral.hi,
    borderLeftColor: clayTones.coral.hi,
    borderBottomColor: clayTones.coral.lo,
  },
  label: {
    marginTop: spacing.xs,
    fontSize: 15,
    fontWeight: '800',
    color: clayInk.sub,
  },
});
