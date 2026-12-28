import React, { useEffect, useId, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Ellipse, Path, RadialGradient, Stop, Circle } from 'react-native-svg';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { ClaySparkle } from '../clay/ClaySparkle';
import { mixHex } from './gameColors';

const useNative = Platform.OS !== 'web';

/** Five rubber shards that fly out when the balloon pops (angle in degrees, reach multiplier). */
const SHARDS = [
  { a: -90, r: 1 },
  { a: -18, r: 0.9 },
  { a: 54, r: 1.05 },
  { a: 126, r: 0.95 },
  { a: 198, r: 1 },
];
const SPARKS = [
  { x: -0.42, y: -0.36, s: 20 },
  { x: 0.44, y: -0.3, s: 16 },
  { x: -0.38, y: 0.34, s: 14 },
  { x: 0.4, y: 0.38, s: 18 },
];

export interface GlossyBalloonProps {
  /** Base colour; the shine, shading, knot and outline are derived from it. */
  color: string;
  label: string;
  /** Balloon cell width in dp. */
  width: number;
  /** Position in the row: staggers the rise and de-syncs the sway. */
  index?: number;
  /** This balloon was tapped and the answer was right: play the pop sequence. */
  popped?: boolean;
  /** This balloon was tapped and the answer was wrong: shake, no pop. */
  wrong?: boolean;
  /** Reveal this balloon as the right one (after a wrong tap). */
  reveal?: boolean;
  /** Dim it (answered, not involved). */
  dimmed?: boolean;
  /** 0 -> 1 driver for the pop / shake (shared with the screen). */
  progress: Animated.Value;
  /** Badge drawn after the pop / shake (star or cross). */
  badge?: React.ReactNode;
}

/**
 * Glossy 3D clay balloon (A2): radial-gradient body, bounce light, gloss + dot highlight,
 * knot and curly string; the letter is white with a dark outline so it reads on any colour.
 * Rises in once, sways on a native-driver loop (stops with Reduce Motion), pops into shards.
 */
export const GlossyBalloon: React.FC<GlossyBalloonProps> = ({
  color,
  label,
  width,
  index = 0,
  popped = false,
  wrong = false,
  reveal = false,
  dimmed = false,
  progress,
  badge,
}) => {
  const reduceMotion = useReduceMotion();
  const rawId = useId();
  const gid = `bl${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const rise = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const sway = useRef(new Animated.Value(0.5)).current;

  const height = Math.round(width * 1.5);
  const bodyH = Math.round(height * (104 / 150));
  const hi = mixHex(color, '#FFFFFF', 0.5);
  const lo = mixHex(color, '#1A1040', 0.28);
  const edge = mixHex(color, '#1A1040', 0.45);
  const knot = mixHex(color, '#1A1040', 0.2);

  useEffect(() => {
    if (reduceMotion) {
      rise.setValue(1);
      return;
    }
    rise.setValue(0);
    const anim = Animated.timing(rise, {
      toValue: 1,
      duration: 900,
      delay: index * 130,
      easing: Easing.out(Easing.back(1.2)),
      useNativeDriver: useNative,
    });
    anim.start();
    return () => anim.stop();
  }, [reduceMotion, index, rise]);

  useEffect(() => {
    if (reduceMotion) return;
    const half = 1300 + (index % 4) * 170;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sway, { toValue: 1, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
        Animated.timing(sway, { toValue: 0, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
      ])
    );
    sway.setValue(index % 2 ? 0.2 : 0.8);
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, index, sway]);

  const flip = index % 2 ? -1 : 1;
  const rotate = sway.interpolate({ inputRange: [0, 1], outputRange: [`${-4 * flip}deg`, `${4 * flip}deg`] });
  const counter = sway.interpolate({ inputRange: [0, 1], outputRange: [`${2 * flip}deg`, `${-2 * flip}deg`] });
  const drift = sway.interpolate({ inputRange: [0, 1], outputRange: [-5 * flip, 5 * flip] });
  const riseY = rise.interpolate({ inputRange: [0, 1], outputRange: [260, 0] });
  const riseOpacity = rise.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] });

  // Pop: squash (0-0.14) then the body is gone; shake for a wrong tap.
  const bodyStyle = popped
    ? {
        opacity: progress.interpolate({ inputRange: [0, 0.14, 0.2, 1], outputRange: [1, 1, 0, 0] }),
        transform: [
          { scaleX: progress.interpolate({ inputRange: [0, 0.14, 1], outputRange: [1, 1.14, 1.3] }) },
          { scaleY: progress.interpolate({ inputRange: [0, 0.14, 1], outputRange: [1, 0.86, 1.2] }) },
        ],
      }
    : null;
  const shakeStyle = wrong
    ? {
        transform: [
          {
            translateX: progress.interpolate({
              inputRange: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 1],
              outputRange: [0, -12, 12, -10, 8, -4, 0],
            }),
          },
        ],
      }
    : null;
  const letterDrop = popped
    ? {
        transform: [
          { translateY: progress.interpolate({ inputRange: [0, 0.2, 0.7, 1], outputRange: [0, 0, 26, 20] }) },
          { scale: progress.interpolate({ inputRange: [0, 0.2, 0.7, 1], outputRange: [1, 1, 1.22, 1.12] }) },
        ],
      }
    : null;

  const clean = label.trim();
  const len = Array.from(clean).length;
  const fontSize = Math.max(
    16,
    Math.round(len <= 2 ? width * 0.46 : len <= 4 ? width * 0.27 : len <= 7 ? width * 0.19 : width * 0.15)
  );
  const outline = Math.max(1.5, Math.round(fontSize * 0.07));
  const offsets = [
    [-outline, 0],
    [outline, 0],
    [0, -outline],
    [0, outline],
    [-outline * 0.7, -outline * 0.7],
    [outline * 0.7, -outline * 0.7],
    [-outline * 0.7, outline * 0.7],
    [outline * 0.7, outline * 0.7],
  ];
  const textBase = [styles.letter, { fontSize, lineHeight: Math.round(fontSize * 1.32) }];
  const letterBox = { width: width * 0.84, height: bodyH };

  return (
    <Animated.View
      style={[
        { width, height },
        { opacity: riseOpacity, transform: [{ translateY: riseY }] },
      ]}
    >
      <View style={{ width, height, opacity: dimmed ? 0.45 : 1 }}>
        <Animated.View
          style={[
            styles.fill,
            shakeStyle,
            { transformOrigin: 'bottom' as const },
            !popped && !wrong ? { transform: [{ translateX: drift }, { rotate }] } : null,
          ]}
        >
          {reveal ? <View pointerEvents="none" style={[styles.revealGlow, { width: width * 1.04, height: bodyH * 1.04, borderRadius: width }]} /> : null}
          <Animated.View style={[styles.fill, bodyStyle]}>
            <Svg width={width} height={height} viewBox="0 0 100 150">
              <Defs>
                <RadialGradient id={`${gid}b`} cx="36%" cy="28%" r="78%">
                  <Stop offset="0" stopColor={hi} />
                  <Stop offset="0.45" stopColor={color} />
                  <Stop offset="1" stopColor={lo} />
                </RadialGradient>
                <RadialGradient id={`${gid}l`} cx="78%" cy="82%" r="40%">
                  <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.32" />
                  <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Path
                d="M50 2 C80 2 97 26 97 52 C97 80 72 100 54 104 L46 104 C28 100 3 80 3 52 C3 26 20 2 50 2 Z"
                fill={`url(#${gid}b)`}
              />
              <Path
                d="M50 2 C80 2 97 26 97 52 C97 80 72 100 54 104 L46 104 C28 100 3 80 3 52 C3 26 20 2 50 2 Z"
                fill={`url(#${gid}l)`}
              />
              <Ellipse cx="29" cy="27" rx="10" ry="17" fill="#FFFFFF" opacity="0.5" transform="rotate(-32 29 27)" />
              <Circle cx="44" cy="13" r="3.6" fill="#FFFFFF" opacity="0.85" />
              <Path d="M43 112 L50 102 L57 112 Q50 115 43 112 Z" fill={knot} />
              <Path
                d="M50 113 C43 121 57 128 50 135 C44 141 55 145 50 149"
                stroke="#8A84B8"
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
              />
            </Svg>
          </Animated.View>

          {/* Letter: white glyph, dark outline (8 offset copies) + soft drop shadow; stays upright. */}
          <Animated.View
            pointerEvents="none"
            style={[styles.letterWrap, letterBox, !popped && !wrong ? { transform: [{ rotate: counter }] } : null, letterDrop]}
          >
            <View style={styles.letterInner}>
              <Text
                style={[textBase, styles.abs, { color: 'rgba(30,20,70,0.28)', top: outline + 3, left: 0, right: 0 }]}
                numberOfLines={2}
                adjustsFontSizeToFit
              >
                {clean}
              </Text>
              {offsets.map(([dx, dy], i) => (
                <Text
                  key={i}
                  style={[textBase, styles.abs, { color: edge, left: dx, right: -dx, top: dy }]}
                  numberOfLines={2}
                  adjustsFontSizeToFit
                >
                  {clean}
                </Text>
              ))}
              <Text style={textBase} numberOfLines={2} adjustsFontSizeToFit>
                {clean}
              </Text>
            </View>
          </Animated.View>
        </Animated.View>

        {popped ? (
          <View pointerEvents="none" style={[styles.burst, { height: bodyH }]}>
            {/* white-gold flash */}
            <Animated.View
              style={[
                styles.flash,
                {
                  width: width * 0.9,
                  height: width * 0.9,
                  borderRadius: width,
                  opacity: progress.interpolate({ inputRange: [0, 0.12, 0.2, 0.7], outputRange: [0, 0, 0.95, 0] }),
                  transform: [{ scale: progress.interpolate({ inputRange: [0, 0.14, 0.7], outputRange: [0.4, 0.4, 1.35] }) }],
                },
              ]}
            />
            {/* dotted gold ring */}
            <Animated.View
              style={[
                styles.ring,
                {
                  width: width * 0.9,
                  height: width * 0.9,
                  borderRadius: width,
                  opacity: progress.interpolate({ inputRange: [0, 0.14, 0.5, 1], outputRange: [0, 1, 0.9, 0] }),
                  transform: [{ scale: progress.interpolate({ inputRange: [0, 0.14, 1], outputRange: [0.5, 0.6, 1.45] }) }],
                },
              ]}
            />
            {SHARDS.map((s, i) => {
              const rad = (s.a * Math.PI) / 180;
              const reach = width * 0.75 * s.r;
              return (
                <Animated.View
                  key={i}
                  style={[
                    styles.shard,
                    {
                      backgroundColor: i % 2 ? color : lo,
                      opacity: progress.interpolate({ inputRange: [0, 0.14, 0.2, 0.8, 1], outputRange: [0, 0, 1, 1, 0] }),
                      transform: [
                        { translateX: progress.interpolate({ inputRange: [0, 0.14, 1], outputRange: [0, 0, Math.cos(rad) * reach] }) },
                        { translateY: progress.interpolate({ inputRange: [0, 0.14, 1], outputRange: [0, 0, Math.sin(rad) * reach + 18] }) },
                        { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(i % 2 ? -1 : 1) * 260}deg`] }) },
                      ],
                    },
                  ]}
                />
              );
            })}
            {SPARKS.map((p, i) => (
              <ClaySparkle
                key={i}
                size={p.s}
                color={i % 2 ? '#FFFFFF' : '#FFD84A'}
                style={{
                  left: width / 2 + p.x * width - p.s / 2,
                  top: bodyH / 2 + p.y * width - p.s / 2,
                }}
                twinkle={progress.interpolate({ inputRange: [0, 0.2, 0.55, 1], outputRange: [0, 0, 1, 0] })}
              />
            ))}
          </View>
        ) : null}

        {badge && (popped || wrong || reveal) ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.badge,
              reveal && !popped && !wrong
                ? null
                : {
                    opacity: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1] }),
                    transform: [{ scale: progress.interpolate({ inputRange: [0, 0.5, 0.8, 1], outputRange: [0.3, 0.3, 1.15, 1] }) }],
                  },
            ]}
          >
            {badge}
          </Animated.View>
        ) : null}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
  },
  abs: {
    position: 'absolute',
  },
  letterInner: {
    position: 'relative',
    alignSelf: 'stretch',
  },
  letterWrap: {
    position: 'absolute',
    top: 0,
    alignSelf: 'center',
    alignItems: 'stretch',
    justifyContent: 'center',
  },
  letter: {
    color: '#FFFFFF',
    fontWeight: '900',
    textAlign: 'center',
    includeFontPadding: false,
  },
  revealGlow: {
    position: 'absolute',
    top: -2,
    backgroundColor: 'rgba(127, 216, 108, 0.35)',
    borderWidth: 4,
    borderColor: '#7FD86C',
  },
  burst: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flash: {
    position: 'absolute',
    backgroundColor: '#FFF2B8',
  },
  ring: {
    position: 'absolute',
    borderWidth: 4,
    borderStyle: 'dotted',
    borderColor: '#FFC21A',
  },
  shard: {
    position: 'absolute',
    width: 16,
    height: 12,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 9,
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -4,
  },
});
