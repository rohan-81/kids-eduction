import { accessibilityText } from '../../localization/accessibility';
import { SettingsContext } from '../../context/AppContext';
import React, { useContext, useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  StyleProp,
  type ImageSourcePropType
} from 'react-native';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { KidTone } from '../../theme/kidTheme';
import { clayInk, clayTones, kidToClayTone } from '../../theme/clayTheme';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { soundEffects } from '../../services/soundEffects';
import { Glyph } from './KidIcons';
import { FloatingSparkles } from './FloatingSparkles';
import { ClaySparkle } from '../clay/ClaySparkle';
import { ICON_3D_STAR, ICONS_3D, STORY_CHARACTER_IMAGES } from '../../utils/imageHelper';
import * as Art from '../art3d/Art3D';
import { Remote3DImage } from '../common/Remote3DImage';
import { webStyle } from '../../utils/webStyle';
import type { ImageAsset } from '../../utils/remoteAssets';

/** Emblem emojis callers pass -> real 3D renders (characters) so no system emoji is drawn. */
const EMBLEM_IMAGES: Record<string, ImageAsset> = {
  '🦉': STORY_CHARACTER_IMAGES['🦉'],
  '🐻': STORY_CHARACTER_IMAGES['🐻'],
  '👶': STORY_CHARACTER_IMAGES['🐰'],
};
/** Emblem emojis -> crisp 3D vector art. */
const EMBLEM_ART: Record<string, React.FC<{ size?: number }>> = {
  '✏️': Art.PencilArt,
  '💪': Art.HeartArt,
  '❤️': Art.HeartArt,
  '👍': Art.StarArt,
  '✨': Art.StarArt,
  '🎉': Art.StarArt,
  '⏳': Art.ClockArt,
  '⏰': Art.ClockArt,
  '🛡️': Art.ShieldArt,
  '💬': Art.ChatBubbleArt,
  '🎁': Art.GiftArt,
  '🎮': Art.GamepadArt,
  '🎨': Art.PaletteArt,
  '🚀': Art.RocketArt,
  '🏅': Art.MedalArt,
  '📅': Art.CalendarArt,
  '🗺️': Art.TreasureMapArt,
  '🎒': Art.BackpackArt,
  '🔒': Art.KeyArt,
};
/** Emblem emojis -> SVG glyphs for system / warning popups. */
const EMBLEM_GLYPHS: Record<string, { name: 'trash' | 'warning' | 'lock'; color: string }> = {
  '🗑️': { name: 'trash', color: '#CF4232' },
  '⚠️': { name: 'warning', color: '#B86A00' },
};

const useNative = Platform.OS !== 'web';
const EMBLEM = 92;
/** Celebration header (rays + gold glow + big emblem) height. */
const HERO = 150;
const HERO_ART = 104;
const RAY_SIZE = 360;

/** Glow colour behind a celebration emblem. */
const GLOW: Record<KidTone, string> = {
  sky: '#8ED7FF',
  sun: '#FFD65A',
  coral: '#FFB0A3',
  mint: '#B5EBA6',
  lavender: '#CDBDFF',
  white: '#FFE48A',
};

const RAY_PATH = (() => {
  const R = RAY_SIZE / 2;
  return Array.from({ length: 16 }, (_, i) => {
    const a0 = (i * 22.5 * Math.PI) / 180;
    const a1 = ((i * 22.5 + 10) * Math.PI) / 180;
    return `M${R} ${R} L${(R + Math.cos(a0) * R).toFixed(1)} ${(R + Math.sin(a0) * R).toFixed(1)} L${(R + Math.cos(a1) * R).toFixed(1)} ${(R + Math.sin(a1) * R).toFixed(1)} Z`;
  }).join(' ');
})();

export interface KidModalProps {
  visible: boolean;
  /** Called by the ✕ badge, Android back button and (if enabled) backdrop tap. Omit to make the popup non-dismissable. */
  onClose?: () => void;
  /** Emoji shown in the popping top emblem (🏆 ⭐ 🛡️ 🎁 🦉 ...). */
  emblem?: string;
  /** High-resolution 3D asset or PNG image overriding raw emoji. */
  emblemImage?: ImageSourcePropType;
  /** React element (e.g. vector icon) overriding raw emoji. */
  emblemIcon?: React.ReactNode;
  tone?: KidTone;
  title?: string;
  subtitle?: string;
  children?: React.ReactNode;
  /** Celebration look (A2 reward): turning rays, gold glow, coral ribbon title, twinkles. */
  sparkles?: boolean;
  maxWidth?: number;
  scrollEnabled?: boolean;
  cardStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Shared A2 "Toy-box Clay" popup shell:
 *   - dim lilac backdrop that fades in, cream clay card (white rim, thick warm lip, one soft shadow)
 *     that springs in
 *   - default: round clay emblem in the tone colour popping out of the top edge
 *   - `sparkles` (victory / reward): slowly turning gold rays + glow behind a big emblem,
 *     a coral ribbon carrying the title across the card top, twinkling sparkles
 *   - white clay close badge with an ink ✕
 * Loops stop when the OS asks for reduced motion.
 */
export const KidModal: React.FC<KidModalProps> = ({
  visible,
  onClose,
  emblem,
  emblemImage,
  emblemIcon,
  tone = 'sun',
  title,
  subtitle,
  children,
  sparkles = false,
  maxWidth = 420,
  scrollEnabled = true,
  cardStyle,
  testID,
}) => {
  const language = useContext(SettingsContext)?.language ?? 'en';
  const reduceMotion = useReduceMotion();
  const clay = clayTones[kidToClayTone[tone] ?? 'yellow'];
  const fade = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const wobble = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;

  // Resolve 3D icon for common game/lesson emblems if no custom emblemImage is provided
  const resolvedImage =
    emblemImage ||
    (emblem === '🏆'
      ? ICONS_3D.trophy
      : emblem === '⭐' || emblem === '🌟'
        ? ICON_3D_STAR
        : emblem === '📖' || emblem === '📚'
          ? ICONS_3D.book
          : emblem === '💡'
            ? ICONS_3D.bulb
            : emblem === '🧠'
              ? ICONS_3D.brain
              : (emblem && EMBLEM_IMAGES[emblem]) || null);
  const vectorEmblem = !emblemIcon && emblem ? EMBLEM_ART[emblem] : undefined;
  const glyphEmblem = !emblemIcon && emblem ? EMBLEM_GLYPHS[emblem] : undefined;

  useEffect(() => {
    if (!visible) {
      fade.setValue(0);
      pop.setValue(0);
      return;
    }
    if (reduceMotion) {
      fade.setValue(1);
      pop.setValue(1);
      return;
    }
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 160,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.spring(pop, { toValue: 1, friction: 7, tension: 120, useNativeDriver: useNative }),
    ]).start();
    if (!useNative) return;
    const loops = [
      Animated.loop(
        Animated.sequence([
          Animated.timing(wobble, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
          Animated.timing(wobble, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
        ])
      ),
    ];
    if (sparkles) {
      loops.push(Animated.loop(Animated.timing(spin, { toValue: 1, duration: 24000, easing: Easing.linear, useNativeDriver: useNative })));
    }
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [visible, reduceMotion, sparkles, fade, pop, wobble, spin]);

  if (!visible) return null;

  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] });
  const emblemY = wobble.interpolate({ inputRange: [0, 1], outputRange: [0, -5] });
  const emblemRotate = wobble.interpolate({ inputRange: [0, 1], outputRange: ['-3deg', '3deg'] });
  const rayRotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  const close = () => {
    if (!onClose) return;
    soundEffects.playBubblePop();
    onClose();
  };

  const hasEmblem = Boolean(emblem || resolvedImage || emblemIcon);
  const celebrate = sparkles;
  const ribbon = celebrate && Boolean(title);
  const glow = GLOW[tone] ?? GLOW.sun;

  const renderEmblemArt = (big: boolean) =>
    resolvedImage ? (
      <Remote3DImage
        source={resolvedImage}
        style={big ? styles.heroImg : styles.emblemImg}
        fallback={emblem ? <Text style={{ fontSize: big ? 64 : 40 }}>{emblem}</Text> : null}
      />
    ) : emblemIcon ? (
      emblemIcon
    ) : vectorEmblem ? (
      React.createElement(vectorEmblem, { size: big ? 92 : 58 })
    ) : glyphEmblem ? (
      <Glyph name={glyphEmblem.name} size={big ? 60 : 40} color={glyphEmblem.color} strokeWidth={2.6} />
    ) : (
      <Text style={big ? styles.heroEmoji : styles.emblemEmoji}>{emblem}</Text>
    );

  const closeButton = onClose ? (
    <Pressable
      onPress={close}
      accessibilityRole="button"
      accessibilityLabel={accessibilityText(language, "Close")}
      hitSlop={8}
      style={({ pressed }) => [
        styles.closeBadge,
        celebrate ? styles.closeBadgeHero : styles.closeBadgeCard,
        pressed && styles.closeBadgePressed,
        webStyle({ cursor: 'pointer' }),
      ]}
    >
      <Glyph name="close" size={18} color={clayInk.ink} strokeWidth={3.4} />
    </Pressable>
  ) : null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose ? close : () => { }} statusBarTranslucent>
      <Animated.View style={[styles.backdrop, webStyle({ willChange: 'opacity' }), { opacity: fade }]} testID={testID}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ width: '100%', flex: 1 }}
        >
        <ScrollView
          scrollEnabled={scrollEnabled}
          style={!scrollEnabled ? webStyle({ overflowY: 'hidden' }) : undefined}
          contentContainerStyle={[
            styles.scroll,
            !scrollEnabled && styles.scrollCompact,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={[
              styles.cardWrap,
              celebrate ? styles.cardWrapHero : hasEmblem ? styles.cardWrapEmblem : null,
              webStyle({ willChange: 'transform' }),
              { maxWidth, transform: [{ scale }] },
            ]}
          >
            {celebrate ? (
              <View style={styles.hero} pointerEvents="none">
                <Animated.View style={[styles.rays, { transform: [{ rotate: rayRotate }] }]}>
                  <Svg width={RAY_SIZE} height={RAY_SIZE}>
                    <Defs>
                      <RadialGradient id="kidModalRayFade" cx="50%" cy="50%" rx="50%" ry="50%">
                        <Stop offset="0.12" stopColor={glow} stopOpacity="0.55" />
                        <Stop offset="0.62" stopColor={glow} stopOpacity="0" />
                      </RadialGradient>
                    </Defs>
                    <Path d={RAY_PATH} fill="url(#kidModalRayFade)" />
                  </Svg>
                </Animated.View>
                <View style={styles.heroGlow}>
                  <Svg width="100%" height="100%">
                    <Defs>
                      <RadialGradient id="kidModalGlow" cx="50%" cy="50%" rx="50%" ry="50%">
                        <Stop offset="0" stopColor="#FFF4C2" stopOpacity="0.95" />
                        <Stop offset="0.45" stopColor={glow} stopOpacity="0.55" />
                        <Stop offset="1" stopColor={glow} stopOpacity="0" />
                      </RadialGradient>
                    </Defs>
                    <Rect width="100%" height="100%" fill="url(#kidModalGlow)" />
                  </Svg>
                </View>
                <ClaySparkle size={22} color="#FFFFFF" style={{ top: 18, left: '20%' }} twinkle={reduceMotion ? undefined : wobble} />
                <ClaySparkle size={16} color="#FFE48A" style={{ top: 70, left: '12%' }} />
                <ClaySparkle size={20} color="#FFE48A" style={{ top: 26, right: '18%' }} />
                <ClaySparkle size={14} color="#FFFFFF" style={{ top: 92, right: '13%' }} twinkle={reduceMotion ? undefined : wobble} />
                {hasEmblem ? (
                  <Animated.View style={[styles.heroArt, { transform: [{ translateY: emblemY }, { rotate: emblemRotate }] }]}>
                    {renderEmblemArt(true)}
                  </Animated.View>
                ) : null}
              </View>
            ) : null}

            <View
              style={[
                styles.card,
                { paddingTop: ribbon ? 56 : celebrate ? 30 : hasEmblem ? EMBLEM / 2 + 18 : 30 },
                Platform.OS === 'web'
                  ? webStyle({ boxShadow: 'inset 2px 3px 0 rgba(255,255,255,0.7), 4px 16px 28px rgba(50, 35, 90, 0.26)' })
                  : styles.cardNativeShadow,
                cardStyle,
              ]}
              accessibilityViewIsModal
            >
              {celebrate ? <FloatingSparkles count={6} seed={7} size={14} opacity={0.45} /> : null}
              {title && !ribbon ? <Text style={styles.title} accessibilityRole="header">{title}</Text> : null}
              {subtitle ? <Text style={[styles.subtitle, ribbon && styles.subtitleHero]}>{subtitle}</Text> : null}
              {children}
            </View>

            {ribbon ? (
              <View style={styles.ribbonRow} pointerEvents="none">
                <Svg width={44} height={46} viewBox="0 0 44 46" style={[styles.ribbonTail, styles.ribbonTailLeft]}>
                  <Path d="M44 0 H0 L12 23 L0 46 H44 Z" fill={clayTones.coral.d} />
                </Svg>
                <Svg width={44} height={46} viewBox="0 0 44 46" style={[styles.ribbonTail, styles.ribbonTailRight]}>
                  <Path d="M0 0 H44 L32 23 L44 46 H0 Z" fill={clayTones.coral.d} />
                </Svg>
                <View style={styles.ribbon}>
                  <Text
                    style={styles.ribbonText}
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                    accessibilityRole="header"
                  >
                    {title}
                  </Text>
                </View>
              </View>
            ) : null}

            {!celebrate && hasEmblem ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.emblem,
                  { backgroundColor: clay.hi, borderBottomColor: clay.d },
                  { transform: [{ translateY: emblemY }, { rotate: emblemRotate }] },
                ]}
              >
                <View style={[styles.emblemInner, { backgroundColor: tone === 'white' ? '#FFFFFF' : clay.c }]} />
                <View style={styles.emblemGloss} />
                {renderEmblemArt(false)}
              </Animated.View>
            ) : null}

            {closeButton}
          </Animated.View>
        </ScrollView>
        </KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  );
};

const CARD_LIP = '#E2C9A4';

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(40, 30, 90, 0.66)',
  },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 40,
  },
  scrollCompact: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  cardWrap: {
    width: '100%',
  },
  cardWrapEmblem: {
    marginTop: EMBLEM / 2,
  },
  cardWrapHero: {
    marginTop: 0,
  },
  card: {
    backgroundColor: '#FFF6E8',
    borderRadius: 32,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 8,
    borderBottomColor: CARD_LIP,
    paddingHorizontal: 22,
    paddingBottom: 22,
    alignItems: 'center',
    overflow: 'hidden',
    gap: 12,
  },
  cardNativeShadow: {
    shadowColor: '#32235A',
    shadowOffset: { width: 4, height: 14 },
    shadowOpacity: 0.24,
    shadowRadius: 22,
    elevation: 12,
  },
  // Celebration header
  hero: {
    height: HERO,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rays: {
    position: 'absolute',
    width: RAY_SIZE,
    height: RAY_SIZE,
    top: HERO / 2 - RAY_SIZE / 2,
    alignSelf: 'center',
  },
  heroGlow: {
    position: 'absolute',
    width: 220,
    height: 200,
    top: HERO / 2 - 100,
    alignSelf: 'center',
  },
  heroArt: {
    width: HERO_ART + 16,
    height: HERO_ART + 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -14,
  },
  heroImg: {
    width: HERO_ART,
    height: HERO_ART,
  },
  heroEmoji: {
    fontSize: 72,
  },
  // Default round clay emblem
  emblem: {
    position: 'absolute',
    top: -EMBLEM / 2,
    alignSelf: 'center',
    width: EMBLEM,
    height: EMBLEM,
    borderRadius: EMBLEM / 2,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    borderBottomWidth: 8,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 14,
  },
  emblemInner: {
    position: 'absolute',
    left: 6,
    right: 0,
    top: 8,
    bottom: 0,
    borderTopLeftRadius: EMBLEM,
    borderTopRightRadius: EMBLEM,
    borderBottomLeftRadius: EMBLEM,
    borderBottomRightRadius: EMBLEM,
    opacity: 0.55,
  },
  emblemGloss: {
    position: 'absolute',
    top: 7,
    left: 14,
    width: 30,
    height: 14,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.6)',
    transform: [{ rotate: '-24deg' }],
  },
  emblemEmoji: {
    fontSize: 46,
  },
  emblemImg: {
    width: 58,
    height: 58,
    borderRadius: 14,
  },
  // Coral ribbon title (celebration)
  ribbonRow: {
    position: 'absolute',
    top: HERO - 28,
    left: -14,
    right: -14,
    alignItems: 'center',
  },
  ribbonTail: {
    position: 'absolute',
    top: 16,
  },
  ribbonTailLeft: {
    left: 0,
  },
  ribbonTailRight: {
    right: 0,
  },
  ribbon: {
    width: '86%',
    paddingHorizontal: 20,
    paddingVertical: 6,
    minHeight: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: clayTones.coral.c,
    borderTopWidth: 2.5,
    borderTopColor: clayTones.coral.hi,
    borderBottomWidth: 7,
    borderBottomColor: '#B9362A',
  },
  ribbonText: {
    fontSize: 28,
    lineHeight: 37,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
    textShadowColor: '#B9362A',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 1,
  },
  // Close badge
  closeBadge: {
    position: 'absolute',
    right: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1.5,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: clayTones.white.d,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 5 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 15,
  },
  closeBadgeCard: {
    top: 12,
  },
  closeBadgeHero: {
    top: 8,
    right: 4,
  },
  closeBadgePressed: {
    transform: [{ scale: 0.96 }, { translateY: 2 }],
    borderBottomWidth: 3,
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: clayInk.ink,
    textAlign: 'center',
    lineHeight: 32,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '700',
    color: clayInk.sub,
    textAlign: 'center',
    lineHeight: 24,
    marginTop: -4,
  },
  subtitleHero: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '900',
    color: clayInk.ink,
    marginTop: 0,
  },
});
