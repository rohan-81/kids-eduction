import React, { useEffect, useRef } from 'react';
import { View, Animated, Platform, StyleSheet, ViewStyle } from 'react-native';
import { useScreenActive } from '../../hooks/useScreenActive';
import { useReduceMotion } from '../../hooks/useReduceMotion';

const useNativeDriver = Platform.OS !== 'web';

function useSkeletonPulse(enabled: boolean = true) {
  const pulse = useRef(new Animated.Value(0.6)).current;
  const isActive = useScreenActive();
  const reduceMotion = useReduceMotion();

  useEffect(() => {
    if (!enabled || !isActive || reduceMotion) {
      pulse.setValue(0.65);
      return;
    }
    pulse.setValue(0.45);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.9,
          duration: 700,
          useNativeDriver,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, enabled, isActive, reduceMotion]);

  return pulse;
}

interface SkeletonCardProps {
  height?: number;
  width?: number | `${number}%`;
  borderRadius?: number;
  style?: ViewStyle;
  sharedPulse?: Animated.Value;
}

/**
 * Kid-friendly soft pulsing skeleton placeholder card for heavy lists.
 */
export const SkeletonCard: React.FC<SkeletonCardProps> = ({
  height = 132,
  width = '100%',
  borderRadius = 22,
  style,
  sharedPulse,
}) => {
  const ownPulse = useSkeletonPulse(!sharedPulse);
  const pulse = sharedPulse ?? ownPulse;

  return (
    <Animated.View
      style={[
        styles.card,
        {
          height,
          width,
          borderRadius,
          opacity: pulse,
        },
        style,
      ]}
    >
      <View style={styles.avatarPlaceholder} />
      <View style={styles.lineLong} />
      <View style={styles.lineShort} />
    </Animated.View>
  );
};

interface SkeletonGridProps {
  count?: number;
  columns?: 1 | 2;
  cardHeight?: number;
}

export const SkeletonGrid: React.FC<SkeletonGridProps> = ({
  count = 4,
  columns = 2,
  cardHeight = 140,
}) => {
  const sharedPulse = useSkeletonPulse();
  const items = Array.from({ length: count }, (_, idx) => idx);
  return (
    <View style={columns === 2 ? styles.gridTwo : styles.gridOne}>
      {items.map((idx) => (
        <SkeletonCard
          key={idx}
          height={cardHeight}
          width={columns === 2 ? '48%' : '100%'}
          sharedPulse={sharedPulse}
        />
      ))}
    </View>
  );
};

/** Pulsing game-screen skeleton matching HUD + prompt card + 4 options/balloons. */
export const GameQuestionSkeleton: React.FC<{ isBalloonPop?: boolean }> = ({
  isBalloonPop = false,
}) => {
  const pulse = useSkeletonPulse();
  return (
    <Animated.View style={[styles.gameWrap, { opacity: pulse }]}>
      <View style={styles.gameHudBar}>
        <View style={styles.gameHudTop}>
          <View style={styles.hudHeartsBlock} />
          <View style={styles.hudPillBlock} />
          <View style={styles.hudPillBlock} />
        </View>
        <View style={styles.hudMeterBlock} />
      </View>

      <View style={styles.gamePromptBox}>
        <View style={styles.lineLong} />
        <View style={styles.promptVisualCircle} />
        <View style={styles.lineShort} />
      </View>

      <View style={styles.gameOptionsGrid}>
        {[0, 1, 2, 3].map((idx) => (
          <View
            key={idx}
            style={isBalloonPop ? styles.balloonPlaceholder : styles.optionPlaceholder}
          />
        ))}
      </View>
    </Animated.View>
  );
};

/** Pulsing adventure-map skeleton matching hero banner + winding island path nodes. */
export const AdventureMapSkeleton: React.FC = () => {
  const pulse = useSkeletonPulse();
  const offsets = [0, 48, 0, -48, 0];
  return (
    <Animated.View style={[styles.advWrap, { opacity: pulse }]}>
      <View style={styles.advHero} />
      <View style={styles.advPathCol}>
        {offsets.map((offsetX, idx) => (
          <View
            key={idx}
            style={[styles.advNodeRow, { transform: [{ translateX: offsetX }] }]}
          >
            <View style={styles.advNodeCircle} />
            <View style={styles.advNodePill} />
          </View>
        ))}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  gridTwo: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
    width: '100%',
    paddingVertical: 6,
  },
  gridOne: {
    gap: 12,
    width: '100%',
    paddingVertical: 6,
  },
  card: {
    backgroundColor: '#F4EFFA',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: '#E6DCF2',
    padding: 16,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E4DAF2',
  },
  lineLong: {
    width: '72%',
    height: 12,
    borderRadius: 6,
    backgroundColor: '#E4DAF2',
  },
  lineShort: {
    width: '48%',
    height: 10,
    borderRadius: 5,
    backgroundColor: '#E4DAF2',
  },
  gameWrap: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 12,
  },
  gameHudBar: {
    backgroundColor: '#F4EFFA',
    borderRadius: 22,
    padding: 12,
    gap: 10,
  },
  gameHudTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hudHeartsBlock: {
    width: 96,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E4DAF2',
  },
  hudPillBlock: {
    width: 58,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#E4DAF2',
    marginLeft: 'auto',
  },
  hudMeterBlock: {
    width: '100%',
    height: 14,
    borderRadius: 7,
    backgroundColor: '#E4DAF2',
  },
  gamePromptBox: {
    backgroundColor: '#F4EFFA',
    borderRadius: 22,
    paddingVertical: 18,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 12,
  },
  promptVisualCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#E4DAF2',
  },
  gameOptionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  optionPlaceholder: {
    width: '48%',
    height: 70,
    borderRadius: 22,
    backgroundColor: '#F4EFFA',
  },
  balloonPlaceholder: {
    width: '46%',
    height: 112,
    borderRadius: 54,
    backgroundColor: '#F4EFFA',
    alignSelf: 'center',
  },
  advWrap: {
    flex: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 16,
  },
  advHero: {
    width: '100%',
    height: 144,
    borderRadius: 24,
    backgroundColor: '#F4EFFA',
  },
  advPathCol: {
    alignItems: 'center',
    gap: 18,
    paddingTop: 6,
  },
  advNodeRow: {
    alignItems: 'center',
    gap: 6,
  },
  advNodeCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F4EFFA',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: '#E6DCF2',
  },
  advNodePill: {
    width: 96,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#E4DAF2',
  },
});

