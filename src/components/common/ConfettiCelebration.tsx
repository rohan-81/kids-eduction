import React, { useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Animated,
  useWindowDimensions,
  Platform,
  Easing,
} from 'react-native';
import Svg, { Path, Circle, Rect, Defs, RadialGradient, Stop } from 'react-native-svg';
import { AppLanguage } from '../../types';
import { soundEffects } from '../../services/soundEffects';
import { audioService } from '../../services/audioService';

interface ConfettiCelebrationProps {
  visible: boolean;
  language?: AppLanguage;
  onComplete?: () => void;
  speakPraise?: boolean;
}

/** Cloud Glass confetti: peach, indigo, gold, mint, rose, sky (P3 reward popup). */
const PARTICLE_COLORS = ['#F9A877', '#7C79E6', '#FFC23D', '#4CC38A', '#FF6B81', '#7DB7FF', '#9C99F2'];

interface ParticleData {
  id: number;
  startX: number;
  angle: number;
  dist: number;
  color: string;
  shape: 'star' | 'circle' | 'rect' | 'diamond';
  size: number;
  swayDir: number;
  spinDegrees: number;
  anim: Animated.Value;
}

export const ConfettiCelebration: React.FC<ConfettiCelebrationProps> = ({
  visible,
  language = 'en',
  onComplete,
  speakPraise = true,
}) => {
  const { width, height } = useWindowDimensions();
  const particlesRef = useRef<ParticleData[]>([]);
  const flash = useRef(new Animated.Value(0)).current;

  if (particlesRef.current.length === 0) {
    const list: ParticleData[] = [];
    const count = 24;
    const shapes: ('star' | 'circle' | 'rect' | 'diamond')[] = ['star', 'circle', 'rect', 'diamond'];
    for (let i = 0; i < count; i++) {
      list.push({
        id: i,
        startX: (i / count) * 100 + ((i % 3) - 1) * 2,
        angle: (i / count) * Math.PI * 2 + ((i * 37) % 10) * 0.05,
        dist: 0.55 + ((i * 53) % 10) * 0.05,
        color: PARTICLE_COLORS[i % PARTICLE_COLORS.length],
        shape: shapes[i % shapes.length],
        size: 11 + (i % 6) * 2,
        swayDir: i % 2 === 0 ? 1 : -1,
        spinDegrees: 360 + (i % 4) * 180,
        anim: new Animated.Value(0),
      });
    }
    particlesRef.current = list;
  }

  useEffect(() => {
    if (!visible) return;

    soundEffects.playLevelUp();
    if (speakPraise) {
      audioService.speakCelebration(language);
    }

    const animations = particlesRef.current.map((p, idx) => {
      p.anim.setValue(0);
      const delay = (idx % 6) * 35;
      const duration = 1450 + (idx % 4) * 120;

      return Animated.timing(p.anim, {
        toValue: 1,
        duration,
        delay,
        easing: Easing.out(Easing.quad),
        useNativeDriver: Platform.OS !== 'web',
      });
    });

    flash.setValue(0);
    animations.push(
      Animated.timing(flash, { toValue: 1, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' })
    );

    Animated.parallel(animations).start(() => {
      if (onComplete) onComplete();
    });
  }, [visible, language, onComplete, speakPraise, flash]);

  if (!visible) return null;

  const cx = width / 2;
  const cy = height * 0.36;
  const flashSize = Math.min(width, 520) * 0.9;

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 999, elevation: 999 }]} pointerEvents="none">
      {/* White-gold flash at the burst centre (one SVG radial, no blur). */}
      <Animated.View
        style={[
          styles.flash,
          {
            left: cx - flashSize / 2,
            top: cy - flashSize / 2,
            width: flashSize,
            height: flashSize,
            opacity: flash.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
            transform: [{ scale: flash.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.3] }) }],
          },
        ]}
      >
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="confettiFlash" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
              <Stop offset="0.3" stopColor="#F1EFFF" stopOpacity="0.85" />
              <Stop offset="0.7" stopColor="#C9C6F7" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#confettiFlash)" />
        </Svg>
      </Animated.View>
      {particlesRef.current.map((p) => {
        // Radial burst out of the centre, then gravity pulls the pieces down with a flutter.
        const reach = Math.min(width, 520) * p.dist;
        const bx = Math.cos(p.angle) * reach;
        const by = Math.sin(p.angle) * reach * 0.9;
        const translateY = p.anim.interpolate({
          inputRange: [0, 0.3, 1],
          outputRange: [0, by, by + height * 0.65],
        });
        const translateX = p.anim.interpolate({
          inputRange: [0, 0.3, 0.65, 1],
          outputRange: [0, bx, bx + p.swayDir * 18, bx - p.swayDir * 10],
        });
        const rotate = p.anim.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', `${p.spinDegrees}deg`],
        });
        const opacity = p.anim.interpolate({
          inputRange: [0, 0.75, 1],
          outputRange: [1, 1, 0],
        });

        return (
          <Animated.View
            key={p.id}
            style={[
              styles.particleWrap,
              {
                left: cx,
                top: cy,
                opacity,
                transform: [
                  { translateY },
                  { translateX },
                  { rotate },
                ],
              },
            ]}
          >
            {p.shape === 'star' ? (
              <Svg width={p.size} height={p.size} viewBox="0 0 24 24">
                <Path
                  d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"
                  fill={p.color}
                />
              </Svg>
            ) : p.shape === 'circle' ? (
              <Svg width={p.size} height={p.size} viewBox="0 0 24 24">
                <Circle cx="12" cy="12" r="8" fill={p.color} />
              </Svg>
            ) : p.shape === 'diamond' ? (
              <Svg width={p.size} height={p.size} viewBox="0 0 24 24">
                <Path d="M12 2L22 12L12 22L2 12Z" fill={p.color} />
              </Svg>
            ) : (
              <Svg width={p.size * 0.6} height={p.size * 1.3} viewBox="0 0 12 26">
                <Rect width="12" height="26" rx="4" fill={p.color} />
              </Svg>
            )}
          </Animated.View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  particleWrap: {
    position: 'absolute',
    zIndex: 9999,
  },
  flash: {
    position: 'absolute',
  },
});

