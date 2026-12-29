import React, { useEffect, useRef, useState } from 'react';
import { Animated, LayoutChangeEvent, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { clayInk, clayTones } from '../../theme/clayTheme';
import { GoldCoinIcon } from '../common/GoldCoinIcon';
import { StarArt } from '../art3d/Art3D';
import { formatNumberDigits } from '../../utils/languageData';
import type { AppLanguage } from '../../types';

const useNative = Platform.OS !== 'web';

/** Lives counter ❤️❤️❤️: the heart that is lost pops and fades to grey. */
export const HeartMeter: React.FC<{ lives: number; max?: number; size?: number }> = ({ lives, max = 3, size = 22 }) => {
  const popsRef = useRef<Animated.Value[]>(Array.from({ length: max }, () => new Animated.Value(1)));
  while (popsRef.current.length < max) {
    popsRef.current.push(new Animated.Value(1));
  }
  const pops = popsRef.current.slice(0, max);
  const prev = useRef(lives);

  useEffect(() => {
    if (lives < prev.current) {
      for (let i = lives; i < prev.current && i < max; i++) {
        popsRef.current[i]?.setValue(1.6);
        if (popsRef.current[i]) {
          Animated.spring(popsRef.current[i], { toValue: 1, friction: 3, tension: 140, useNativeDriver: useNative }).start();
        }
      }
    }
    prev.current = lives;
  }, [lives, max]);

  return (
    <View style={styles.row} accessibilityRole="text" accessibilityLabel={`${lives} of ${max} lives`}>
      {pops.map((scale, i) => (
        <Animated.View key={i} style={{ transform: [{ scale }] }}>
          <Svg width={Math.round(size * 1.3)} height={Math.round(size * 1.2)} viewBox="0 0 24 22">
            <Path
              d="M12 21C5 15 1 11 1 6.5A5.5 5.5 0 0 1 12 4a5.5 5.5 0 0 1 11 2.5C23 11 19 15 12 21z"
              fill={i < lives ? '#FF5468' : '#E1DDEE'}
            />
            {i < lives ? (
              <>
                <Path d="M12 21C7.5 17.2 4.6 14.4 3 11.8C6 15 9 16.6 12 17.4C15 16.6 18 15 21 11.8C19.4 14.4 16.5 17.2 12 21z" fill="#D9364B" opacity={0.55} />
                <Ellipse cx="7" cy="6.5" rx="2.6" ry="1.6" fill="#FFFFFF" opacity={0.75} />
              </>
            ) : null}
          </Svg>
        </Animated.View>
      ))}
    </View>
  );
};

/** Level progress meter with a star track. `value` is 0..1. */
export const StarMeter: React.FC<{ value: number; label?: string }> = ({ value, label }) => {
  const fillAnim = useRef(new Animated.Value(0)).current;
  const [trackWidth, setTrackWidth] = useState(0);
  const pct = Math.max(0, Math.min(1, value || 0));

  useEffect(() => {
    Animated.spring(fillAnim, { toValue: pct, friction: 7, tension: 60, useNativeDriver: useNative }).start();
  }, [pct, fillAnim]);

  const handleTrackLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && w !== trackWidth) setTrackWidth(w);
  };

  const half = trackWidth / 2;
  const translateX = fillAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-half, 0],
  });

  const filledStars = pct >= 1 ? 3 : pct >= 0.66 ? 2 : pct >= 0.33 ? 1 : 0;

  return (
    <View style={styles.meterWrap}>
      <View style={styles.meterTrack} onLayout={handleTrackLayout}>
        <Animated.View
          style={[
            styles.meterFill,
            styles.meterFillLip,
            {
              width: trackWidth > 0 ? trackWidth : '100%',
              transform: [{ translateX }, { scaleX: fillAnim }],
            },
          ]}
        />
        {label ? <Text style={styles.meterLabel}>{label}</Text> : null}
      </View>
      <View style={styles.row}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={i >= filledStars && styles.lost}>
            <StarArt size={22} />
          </View>
        ))}
      </View>
    </View>
  );
};

/** Floating "+N 🪙" award that rises and fades each time `trigger` changes. */
export const CoinBurst: React.FC<{ amount: number; trigger: number; language?: AppLanguage }> = ({
  amount,
  trigger,
  language = 'en',
}) => {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!trigger) return;
    t.setValue(0);
    Animated.timing(t, { toValue: 1, duration: 1100, useNativeDriver: useNative }).start();
  }, [trigger, t]);

  if (!trigger) return null;
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [0, -70] });
  const opacity = t.interpolate({ inputRange: [0, 0.15, 0.75, 1], outputRange: [0, 1, 1, 0] });
  const scale = t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.6, 1.25, 1] });

  return (
    <Animated.View pointerEvents="none" style={[styles.burst, { opacity, transform: [{ translateY }, { scale }, { rotate: '-6deg' }] }]}>
      <GoldCoinIcon size={22} />
      <Text style={styles.burstText}>+{formatNumberDigits(amount, language)}</Text>
    </Animated.View>
  );
};

const green = clayTones.green;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  lost: {
    opacity: 0.28,
  },
  meterWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  meterTrack: {
    flex: 1,
    height: 24,
    borderRadius: 12,
    // Recessed clay well: darker inner top edge, white rim below.
    backgroundColor: '#F3EEFA',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderTopColor: '#E2D8F0',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  meterFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: green.c,
    borderRadius: 11,
  },
  meterFillLip: {
    borderTopWidth: 2,
    borderTopColor: green.hi,
    borderBottomWidth: 4,
    borderBottomColor: green.d,
  },
  meterLabel: {
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '900',
    color: clayInk.ink,
    textShadowColor: 'rgba(255,255,255,0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  meterStar: {
    fontSize: 16,
  },
  burst: {
    position: 'absolute',
    alignSelf: 'center',
    top: '38%',
    backgroundColor: green.c,
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderTopWidth: 2,
    borderTopColor: green.hi,
    borderBottomWidth: 5,
    borderBottomColor: green.d,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    zIndex: 50,
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 8,
  },
  burstText: {
    fontSize: 24,
    fontWeight: '900',
    color: '#FFFFFF',
    textShadowColor: green.d,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 1,
  },
});
