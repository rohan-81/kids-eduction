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
  useWindowDimensions,
  type ImageSourcePropType
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { KidTone } from '../../theme/kidTheme';
import { cloudColors, cloudFontFor, cloudRadii, cloudShadow } from '../../theme/cloudTheme';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { soundEffects } from '../../services/soundEffects';
import { Glyph } from './KidIcons';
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
  '🗑️': { name: 'trash', color: '#F0556F' },
  '⚠️': { name: 'warning', color: '#B86A00' },
};

const useNative = Platform.OS !== 'web';
const EMBLEM = 92;
const HERO_ART = 112;

/** Soft tile tint behind system glyphs, per tone. */
const TONE_TINT: Record<KidTone, string> = {
  sky: '#DCEBFF',
  sun: '#FFF0C7',
  coral: '#FFE1E7',
  mint: '#DAF3E8',
  lavender: '#E6E2FD',
  white: '#F1EFFF',
};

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
  /** Celebration look (P3 reward): bigger floating 3D art, title in a tilted sun block between two gold stars. */
  sparkles?: boolean;
  maxWidth?: number;
  scrollEnabled?: boolean;
  cardStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Shared P3 "Cloud Glass" popup shell:
 *   - navy 48% dim that fades in; white -> #F4F2FF card (radius 38, one soft shadow) springs 0.85 -> 1
 *   - 3D emblem art floats over the card's top edge (+/-4px); system glyphs (trash / warning) sit in a tinted tile
 *   - `sparkles` (victory / reward): bigger art, title in a tilted sun block between two gold stars
 *   - round white glass close button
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
  const { width: windowWidth } = useWindowDimensions();
  const safeMaxWidth = Math.max(260, Math.min(maxWidth, windowWidth - 28));
  const reduceMotion = useReduceMotion();
  const fade = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const wobble = useRef(new Animated.Value(0)).current;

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
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [visible, reduceMotion, fade, pop, wobble]);

  if (!visible) return null;

  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });
  const emblemY = wobble.interpolate({ inputRange: [0, 1], outputRange: [4, -4] });

  const close = () => {
    if (!onClose) return;
    soundEffects.playBubblePop();
    onClose();
  };

  const hasEmblem = Boolean(emblem || resolvedImage || emblemIcon);
  const celebrate = sparkles;
  // System / warning popups (trash, warning) show their glyph in a tinted tile inside the card;
  // everything else floats its 3D art over the card's top edge.
  const tileEmblem = hasEmblem && !celebrate && !resolvedImage && !emblemIcon && !vectorEmblem && Boolean(glyphEmblem);
  const floatEmblem = hasEmblem && !tileEmblem;
  const artBox = celebrate ? HERO_ART + 16 : EMBLEM;
  const overlap = floatEmblem ? Math.round(artBox * 0.55) : 0;
  const tint = TONE_TINT[tone] ?? TONE_TINT.sun;

  const renderEmblemArt = (big: boolean) =>
    resolvedImage ? (
      <Remote3DImage
        source={resolvedImage}
        style={big ? styles.heroImg : styles.emblemImg}
        fallback={emblem ? <Text style={{ fontSize: big ? 64 : 48 }}>{emblem}</Text> : null}
      />
    ) : emblemIcon ? (
      emblemIcon
    ) : vectorEmblem ? (
      React.createElement(vectorEmblem, { size: big ? 100 : 76 })
    ) : glyphEmblem ? (
      <Glyph name={glyphEmblem.name} size={big ? 52 : 32} color={glyphEmblem.color} strokeWidth={2.4} />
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
        { top: 14 },
        pressed && styles.closeBadgePressed,
        webStyle({ cursor: 'pointer' }),
      ]}
    >
      <Glyph name="close" size={18} color={cloudColors.navy} strokeWidth={3} />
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
              webStyle({ willChange: 'transform' }),
              { maxWidth: safeMaxWidth, marginTop: overlap, transform: [{ scale }] },
            ]}
          >
            <View
              style={[
                styles.card,
                { paddingTop: floatEmblem ? overlap + (celebrate ? 14 : 10) : 28 },
                cardStyle,
              ]}
              accessibilityViewIsModal
            >
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <Svg width="100%" height="100%">
                  <Defs>
                    <LinearGradient id="kidModalCard" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor={cloudColors.popupTop} />
                      <Stop offset="1" stopColor={cloudColors.popupBottom} />
                    </LinearGradient>
                  </Defs>
                  <Rect width="100%" height="100%" rx={cloudRadii.popup} ry={cloudRadii.popup} fill="url(#kidModalCard)" />
                </Svg>
              </View>
              {tileEmblem ? (
                <View style={[styles.glyphTile, { backgroundColor: tint }]}>{renderEmblemArt(false)}</View>
              ) : null}
              {title ? (
                celebrate ? (
                  <View style={styles.celebrateTitleRow}>
                    <Glyph name="star" size={24} color={cloudColors.gold} strokeWidth={0} />
                    <View style={styles.titleBlock}>
                      <Text
                        style={[styles.title, styles.titleHero, cloudFontFor(title, 'extrabold')]}
                        accessibilityRole="header"
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.72}
                      >
                        {title}
                      </Text>
                    </View>
                    <Glyph name="star" size={24} color={cloudColors.gold} strokeWidth={0} />
                  </View>
                ) : (
                  <Text style={[styles.title, cloudFontFor(title, 'extrabold')]} accessibilityRole="header">
                    {title}
                  </Text>
                )
              ) : null}
              {subtitle ? <Text style={[styles.subtitle, cloudFontFor(subtitle, 'medium')]}>{subtitle}</Text> : null}
              {children}
            </View>

            {floatEmblem ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.emblem,
                  { top: -overlap },
                  { transform: [{ translateY: emblemY }] },
                ]}
              >
                <View style={{ width: artBox, height: artBox, alignItems: 'center', justifyContent: 'center' }}>
                  {celebrate ? <View style={[styles.heroGlow, { width: artBox + 40, height: artBox + 40, borderRadius: (artBox + 40) / 2 }]} /> : null}
                  {renderEmblemArt(celebrate)}
                </View>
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

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: cloudColors.dim,
  },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 28,
  },
  scrollCompact: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  cardWrap: {
    width: '100%',
    alignSelf: 'center',
  },
  // White -> #F4F2FF popup (radius 38) with one soft shadow.
  card: {
    width: '100%',
    backgroundColor: cloudColors.popupBottom,
    borderRadius: cloudRadii.popup,
    paddingHorizontal: 18,
    paddingBottom: 22,
    alignItems: 'center',
    gap: 12,
    overflow: 'hidden',
    ...cloudShadow.popup,
  },
  heroGlow: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  heroImg: {
    width: HERO_ART,
    height: HERO_ART,
  },
  heroEmoji: {
    fontSize: 72,
  },
  // 3D art floating over the card's top edge.
  emblem: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemEmoji: {
    fontSize: 56,
  },
  emblemImg: {
    width: EMBLEM,
    height: EMBLEM,
  },
  // Tinted tile for system glyphs (delete / warning).
  glyphTile: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  celebrateTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    maxWidth: '100%',
    paddingHorizontal: 2,
  },
  titleBlock: {
    backgroundColor: '#FFE08A',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingBottom: 2,
    transform: [{ rotate: '-2deg' }],
    flexShrink: 1,
  },
  // Round white glass close button
  closeBadge: {
    position: 'absolute',
    right: 14,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
    ...cloudShadow.small,
  },
  closeBadgePressed: {
    transform: [{ scale: 0.94 }],
  },
  title: {
    fontSize: 24,
    color: cloudColors.navy,
    textAlign: 'center',
    lineHeight: 31,
    letterSpacing: -0.3,
    paddingHorizontal: 30,
  },
  titleHero: {
    fontSize: 22,
    lineHeight: 30,
    paddingHorizontal: 0,
  },
  subtitle: {
    fontSize: 15,
    color: cloudColors.grey,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: -4,
  },
});
