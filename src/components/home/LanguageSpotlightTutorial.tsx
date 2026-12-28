import { accessibilityText } from '../../localization/accessibility';
import React, { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Animated,
  Platform,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { ClaySquash as TouchableOpacity } from '../stickers/ClaySquash';
import Svg, { Defs, Mask, Rect, Circle, RadialGradient, Stop } from 'react-native-svg';
import type { AppLanguage } from '../../types';
import { GlobeIcon } from '../fun';

export interface SpotlightRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface LanguageSpotlightTutorialProps {
  visible: boolean;
  targetRect: SpotlightRect | null;
  language: AppLanguage;
  onCycleLanguage: () => void;
  onSelectLanguage: (lang: AppLanguage) => void;
  onDismiss: () => void;
}

const LANG_OPTIONS: ReadonlyArray<{ code: AppLanguage; short: string; label: string; sampleGreeting: string }> = [
  { code: 'en', short: 'EN', label: 'English', sampleGreeting: 'Hello, Friend! 👋' },
  { code: 'gu', short: 'ગુજ', label: 'ગુજરાતી', sampleGreeting: 'નમસ્તે, દોસ્ત! 👋' },
  { code: 'hi', short: 'हिं', label: 'हिन्दी', sampleGreeting: 'नमस्ते, दोस्त! 👋' },
];

export const LanguageSpotlightTutorial: React.FC<LanguageSpotlightTutorialProps> = ({
  visible,
  targetRect,
  language,
  onCycleLanguage,
  onSelectLanguage,
  onDismiss,
}) => {
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const rootRef = useRef<ComponentRef<typeof View> | null>(null);
  const [rootOffset, setRootOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hasSwitched, setHasSwitched] = useState(false);

  const pulseAnim = useRef(new Animated.Value(0)).current;
  const bounceAnim = useRef(new Animated.Value(0)).current;
  const cardFadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    setHasSwitched(false);
    cardFadeAnim.setValue(0);
    Animated.timing(cardFadeAnim, {
      toValue: 1,
      duration: 240,
      useNativeDriver: true,
    }).start();

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    const bounceLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, { toValue: -7, duration: 550, useNativeDriver: true }),
        Animated.timing(bounceAnim, { toValue: 0, duration: 550, useNativeDriver: true }),
      ])
    );
    pulseLoop.start();
    bounceLoop.start();

    return () => {
      pulseLoop.stop();
      bounceLoop.stop();
    };
  }, [visible, pulseAnim, bounceAnim, cardFadeAnim]);

  const measureRoot = () => {
    rootRef.current?.measureInWindow((rx, ry) => {
      if (Number.isFinite(rx) && Number.isFinite(ry)) {
        setRootOffset({ x: rx, y: ry });
      }
    });
  };

  if (!visible || !targetRect || targetRect.width <= 0 || targetRect.height <= 0) {
    return null;
  }

  const relX = targetRect.x - rootOffset.x;
  const relY = targetRect.y - rootOffset.y;
  const cx = relX + targetRect.width / 2;
  const cy = relY + targetRect.height / 2;
  const spotRadius = Math.max(targetRect.width, targetRect.height) / 2 + 11;

  const cardWidth = Math.min(winWidth - 28, 336);
  const desiredCardLeft = cx - cardWidth * 0.72;
  const cardLeft = Math.max(14, Math.min(winWidth - cardWidth - 14, desiredCardLeft));
  const cardTop = Math.min(cy + spotRadius + 30, Math.max(110, winHeight - 310));
  const arrowLeft = Math.max(cardLeft + 24, Math.min(cardLeft + cardWidth - 36, cx - 14));

  const pulseScale = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.38] });
  const pulseOpacity = pulseAnim.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.85, 0.25, 0] });

  const webBlurBackdropStyle: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          maskImage: `radial-gradient(circle ${spotRadius}px at ${cx}px ${cy}px, transparent 96%, black 100%)`,
          WebkitMaskImage: `radial-gradient(circle ${spotRadius}px at ${cx}px ${cy}px, transparent 96%, black 100%)`,
        } as unknown as ViewStyle)
      : undefined;

  const currentLangMeta = LANG_OPTIONS.find((l) => l.code === language) || LANG_OPTIONS[0];

  const handleSpotlightTap = () => {
    setHasSwitched(true);
    onCycleLanguage();
  };

  const handleChipSelect = (lang: AppLanguage) => {
    setHasSwitched(true);
    onSelectLanguage(lang);
  };

  const titleText =
    language === 'gu'
      ? 'અહીંથી ભાષા બદલો!'
      : language === 'hi'
        ? 'यहाँ से भाषा बदलें!'
        : 'Switch Language Anytime!';

  const descText =
    language === 'gu'
      ? 'ઉપર ગોળ કરેલ બટન દબાવો એટલે આખી એપ તરત જ English, ગુજરાતી કે हिन्दी માં બદલાઈ જશે!'
      : language === 'hi'
        ? 'ऊपर गोले वाला बटन दबाएं — पूरा ऐप तुरंत English, ગુજરાતી या हिन्दी में बदल जाएगा!'
        : 'Tap the circled button above to switch the whole app between English, ગુજરાતી & हिन्दी!';

  const switchedBannerText =
    language === 'gu'
      ? '✓ ભાષા ગુજરાતીમાં બદલાઈ ગઈ! પાછળ જુઓ'
      : language === 'hi'
        ? '✓ भाषा हिन्दी में बदल गई! पीछे देखें'
        : '✓ Switched to English! Watch the screen update';

  const doneLabel =
    language === 'gu' ? 'સમજાઈ ગયું ✓' : language === 'hi' ? 'समझ आ गया ✓' : 'Got It! ✓';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <View
        ref={rootRef}
        collapsable={false}
        onLayout={measureRoot}
        style={styles.overlayRoot}
      >
        {/* Soft blurred dark overlay outside the highlighted circle */}
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <Mask id="langSpotMask">
              <Rect width="100%" height="100%" fill="white" />
              <Circle cx={cx} cy={cy} r={spotRadius} fill="black" />
            </Mask>
            <RadialGradient id="langSpotAura" cx="50%" cy="50%" r="50%">
              <Stop offset="62%" stopColor="#38BDF8" stopOpacity="0" />
              <Stop offset="82%" stopColor="#38BDF8" stopOpacity="0.34" />
              <Stop offset="100%" stopColor="#2B2757" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect
            width="100%"
            height="100%"
            fill="rgba(15, 23, 42, 0.66)"
            mask="url(#langSpotMask)"
          />
          <Circle cx={cx} cy={cy} r={spotRadius + 16} fill="url(#langSpotAura)" />
        </Svg>

        {Platform.OS === 'web' && (
          <View
            style={[StyleSheet.absoluteFill, styles.webBlurLayer, webBlurBackdropStyle]}
            pointerEvents="none"
          />
        )}

        {/* Tap outside to dismiss */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss} accessibilityLabel={accessibilityText(language, "Dismiss tutorial")} />

        {/* Animated glowing halo ring around the language button */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pulseRing,
            {
              left: cx - spotRadius,
              top: cy - spotRadius,
              width: spotRadius * 2,
              height: spotRadius * 2,
              borderRadius: spotRadius,
              opacity: pulseOpacity,
              transform: [{ scale: pulseScale }],
            },
          ]}
        />

        {/* Crisp luminous spotlight border circle + interactive tap target */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleSpotlightTap}
          accessibilityRole="button"
          accessibilityLabel={accessibilityText(language, "Try switching language")}
          style={[
            styles.spotCircleHitbox,
            {
              left: cx - spotRadius,
              top: cy - spotRadius,
              width: spotRadius * 2,
              height: spotRadius * 2,
              borderRadius: spotRadius,
            },
          ]}
        >
          <View style={styles.livePillMirror}>
            <GlobeIcon size={13} color="#0284C7" />
            <Text style={styles.livePillMirrorText}>{currentLangMeta.short}</Text>
          </View>
        </TouchableOpacity>

        {/* Bouncing pointer pointing directly up at the circled language button */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pointerWrap,
            {
              left: arrowLeft,
              top: cy + spotRadius + 4,
              transform: [{ translateY: bounceAnim }],
            },
          ]}
        >
          <Text style={styles.pointerEmoji}>👆</Text>
        </Animated.View>

        {/* Interactive explanation & live change card */}
        <Animated.View
          style={[
            styles.tooltipCard,
            {
              left: cardLeft,
              top: cardTop,
              width: cardWidth,
              opacity: cardFadeAnim,
            },
          ]}
        >
          <View style={styles.cardTopRow}>
            <View style={styles.badgePill}>
              <GlobeIcon size={13} color="#0284C7" />
              <Text style={styles.badgeText}>
                {language === 'gu' ? 'ઝડપી ટિપ' : language === 'hi' ? 'त्वरित सुझाव' : 'Quick Tip'}
              </Text>
            </View>
            <TouchableOpacity onPress={onDismiss} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.skipText}>
                {language === 'gu' ? 'છોડો' : language === 'hi' ? 'हटाएं' : 'Skip'}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.titleText}>{titleText}</Text>
          <Text style={styles.descText}>{descText}</Text>

          {/* Live language switch demo chips */}
          <View style={styles.livePreviewBox}>
            <Text style={styles.livePreviewLabel}>{currentLangMeta.sampleGreeting}</Text>
            <View style={styles.chipsRow}>
              {LANG_OPTIONS.map((opt) => {
                const active = opt.code === language;
                return (
                  <TouchableOpacity
                    key={opt.code}
                    style={[styles.langChip, active && styles.langChipActive]}
                    onPress={() => handleChipSelect(opt.code)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.langChipText, active && styles.langChipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {hasSwitched && <Text style={styles.switchedNotice}>{switchedBannerText}</Text>}
          </View>

          <TouchableOpacity
            style={styles.doneBtn}
            onPress={onDismiss}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Text style={styles.doneBtnText}>{doneLabel}</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    flex: 1,
    position: 'relative',
  },
  webBlurLayer: {
    backgroundColor: 'rgba(15, 23, 42, 0.16)',
  },
  pulseRing: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: '#FACC15',
  },
  spotCircleHitbox: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: '#FACC15',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FACC15',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 12,
    elevation: 10,
  },
  livePillMirror: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 4,
    borderBottomColor: '#E6DCF2',
  },
  livePillMirrorText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#2B2757',
  },
  pointerWrap: {
    position: 'absolute',
  },
  pointerEmoji: {
    fontSize: 24,
  },
  tooltipCard: {
    position: 'absolute',
    backgroundColor: '#FFF9F0',
    borderRadius: 26,
    padding: 16,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#32235A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 12,
    borderBottomWidth: 7,
    borderBottomColor: '#E8D3B4',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderBottomWidth: 4,
    borderBottomColor: '#65C0FD',
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0369A1',
  },
  skipText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#5F5A8E',
  },
  titleText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#2B2757',
    marginBottom: 5,
  },
  descText: {
    fontSize: 15,
    lineHeight: 21,
    color: '#5F5A8E',
    fontWeight: '500',
    marginBottom: 12,
  },
  livePreviewBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 10,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    marginBottom: 12,
    borderBottomWidth: 4,
    borderBottomColor: '#E6DCF2',
  },
  livePreviewLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0284C7',
    textAlign: 'center',
    marginBottom: 8,
  },
  chipsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  langChip: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E3D8F1',
    alignItems: 'center',
    borderBottomWidth: 4,
    borderBottomColor: '#E3D8F1',
  },
  langChipActive: {
    backgroundColor: '#5CC6FF',
    borderColor: '#8ED7FF',
    borderBottomColor: '#2D93D6',
  },
  langChipText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#3D3870',
  },
  langChipTextActive: {
    color: '#0B4A75',
  },
  switchedNotice: {
    marginTop: 8,
    fontSize: 15,
    fontWeight: '700',
    color: '#059669',
    textAlign: 'center',
  },
  doneBtn: {
    backgroundColor: '#7FD86C',
    borderRadius: 20,
    paddingVertical: 13,
    alignItems: 'center',
    borderBottomWidth: 5,
    borderBottomColor: '#46A835',
    borderTopWidth: 2,
    borderTopColor: '#A5E496',
  },
  doneBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#1F5A14',
  },
});
