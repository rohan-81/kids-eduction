import { accessibilityText } from '../../localization/accessibility';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  Animated,
  Image,
  LayoutChangeEvent,
  PanResponder,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { HorizontalScrollRow } from '../common/HorizontalScrollRow';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from 'react-native-svg';
import { ClayButton, ClayCard } from '../clay';
import { Glyph, TrashIcon, VolumeIcon } from '../fun/KidIcons';
import { KidModal } from '../fun/KidModal';
import { Remote3DImage } from '../common/Remote3DImage';
import { GoldCoinIcon } from '../common/GoldCoinIcon';
import * as Art from '../art3d/Art3D';
import {
  StickerItem,
  StickerScene,
  getStickerCategories,
  getStickerCategoryMeta,
  getStickerName,
} from '../../data/stickersData';
import { formatNumberDigits } from '../../utils/languageData';
import { getStickerImage } from '../../utils/imageHelper';
import type { ImageAsset } from '../../utils/remoteAssets';
import { audioService } from '../../services/audioService';
import { soundEffects } from '../../services/soundEffects';
import { kidPalette, kidRadii, kidTones, clayShadow } from '../../theme/kidTheme';
import type { AgeGroup, AppLanguage, UserProgress } from '../../types';
import { webStyle } from '../../utils/webStyle';
import {
  ALL_STICKER_SCENES,
  buildStickerStoryLine,
  clampScenePercent,
  clampStickerScale,
  DEFAULT_STICKER_SCALE,
  getSceneById,
  getSceneCoinPrice,
  getSceneVisualTheme,
  getStandardSceneCopy,
  getStickerCoinPrice,
  MAX_STICKER_SCALE,
  MIN_STICKER_SCALE,
  PlacedSceneSticker,
  playStickerEffect,
} from '../../utils/stickerSceneStory';

/** 38px round tool buttons + slop = 52px touch target (gap 14 keeps neighbours from overlapping) (kid-sized) without enlarging the toolbar. */
const TOOL_CIRCLE_HIT_SLOP = { top: 7, bottom: 7, left: 7, right: 7 };
/** ~33px category chips + 10px vertical slop = 53px touch target. */
const TRAY_CHIP_HIT_SLOP = { top: 10, bottom: 10, left: 4, right: 4 };

type Tri = { gu: string; hi: string; en: string };
const tr = (lang: AppLanguage, s: Tri) => (lang === 'gu' ? s.gu : lang === 'hi' ? s.hi : s.en);

const BASE_STICKER_BOX = 66;
const MAX_SCENE_STICKERS = 16;

interface StickerSceneMakerProps {
  catalog: StickerItem[];
  unlockedIds: Set<string>;
  coins?: number;
  unlockedSceneBackdrops?: string[];
  language: AppLanguage;
  ageGroup: AgeGroup;
  childName: string;
  savedPlacedStickers?: UserProgress['placedStickers'];
  onSavePlacedStickers: (next: PlacedSceneSticker[]) => void;
  onPurchaseSticker?: (sticker: StickerItem) => Promise<boolean>;
  onPurchaseScene?: (scene: StickerScene) => Promise<boolean>;
}

const SCENE_ICON_ART: Record<string, React.FC<{ size?: number }>> = {
  park: Art.SproutArt,
  space: Art.RocketArt,
  ocean: Art.DropArt,
  castle: Art.TrophyArt,
  mountain: Art.StarArt,
  dino: Art.SproutArt,
};

function resolveWebAssetUrl(asset: ImageAsset | null): string | null {
  if (!asset) return null;
  if (typeof asset === 'string') return asset;
  if (typeof asset === 'number') {
    const resolved = Image.resolveAssetSource?.(asset);
    return resolved?.uri || null;
  }
  if (typeof asset === 'object') {
    const rec = asset as { uri?: string; default?: string };
    if (typeof rec.uri === 'string') return rec.uri;
    if (typeof rec.default === 'string') return rec.default;
  }
  return null;
}

/** Rich cross-platform SVG storybook landscape behind placed stickers. */
const SceneBackdropSvg: React.FC<{ sceneId: string; uid: string }> = ({ sceneId, uid }) => {
  const theme = getSceneVisualTheme(sceneId);
  const gradId = `sceneSky_${sceneId}_${uid}`;

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 400 250"
      preserveAspectRatio="xMidYMid slice"
      style={StyleSheet.absoluteFill}
    >
      <Defs>
        <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={theme.skyTop} />
          <Stop offset="100%" stopColor={theme.skyBottom} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="400" height="250" fill={`url(#${gradId})`} />

      {sceneId === 'park' && (
        <>
          <Circle cx="332" cy="48" r="24" fill="#FDE047" />
          <Circle cx="332" cy="48" r="32" fill="#FEF08A" opacity={0.4} />
          <Path d="M46,54 Q62,36 82,48 Q98,38 112,54 Q116,68 96,70 L54,70 Q38,68 46,54 Z" fill="#FFFFFF" opacity={0.9} />
          <Path d="M188,42 Q202,28 220,38 Q232,32 244,44 Q246,54 228,56 L192,56 Q180,54 188,42 Z" fill="#FFFFFF" opacity={0.85} />
          <Path d="M0,178 Q110,136 225,170 T400,162 L400,250 L0,250 Z" fill={theme.hillBack} />
          <Path d="M0,196 Q140,166 260,194 T400,188 L400,250 L0,250 Z" fill={theme.hillFront} />
          <Circle cx="60" cy="212" r="5" fill="#F472B6" />
          <Circle cx="145" cy="222" r="5" fill="#FACC15" />
          <Circle cx="315" cy="216" r="5" fill="#FB7185" />
        </>
      )}

      {sceneId === 'space' && (
        <>
          <Circle cx="322" cy="54" r="24" fill="#FDE68A" />
          <Circle cx="332" cy="48" r="20" fill={theme.skyTop} />
          <Circle cx="76" cy="58" r="18" fill="#FB923C" />
          <Ellipse cx="76" cy="58" rx="34" ry="8" fill="none" stroke="#FDE047" strokeWidth="4" />
          <Circle cx="142" cy="34" r="2.6" fill="#FFFFFF" />
          <Circle cx="204" cy="48" r="3.2" fill="#FDE047" />
          <Circle cx="256" cy="28" r="2.2" fill="#E0E7FF" />
          <Circle cx="44" cy="108" r="2.8" fill="#FDE047" />
          <Circle cx="358" cy="112" r="2.4" fill="#FFFFFF" />
          <Circle cx="272" cy="96" r="3" fill="#A5F3FC" />
          <Path d="M0,194 Q110,168 220,192 T400,186 L400,250 L0,250 Z" fill={theme.hillBack} />
          <Path d="M0,210 Q150,186 280,210 T400,206 L400,250 L0,250 Z" fill={theme.hillFront} />
          <Ellipse cx="110" cy="226" rx="18" ry="6" fill="#2B2757" opacity={0.45} />
          <Ellipse cx="290" cy="228" rx="22" ry="7" fill="#2B2757" opacity={0.45} />
        </>
      )}

      {sceneId === 'ocean' && (
        <>
          <Circle cx="58" cy="46" r="20" fill="#FEF08A" opacity={0.9} />
          <Circle cx="122" cy="76" r="7" fill="#FFFFFF" opacity={0.45} />
          <Circle cx="136" cy="58" r="4.5" fill="#FFFFFF" opacity={0.5} />
          <Circle cx="288" cy="68" r="8" fill="#FFFFFF" opacity={0.45} />
          <Circle cx="304" cy="48" r="5" fill="#FFFFFF" opacity={0.45} />
          <Path d="M0,152 Q65,134 130,152 T260,152 T400,152 L400,250 L0,250 Z" fill="#0284C7" opacity={0.35} />
          <Path d="M0,182 Q95,164 195,184 T400,180 L400,250 L0,250 Z" fill="#FDE68A" />
          <Path d="M0,196 Q140,180 280,200 T400,194 L400,250 L0,250 Z" fill="#FCD34D" />
          <Path d="M36,214 Q28,186 44,174 Q52,190 48,216 Z" fill="#FB7185" />
          <Path d="M52,216 Q60,188 74,182 Q70,200 62,218 Z" fill="#F43F5E" />
          <Path d="M342,214 Q334,182 350,170 Q358,188 354,216 Z" fill="#34D399" />
        </>
      )}

      {sceneId === 'castle' && (
        <>
          <Circle cx="328" cy="52" r="20" fill="#FEF08A" opacity={0.85} />
          <Rect x="160" y="96" width="80" height="86" rx="4" fill="#E9D5FF" />
          <Rect x="142" y="110" width="24" height="72" rx="3" fill="#D8B4FE" />
          <Rect x="234" y="110" width="24" height="72" rx="3" fill="#D8B4FE" />
          <Polygon points="140,110 154,84 168,110" fill="#EC4899" />
          <Polygon points="232,110 246,84 260,110" fill="#EC4899" />
          <Polygon points="184,96 200,62 216,96" fill="#F43F5E" />
          <Path d="M188,182 L188,148 Q200,136 212,148 L212,182 Z" fill="#7C3AED" />
          <Path d="M0,182 Q115,152 215,180 T400,174 L400,250 L0,250 Z" fill="#86EFAC" />
          <Path d="M0,200 Q150,176 280,202 T400,196 L400,250 L0,250 Z" fill="#4ADE80" />
        </>
      )}

      {sceneId === 'mountain' && (
        <>
          <Circle cx="326" cy="48" r="22" fill="#FEF08A" opacity={0.9} />
          <Polygon points="40,200 135,76 230,200" fill="#7C77A8" />
          <Polygon points="135,76 112,106 135,96 158,106" fill="#FFFFFF" />
          <Polygon points="175,205 276,68 378,205" fill="#5F5A8E" />
          <Polygon points="276,68 250,104 276,94 302,104" fill="#FFFFFF" />
          <Circle cx="92" cy="48" r="4" fill="#FFFFFF" opacity={0.85} />
          <Circle cx="195" cy="36" r="3" fill="#FFFFFF" opacity={0.85} />
          <Circle cx="242" cy="72" r="3.5" fill="#FFFFFF" opacity={0.85} />
          <Path d="M0,190 Q120,168 250,192 T400,184 L400,250 L0,250 Z" fill="#BAE6FD" />
          <Path d="M0,206 Q160,186 290,210 T400,202 L400,250 L0,250 Z" fill="#E0F2FE" />
        </>
      )}

      {sceneId === 'dino' && (
        <>
          <Circle cx="72" cy="48" r="24" fill="#FBBF24" />
          <Polygon points="256,192 296,86 322,86 364,192" fill="#9A3412" />
          <Path d="M294,86 Q309,62 324,86 Z" fill="#F97316" />
          <Circle cx="309" cy="56" r="10" fill="#FDBA74" opacity={0.65} />
          <Path d="M0,178 Q120,148 240,178 T400,172 L400,250 L0,250 Z" fill="#65A30D" />
          <Path d="M0,198 Q155,172 280,198 T400,192 L400,250 L0,250 Z" fill="#22C55E" />
          <Rect x="44" y="138" width="10" height="46" rx="4" fill="#92400E" />
          <Ellipse cx="49" cy="134" rx="22" ry="12" fill="#16A34A" />
        </>
      )}
    </Svg>
  );
};

interface DraggablePlacedStickerProps {
  item: PlacedSceneSticker;
  sticker: StickerItem;
  canvasSize: { width: number; height: number };
  selected: boolean;
  isStorySpotlight: boolean;
  onSelect: (id: string) => void;
  onCommitPosition: (id: string, x: number, y: number) => void;
}

/**
 * A draggable placed 3D sticker node using PanResponder (zero nested pressables).
 */
const DraggablePlacedSticker: React.FC<DraggablePlacedStickerProps> = React.memo(({
  item,
  sticker,
  canvasSize,
  selected,
  isStorySpotlight,
  onSelect,
  onCommitPosition,
}) => {
  const dragOffset = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const spotlightScale = useRef(new Animated.Value(1)).current;

  const latestRef = useRef({
    id: item.id,
    x: item.x,
    y: item.y,
    canvasW: canvasSize.width,
    canvasH: canvasSize.height,
    onSelect,
    onCommitPosition,
  });

  useEffect(() => {
    latestRef.current = {
      id: item.id,
      x: item.x,
      y: item.y,
      canvasW: canvasSize.width,
      canvasH: canvasSize.height,
      onSelect,
      onCommitPosition,
    };
  }, [item.id, item.x, item.y, canvasSize.width, canvasSize.height, onSelect, onCommitPosition]);

  useEffect(() => {
    if (!isStorySpotlight) {
      spotlightScale.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(spotlightScale, { toValue: 1.18, duration: 300, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(spotlightScale, { toValue: 1.0, duration: 300, useNativeDriver: Platform.OS !== 'web' }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isStorySpotlight, spotlightScale]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          latestRef.current.onSelect(latestRef.current.id);
        },
        onPanResponderMove: (_evt, gesture) => {
          dragOffset.setValue({ x: gesture.dx, y: gesture.dy });
        },
        onPanResponderRelease: (_evt, gesture) => {
          const { id, x, y, canvasW, canvasH, onCommitPosition: commit } = latestRef.current;
          dragOffset.setValue({ x: 0, y: 0 });
          if (Math.abs(gesture.dx) >= 3 || Math.abs(gesture.dy) >= 3) {
            const w = Math.max(160, canvasW);
            const h = Math.max(120, canvasH);
            const nextX = clampScenePercent(x + (gesture.dx / w) * 100);
            const nextY = clampScenePercent(y + (gesture.dy / h) * 100);
            commit(id, nextX, nextY);
          }
        },
        onPanResponderTerminate: () => {
          dragOffset.setValue({ x: 0, y: 0 });
        },
      }),
    [dragOffset]
  );

  const imgAsset = getStickerImage(sticker.id) || getStickerImage(sticker.emoji);
  const scale = clampStickerScale(item.scale);
  const pixelSize = Math.round(BASE_STICKER_BOX * scale);
  const leftPx = (item.x / 100) * canvasSize.width - pixelSize / 2;
  const topPx = (item.y / 100) * canvasSize.height - pixelSize / 2;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.placedNode,
        {
          width: pixelSize,
          height: pixelSize,
          left: leftPx,
          top: topPx,
          zIndex: isStorySpotlight ? 30 : selected ? 20 : 10,
          transform: [
            { translateX: dragOffset.x },
            { translateY: dragOffset.y },
          ],
        },
        selected && styles.placedNodeSelected,
        isStorySpotlight && styles.placedNodeSpotlight,
        webStyle({ cursor: 'grab', userSelect: 'none' }),
      ]}
      accessibilityLabel={sticker.name.en}
    >
      <Animated.View style={{ transform: [{ scale: spotlightScale }] }}>
        {imgAsset ? (
          <Remote3DImage
            source={imgAsset}
            style={{ width: pixelSize - 8, height: pixelSize - 8 }}
            contentFit="contain"
            fallback={
              <Text style={[styles.placedFallbackEmoji, { fontSize: Math.round(pixelSize * 0.56) }]}>
                {sticker.emoji}
              </Text>
            }
          />
        ) : (
          <Text style={[styles.placedFallbackEmoji, { fontSize: Math.round(pixelSize * 0.56) }]}>
            {sticker.emoji}
          </Text>
        )}
      </Animated.View>
    </Animated.View>
  );
});

export const StickerSceneMaker: React.FC<StickerSceneMakerProps> = ({
  catalog,
  unlockedIds,
  coins = 0,
  unlockedSceneBackdrops = [],
  language,
  ageGroup,
  childName,
  savedPlacedStickers,
  onSavePlacedStickers,
  onPurchaseSticker,
  onPurchaseScene,
}) => {
  const { width: screenW } = useWindowDimensions();
  const [rootWidth, setRootWidth] = useState<number>(Math.min(560, screenW - 32));
  const [activeTrayCat, setActiveTrayCat] = useState<string>('all');
  const [activeSceneId, setActiveSceneId] = useState<string>(ALL_STICKER_SCENES[0].id);
  const [canvasSize, setCanvasSize] = useState({ width: 340, height: 240 });
  const [selectedPlacedId, setSelectedPlacedId] = useState<string | null>(null);
  const [isPlayingStory, setIsPlayingStory] = useState(false);
  const [activeStoryItemId, setActiveStoryItemId] = useState<string | null>(null);
  const [storyCaption, setStoryCaption] = useState<string | null>(null);
  const [showKeepsakeModal, setShowKeepsakeModal] = useState(false);
  const [keepsakeStatus, setKeepsakeStatus] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);
  const [pendingBuySticker, setPendingBuySticker] = useState<StickerItem | null>(null);
  const [pendingBuyScene, setPendingBuyScene] = useState<StickerScene | null>(null);

  const playSessionRef = useRef(0);

  const normalizedFromProps = useMemo<PlacedSceneSticker[]>(() => {
    if (!Array.isArray(savedPlacedStickers)) return [];
    return savedPlacedStickers
      .filter((p) => p && typeof p.id === 'string' && typeof p.stickerId === 'string')
      .map((p) => ({
        id: p.id,
        stickerId: p.stickerId,
        x: clampScenePercent(p.x),
        y: clampScenePercent(p.y),
        sceneId: typeof p.sceneId === 'string' && p.sceneId ? p.sceneId : ALL_STICKER_SCENES[0].id,
        scale: clampStickerScale(p.scale),
      }));
  }, [savedPlacedStickers]);

  const [placedList, setPlacedList] = useState<PlacedSceneSticker[]>(normalizedFromProps);
  const placedListRef = useRef<PlacedSceneSticker[]>(normalizedFromProps);

  useEffect(() => {
    placedListRef.current = normalizedFromProps;
    setPlacedList(normalizedFromProps);
  }, [normalizedFromProps]);

  const storyTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const storyResolversRef = useRef<Set<() => void>>(new Set());

  const waitStoryMs = useCallback((ms: number) => {
    return new Promise<void>((resolve) => {
      const done = () => {
        storyTimersRef.current.delete(timer);
        storyResolversRef.current.delete(done);
        resolve();
      };
      const timer = setTimeout(done, ms);
      storyTimersRef.current.add(timer);
      storyResolversRef.current.add(done);
    });
  }, []);

  const stopStoryPlayback = useCallback(() => {
    playSessionRef.current += 1;
    storyTimersRef.current.forEach((timer) => clearTimeout(timer));
    storyTimersRef.current.clear();
    const pendingResolvers = Array.from(storyResolversRef.current);
    storyResolversRef.current.clear();
    pendingResolvers.forEach((fn) => fn());
    setIsPlayingStory(false);
    setActiveStoryItemId(null);
    audioService.stop();
    soundEffects.stopAnimalSound();
  }, []);

  useEffect(() => {
    return () => {
      stopStoryPlayback();
    };
  }, [stopStoryPlayback]);

  useFocusEffect(
    useCallback(() => {
      return () => {
        stopStoryPlayback();
      };
    }, [stopStoryPlayback])
  );

  const catalogById = useMemo(() => {
    const map = new Map<string, StickerItem>();
    catalog.forEach((s) => map.set(s.id, s));
    return map;
  }, [catalog]);

  const activeScene: StickerScene = useMemo(() => getSceneById(activeSceneId), [activeSceneId]);
  const activeTheme = useMemo(() => getSceneVisualTheme(activeSceneId), [activeSceneId]);
  const standardInfo = useMemo(() => getStandardSceneCopy(ageGroup, language), [ageGroup, language]);

  const sceneStickers = useMemo(
    () => placedList.filter((item) => item.sceneId === activeSceneId),
    [placedList, activeSceneId]
  );

  const selectedPlaced = useMemo(
    () => sceneStickers.find((item) => item.id === selectedPlacedId) || null,
    [sceneStickers, selectedPlacedId]
  );

  const selectedStickerItem = selectedPlaced ? catalogById.get(selectedPlaced.stickerId) || null : null;

  const sortedCatalog = useMemo(() => {
    const filtered = activeTrayCat === 'all' ? catalog : catalog.filter((s) => s.category === activeTrayCat);
    const unlocked = filtered.filter((s) => unlockedIds.has(s.id));
    const locked = filtered.filter((s) => !unlockedIds.has(s.id));
    return [...unlocked, ...locked];
  }, [catalog, unlockedIds, activeTrayCat]);

  const trayCategories = useMemo(() => getStickerCategories(catalog), [catalog]);
  const isWideStudio = rootWidth >= 820;
  const stageColW = isWideStudio ? Math.floor((rootWidth - 18) * 0.52) : rootWidth;
  const trayPanelW = isWideStudio ? Math.max(280, rootWidth - stageColW - 18 - 28) : rootWidth;
  const trayGap = trayPanelW < 420 ? 8 : 10;
  const trayCols = isWideStudio
    ? (trayPanelW >= 430 ? 4 : 3)
    : rootWidth >= 640
      ? 5
      : rootWidth >= 460
        ? 4
        : 3;
  const trayCardW = Math.floor((Math.max(240, trayPanelW) - trayGap * (trayCols - 1)) / trayCols);
  const stageHeight = isWideStudio ? 316 : screenW >= 540 ? 280 : 226;

  const commitList = useCallback(
    (next: PlacedSceneSticker[]) => {
      placedListRef.current = next;
      setPlacedList(next);
      onSavePlacedStickers(next);
    },
    [onSavePlacedStickers]
  );

  const handleCanvasLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 80 && height > 80) {
      setCanvasSize({ width, height });
    }
  }, []);

  const addStickerDirectToStage = (sticker: StickerItem) => {
    stopStoryPlayback();
    setKeepsakeStatus(null);

    if (sceneStickers.length >= MAX_SCENE_STICKERS) {
      soundEffects.playWrongSound();
      setStoryCaption(
        tr(language, {
          gu: 'આ સીનમાં મહત્તમ સ્ટીકરો મુકાઈ ગયા છે! કોઈ એક હટાવીને નવું ઉમેરો.',
          hi: 'इस सीन में अधिकतम स्टिकर लग चुके हैं! नया जोड़ने के लिए एक हटाएं।',
          en: 'Scene is full! Remove one sticker to add another.',
        })
      );
      return;
    }

    // Spread stickers cleanly around the stage without stacking directly on top of one another
    const idx = sceneStickers.length;
    const waveOffset = Math.floor(idx / 8) * 6;
    const presetX = [24, 52, 76, 36, 66, 18, 82, 48];
    const presetY = [66, 46, 64, 34, 72, 48, 38, 76];
    const newNode: PlacedSceneSticker = {
      id: `placed-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      stickerId: sticker.id,
      x: clampScenePercent(presetX[idx % presetX.length] + waveOffset),
      y: clampScenePercent(presetY[idx % presetY.length] - waveOffset),
      sceneId: activeSceneId,
      scale: DEFAULT_STICKER_SCALE,
    };

    const next = [...placedListRef.current, newNode];
    commitList(next);
    setSelectedPlacedId(newNode.id);
    setStoryCaption(null);
    playStickerEffect(sticker);
  };

  const handleAddSticker = (sticker: StickerItem) => {
    if (!unlockedIds.has(sticker.id)) {
      soundEffects.playBubblePop();
      if (onPurchaseSticker) {
        setPendingBuySticker(sticker);
      } else {
        audioService.speak(
          tr(language, {
            gu: `${getStickerName(sticker, language)} હજુ લોક છે! પાઠ રમીને અનલૉક કરો.`,
            hi: `${getStickerName(sticker, language)} अभी लॉक है! पाठ खेलकर अनलॉक करें।`,
            en: `${getStickerName(sticker, language)} is locked. Play lessons to unlock it!`,
          }),
          language
        );
      }
      return;
    }
    addStickerDirectToStage(sticker);
  };

  const handleCommitPosition = useCallback(
    (id: string, x: number, y: number) => {
      const next = placedListRef.current.map((item) => (item.id === id ? { ...item, x, y } : item));
      commitList(next);
    },
    [commitList]
  );

  const handleResizeSelected = (delta: number) => {
    if (!selectedPlaced) return;
    soundEffects.playBubblePop();
    const nextScale = clampStickerScale(selectedPlaced.scale + delta);
    const next = placedListRef.current.map((item) =>
      item.id === selectedPlaced.id ? { ...item, scale: nextScale } : item
    );
    commitList(next);
  };

  const handleRemoveSelected = () => {
    if (!selectedPlaced) return;
    stopStoryPlayback();
    soundEffects.playBubblePop();
    const next = placedListRef.current.filter((item) => item.id !== selectedPlaced.id);
    commitList(next);
    setSelectedPlacedId(null);
  };

  const handleSpeakSelected = async () => {
    if (!selectedPlaced || !selectedStickerItem) return;
    const sessionId = playSessionRef.current;
    stopStoryPlayback();
    const targetSession = playSessionRef.current;
    const line = buildStickerStoryLine(
      selectedStickerItem,
      activeScene,
      language,
      ageGroup,
      0,
      1
    );
    setStoryCaption(line);
    await playStickerEffect(selectedStickerItem);
    await waitStoryMs(260);
    if (playSessionRef.current !== targetSession || playSessionRef.current < sessionId) return;
    audioService.speak(line, language, true);
  };

  const handleClearScene = () => {
    stopStoryPlayback();
    soundEffects.playBubblePop();
    const next = placedListRef.current.filter((item) => item.sceneId !== activeSceneId);
    commitList(next);
    setSelectedPlacedId(null);
    setStoryCaption(null);
  };

  const handlePlayStory = async () => {
    if (isPlayingStory) {
      stopStoryPlayback();
      return;
    }

    if (sceneStickers.length === 0) {
      soundEffects.playBubblePop();
      const nudge = tr(language, {
        gu: 'વાર્તા ચલાવવા માટે નીચેથી કોઈ પણ 3D સ્ટીકર સીનમાં મૂકો!',
        hi: 'कहानी सुनने के लिए नीचे से कोई भी 3D स्टिकर सीन में लगाएं!',
        en: 'Tap any 3D sticker below to add it to your scene first!',
      });
      setStoryCaption(nudge);
      audioService.speak(nudge, language);
      return;
    }

    const sessionId = ++playSessionRef.current;
    setIsPlayingStory(true);
    setSelectedPlacedId(null);

    for (let i = 0; i < sceneStickers.length; i++) {
      if (playSessionRef.current !== sessionId) return;
      const node = sceneStickers[i];
      const sticker = catalogById.get(node.stickerId);
      if (!sticker) continue;

      setActiveStoryItemId(node.id);
      const line = buildStickerStoryLine(sticker, activeScene, language, ageGroup, i, sceneStickers.length);
      setStoryCaption(line);

      await playStickerEffect(sticker);
      await waitStoryMs(420);
      if (playSessionRef.current !== sessionId) return;

      await new Promise<void>((resolve) => {
        let settled = false;
        const finishLine = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          storyTimersRef.current.delete(timeout);
          storyResolversRef.current.delete(finishLine);
          resolve();
        };
        const safetyMs = Math.max(14000, line.length * 165);
        const timeout = setTimeout(finishLine, safetyMs);
        storyTimersRef.current.add(timeout);
        storyResolversRef.current.add(finishLine);
        audioService.speak(line, language, true, finishLine);
      });

      if (playSessionRef.current !== sessionId) return;
      await waitStoryMs(350);
    }

    if (playSessionRef.current === sessionId) {
      soundEffects.playTadaaa();
      setActiveStoryItemId(null);
      setIsPlayingStory(false);
      setStoryCaption(
        tr(language, {
          gu: 'શાબાશ! તમારી મેજિકલ વાર્તા પૂરી થઈ!',
          hi: 'शाबाश! आपकी जादुई कहानी पूरी हुई!',
          en: 'Hooray! Your magical scene story is complete!',
        })
      );
    }
  };

  const handleOpenKeepsake = () => {
    soundEffects.playTadaaa();
    onSavePlacedStickers(placedList);
    setKeepsakeStatus(null);
    setShowKeepsakeModal(true);
  };

  const handleDownloadWebKeepsake = async () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    setExportingPng(true);
    try {
      const width = 960;
      const height = 620;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      // Sky gradient background
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, activeTheme.skyTop);
      grad.addColorStop(1, activeTheme.skyBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      if (activeScene.id === 'space') {
        // Twinkling stars & ringed planet
        const starPts = [[340, 82], [490, 118], [615, 70], [105, 265], [860, 275], [650, 235]];
        starPts.forEach(([sx, sy]) => {
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(sx, sy, 6, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = '#FB923C';
        ctx.beginPath();
        ctx.arc(185, 145, 42, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.ellipse(185, 145, 78, 18, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (activeScene.id === 'castle') {
        // Fairy castle silhouette behind green meadow
        ctx.fillStyle = '#E9D5FF';
        ctx.fillRect(380, 235, 200, 220);
        ctx.fillStyle = '#D8B4FE';
        ctx.fillRect(338, 270, 58, 185);
        ctx.fillRect(564, 270, 58, 185);
        ctx.fillStyle = '#EC4899';
        ctx.beginPath();
        ctx.moveTo(332, 270);
        ctx.lineTo(367, 205);
        ctx.lineTo(402, 270);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(558, 270);
        ctx.lineTo(593, 205);
        ctx.lineTo(628, 270);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#F43F5E';
        ctx.beginPath();
        ctx.moveTo(438, 235);
        ctx.lineTo(480, 150);
        ctx.lineTo(522, 235);
        ctx.closePath();
        ctx.fill();
      } else if (activeScene.id === 'ocean') {
        // Soft water wave and coral bubbles
        ctx.fillStyle = 'rgba(2, 132, 199, 0.35)';
        ctx.beginPath();
        ctx.moveTo(0, height * 0.6);
        ctx.quadraticCurveTo(width * 0.32, height * 0.52, width * 0.66, height * 0.62);
        ctx.quadraticCurveTo(width * 0.86, height * 0.68, width, height * 0.58);
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fill();
      } else if (activeScene.id === 'mountain') {
        // Snowy alpine peaks
        ctx.fillStyle = '#7C77A8';
        ctx.beginPath();
        ctx.moveTo(90, height * 0.78);
        ctx.lineTo(310, 175);
        ctx.lineTo(540, height * 0.78);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#5F5A8E';
        ctx.beginPath();
        ctx.moveTo(420, height * 0.8);
        ctx.lineTo(660, 150);
        ctx.lineTo(900, height * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(255, 250);
        ctx.lineTo(310, 175);
        ctx.lineTo(368, 250);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(600, 232);
        ctx.lineTo(660, 150);
        ctx.lineTo(720, 232);
        ctx.closePath();
        ctx.fill();
      } else if (activeScene.id === 'dino') {
        // Prehistoric volcano & palm silhouette
        ctx.fillStyle = '#9A3412';
        ctx.beginPath();
        ctx.moveTo(615, height * 0.75);
        ctx.lineTo(710, 200);
        ctx.lineTo(772, 200);
        ctx.lineTo(875, height * 0.75);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(706, 200);
        ctx.quadraticCurveTo(741, 145, 776, 200);
        ctx.closePath();
        ctx.fill();
      }

      // Decorative horizon hill
      ctx.fillStyle = activeTheme.hillBack;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.72);
      ctx.quadraticCurveTo(width * 0.35, height * 0.56, width * 0.7, height * 0.7);
      ctx.quadraticCurveTo(width * 0.88, height * 0.76, width, height * 0.66);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = activeTheme.hillFront;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.82);
      ctx.quadraticCurveTo(width * 0.48, height * 0.7, width, height * 0.8);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // Sun / Moon accent
      ctx.fillStyle = activeTheme.accent;
      ctx.beginPath();
      ctx.arc(width - 110, 102, 42, 0, Math.PI * 2);
      ctx.fill();

      // Draw each placed sticker image
      for (const node of sceneStickers) {
        const sticker = catalogById.get(node.stickerId);
        if (!sticker) continue;
        const size = Math.round(118 * clampStickerScale(node.scale));
        const cx = (node.x / 100) * width;
        const cy = (node.y / 100) * height;
        const url = resolveWebAssetUrl(getStickerImage(sticker.id) || getStickerImage(sticker.emoji));
        let drawn = false;
        if (url) {
          drawn = await new Promise<boolean>((resolve) => {
            const img = new window.Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              try {
                ctx.drawImage(img, cx - size / 2, cy - size / 2, size, size);
                resolve(true);
              } catch {
                resolve(false);
              }
            };
            img.onerror = () => resolve(false);
            img.src = url;
          });
        }
        if (!drawn) {
          ctx.font = `${Math.round(size * 0.65)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(sticker.emoji, cx, cy);
        }
      }

      // Keepsake postcard border + auto-sized header badge
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 18;
      ctx.strokeRect(9, 9, width - 18, height - 18);

      ctx.font = 'bold 24px sans-serif';
      const titleLabel = `${childName ? `${childName} — ` : ''}${activeScene.name[language] || activeScene.name.en}`;
      const pillW = Math.min(width - 64, Math.max(260, Math.ceil(ctx.measureText(titleLabel).width) + 48));
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(28, 26, pillW, 56);
      ctx.fillStyle = '#2B2757';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(titleLabel, 48, 54, pillW - 36);

      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `clevo-kids-scene-${activeScene.id}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      soundEffects.playCorrectSound();
      setKeepsakeStatus(
        tr(language, {
          gu: 'તમારું 3D કીપસેક કાર્ડ ડાઉનલોડ થઈ ગયું!',
          hi: 'आपका 3D कीपसेक कार्ड डाउनलोड हो गया!',
          en: 'Your 3D keepsake postcard PNG was downloaded!',
        })
      );
    } catch {
      setKeepsakeStatus(
        tr(language, {
          gu: 'કાર્ડ તમારા આલ્બમમાં સુરક્ષિત સેવ થઈ ગયું!',
          hi: 'कार्ड आपके एल्बम में सुरक्षित सेव हो गया!',
          en: 'Scene saved safely to your Clevo Kids Album!',
        })
      );
    } finally {
      setExportingPng(false);
    }
  };

  const handleNativeShareKeepsake = async () => {
    soundEffects.playBubblePop();
    const names = sceneStickers
      .map((s) => catalogById.get(s.stickerId))
      .filter((s): s is StickerItem => Boolean(s))
      .map((s) => getStickerName(s, language))
      .join(', ');

    try {
      await Share.share({
        message: tr(language, {
          gu: `${childName || 'Little Star'} નું 3D સ્ટીકર સીન — ${activeScene.name.gu}: ${names || activeScene.name.gu}`,
          hi: `${childName || 'Little Star'} का 3D स्टिकर सीन — ${activeScene.name.hi}: ${names || activeScene.name.hi}`,
          en: `${childName || 'Little Star'}'s 3D Sticker Scene — ${activeScene.name.en}: ${names || activeScene.name.en}`,
        }),
      });
      setKeepsakeStatus(
        tr(language, {
          gu: 'કીપસેક કાર્ડ શેર અને સેવ થયું!',
          hi: 'कीपसेक कार्ड शेयर और सेव हुआ!',
          en: 'Keepsake card shared & saved!',
        })
      );
    } catch {
      setKeepsakeStatus(
        tr(language, {
          gu: 'સીન આલ્બમમાં સુરક્ષિત સેવ થયું!',
          hi: 'सीन एल्बम में सुरक्षित सेव हुआ!',
          en: 'Scene saved to your Album!',
        })
      );
    }
  };

  return (
    <View
      style={styles.root}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 120) setRootWidth(w);
      }}
    >
      {/* Standard-tailored studio banner */}
      <ClayCard tone="sky" elevation={2} style={styles.studioHeaderCard}>
        <View style={styles.studioHeaderTop}>
          <View style={styles.studioBadge}>
            <Text style={styles.studioBadgeText}>{standardInfo.badge}</Text>
          </View>
          <View style={styles.sceneCountChip}>
            <Art.StarArt size={15} />
            <Text style={styles.sceneCountChipText}>
              {formatNumberDigits(sceneStickers.length, language)} / {formatNumberDigits(MAX_SCENE_STICKERS, language)}
            </Text>
          </View>
        </View>
        <Text style={styles.studioTitle}>{standardInfo.title}</Text>
        <Text style={styles.studioSub}>{standardInfo.subtitle}</Text>
      </ClayCard>

      <View style={isWideStudio ? styles.studioSplitRow : styles.studioStackCol}>
        <View style={isWideStudio ? styles.studioStageCol : styles.studioFullCol}>
          {/* Scene Backdrop Switcher (wraps cleanly on wide screens so no world pill clips) */}
          {(() => {
            const renderScenePills = () =>
              ALL_STICKER_SCENES.map((scene) => {
                const active = scene.id === activeSceneId;
                const sceneCost = getSceneCoinPrice(scene.id);
                const isSceneUnlocked = sceneCost === 0 || unlockedSceneBackdrops.includes(scene.id);
                const theme = getSceneVisualTheme(scene.id);
                const IconArt = SCENE_ICON_ART[scene.id] || Art.StarArt;
                const countInScene = placedList.filter((p) => p.sceneId === scene.id).length;

                return (
                  <TouchableOpacity
                    key={scene.id}
                    onPress={() => {
                      soundEffects.playBubblePop();
                      if (!isSceneUnlocked) {
                        setPendingBuyScene(scene);
                        return;
                      }
                      stopStoryPlayback();
                      setActiveSceneId(scene.id);
                      setSelectedPlacedId(null);
                      setStoryCaption(null);
                    }}
                    activeOpacity={0.88}
                    style={[
                      styles.scenePill,
                      active
                        ? { backgroundColor: theme.badgeBg, borderColor: theme.accent, borderBottomWidth: 3 }
                        : styles.scenePillInactive,
                      webStyle({ cursor: 'pointer' }),
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <IconArt size={18} />
                    <Text
                      style={[
                        styles.scenePillText,
                        active && { color: theme.badgeText, fontWeight: '700' },
                      ]}
                      numberOfLines={1}
                    >
                      {scene.name[language] || scene.name.en}
                    </Text>
                    {!isSceneUnlocked ? (
                      <View style={styles.scenePriceChip}>
                        <GoldCoinIcon size={12} />
                        <Text style={styles.scenePriceChipText}>
                          {formatNumberDigits(sceneCost, language)}
                        </Text>
                      </View>
                    ) : countInScene > 0 ? (
                      <View style={styles.sceneMiniCount}>
                        <Text style={styles.sceneMiniCountText}>{formatNumberDigits(countInScene, language)}</Text>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              });

            return rootWidth >= 520 ? (
              <View style={styles.scenesWrapRow}>{renderScenePills()}</View>
            ) : (
              <HorizontalScrollRow
                showsHorizontalScrollIndicator={false}
                style={styles.scenesScroll}
                contentContainerStyle={styles.scenesRow}
              >
                {renderScenePills()}
              </HorizontalScrollRow>
            );
          })()}

          {/* Interactive Drag-and-Drop Stage */}
          <View
            style={[
              styles.stageFrame,
              { height: stageHeight, borderColor: activeTheme.accent },
              clayShadow(2),
            ]}
            onLayout={handleCanvasLayout}
            testID="sticker-scene-canvas"
          >
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <SceneBackdropSvg sceneId={activeSceneId} uid="main" />
            </View>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setSelectedPlacedId(null)}
              accessible={false}
            />

            <View style={[styles.stageTopChip, { backgroundColor: activeTheme.badgeBg }]} pointerEvents="none">
              <Text style={[styles.stageTopChipText, { color: activeTheme.badgeText }]}>
                {activeScene.name[language] || activeScene.name.en}
              </Text>
            </View>

            {sceneStickers.length === 0 && (
              <View style={styles.emptyStageHint} pointerEvents="none">
                <Art.PaletteArt size={42} />
                <Text style={[styles.emptyStageText, activeTheme.isNight && { color: '#FFFFFF', backgroundColor: 'rgba(15,23,42,0.72)' }]}>
                  {tr(language, {
                    gu: 'નીચેથી સ્ટીકર ટૅપ કરો અને અહીં ખેંચીને ગોઠવો!',
                    hi: 'नीचे से स्टिकर टैप करें और यहाँ खींचकर सजाएं!',
                    en: isWideStudio
                      ? 'Tap any 3D sticker on the right, then drag & resize it here!'
                      : 'Tap any 3D sticker below, then drag & resize it here!',
                  })}
                </Text>
              </View>
            )}

            {sceneStickers.map((item) => {
              const sticker = catalogById.get(item.stickerId);
              if (!sticker) return null;
              return (
                <DraggablePlacedSticker
                  key={item.id}
                  item={item}
                  sticker={sticker}
                  canvasSize={canvasSize}
                  selected={item.id === selectedPlacedId}
                  isStorySpotlight={item.id === activeStoryItemId}
                  onSelect={setSelectedPlacedId}
                  onCommitPosition={handleCommitPosition}
                />
              );
            })}
          </View>

          {/* Live Story Subtitle Banner */}
          {storyCaption && (
            <View style={[styles.captionBanner, { backgroundColor: kidTones.sun.tint, borderColor: kidTones.sun.edge }]}>
              <VolumeIcon size={18} color={kidTones.sun.text} />
              <Text style={styles.captionText}>{storyCaption}</Text>
            </View>
          )}

          {/* Selected Sticker Resize / Sound / Remove Dock (no nested buttons!) */}
          {selectedPlaced && selectedStickerItem && (
            <ClayCard tone="lavender" elevation={1} style={styles.inspectorDock}>
              <View style={styles.inspectorLeft}>
                <Text style={styles.inspectorName} numberOfLines={1}>
                  {getStickerName(selectedStickerItem, language)}
                </Text>
                <Text style={styles.inspectorHint}>
                  {tr(language, { gu: 'કદ', hi: 'आकार', en: 'Size' })}{' '}
                  {formatNumberDigits(Math.round(selectedPlaced.scale * 100), language)}%
                </Text>
              </View>
              <View style={styles.inspectorActions}>
                <TouchableOpacity
                  onPress={() => handleResizeSelected(-0.15)}
                  hitSlop={TOOL_CIRCLE_HIT_SLOP}
                  disabled={selectedPlaced.scale <= MIN_STICKER_SCALE}
                  style={[
                    styles.toolCircleBtn,
                    selectedPlaced.scale <= MIN_STICKER_SCALE && styles.toolBtnDisabled,
                  ]}
                  accessibilityLabel={accessibilityText(language, "Shrink sticker")}
                >
                  <Text style={styles.toolSymbol}>−</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleResizeSelected(0.15)}
                  hitSlop={TOOL_CIRCLE_HIT_SLOP}
                  disabled={selectedPlaced.scale >= MAX_STICKER_SCALE}
                  style={[
                    styles.toolCircleBtn,
                    selectedPlaced.scale >= MAX_STICKER_SCALE && styles.toolBtnDisabled,
                  ]}
                  accessibilityLabel={accessibilityText(language, "Enlarge sticker")}
                >
                  <Text style={styles.toolSymbol}>＋</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => { void handleSpeakSelected(); }}
                  hitSlop={TOOL_CIRCLE_HIT_SLOP}
                  style={[styles.toolCircleBtn, { backgroundColor: '#DCFCE7', borderColor: '#16A34A' }]}
                  accessibilityLabel={accessibilityText(language, "Speak sticker sound")}
                >
                  <VolumeIcon size={18} color="#15803D" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleRemoveSelected}
                  hitSlop={TOOL_CIRCLE_HIT_SLOP}
                  style={[styles.toolCircleBtn, { backgroundColor: '#FFE4E6', borderColor: '#E11D48' }]}
                  accessibilityLabel={accessibilityText(language, "Remove sticker")}
                >
                  <TrashIcon size={18} color="#BE123C" />
                </TouchableOpacity>
              </View>
            </ClayCard>
          )}

          {/* Primary Action Row: Play Story + Save Keepsake + Clear */}
          <View style={[styles.actionRow, !isWideStudio && rootWidth >= 600 && styles.actionRowCentered]}>
            <ClayButton
              tone={isPlayingStory ? 'coral' : 'mint'}
              size="md"
              onPress={handlePlayStory}
              style={styles.actionPrimaryBtn}
              testID="scene-play-story-btn"
            >
              <View style={styles.btnInner}>
                <Glyph name={isPlayingStory ? 'stop' : 'play'} size={18} color="#FFFFFF" strokeWidth={2.6} />
                <Text style={styles.btnLightLabel}>
                  {isPlayingStory
                    ? tr(language, { gu: 'વાર્તા રોકો', hi: 'कहानी रोकें', en: 'Stop Story' })
                    : tr(language, { gu: 'વાર્તા ચલાવો', hi: 'कहानी चलाएं', en: 'Play Story' })}
                </Text>
              </View>
            </ClayButton>

            <ClayButton
              tone="sun"
              size="md"
              onPress={handleOpenKeepsake}
              style={styles.actionSaveBtn}
              testID="scene-save-card-btn"
            >
              <View style={styles.btnInner}>
                <Glyph name="sparkle" size={18} color="#FFFFFF" strokeWidth={2.4} />
                <Text style={styles.btnLightLabel}>
                  {tr(language, { gu: 'કાર્ડ સેવ', hi: 'कार्ड सेव', en: 'Save Card' })}
                </Text>
              </View>
            </ClayButton>

            {sceneStickers.length > 0 && (
              <TouchableOpacity
                onPress={handleClearScene}
                style={styles.clearBtn}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                accessibilityRole="button"
                accessibilityLabel={tr(language, { gu: 'સાફ કરો', hi: 'साफ़ करें', en: 'Clear scene' })}
              >
                <TrashIcon size={18} color="#5F5A8E" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Unlocked & Locked 3D Sticker Tray */}
        <View style={[styles.trayPanel, isWideStudio && styles.studioTrayCol]}>
          <View style={styles.trayHeader}>
            <Text style={styles.trayTitle}>
              {tr(language, {
                gu: 'સીનમાં મૂકવા માટે સ્ટીકર ટૅપ કરો',
                hi: 'सीन में जोड़ने के लिए स्टिकर टैप करें',
                en: 'Tap a 3D Sticker to Add',
              })}
            </Text>
          </View>

          <HorizontalScrollRow showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trayCatsRow}>
            <TouchableOpacity
              onPress={() => {
                soundEffects.playBubblePop();
                setActiveTrayCat('all');
              }}
              hitSlop={TRAY_CHIP_HIT_SLOP}
              activeOpacity={0.85}
              style={[
                styles.trayCatChip,
                activeTrayCat === 'all' ? styles.trayCatChipActive : styles.trayCatChipInactive,
                webStyle({ cursor: 'pointer' }),
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: activeTrayCat === 'all' }}
            >
              <Text style={[styles.trayCatText, activeTrayCat === 'all' && styles.trayCatTextActive]}>
                {tr(language, { gu: 'બધા', hi: 'सभी', en: 'All' })}
              </Text>
            </TouchableOpacity>
            {trayCategories.map((cat) => {
              const meta = getStickerCategoryMeta(cat, language);
              const active = activeTrayCat === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => {
                    soundEffects.playBubblePop();
                    setActiveTrayCat(cat);
                  }}
                  hitSlop={TRAY_CHIP_HIT_SLOP}
                  activeOpacity={0.85}
                  style={[
                    styles.trayCatChip,
                    active ? styles.trayCatChipActive : styles.trayCatChipInactive,
                    webStyle({ cursor: 'pointer' }),
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.trayCatText, active && styles.trayCatTextActive]}>
                    {meta.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </HorizontalScrollRow>

          <View style={[styles.trayGrid, { gap: trayGap }]}>
            {sortedCatalog.map((sticker) => {
              const unlocked = unlockedIds.has(sticker.id);
              const img = getStickerImage(sticker.id) || getStickerImage(sticker.emoji);
              const price = getStickerCoinPrice(sticker.id, sticker.category);
              return (
                <Pressable
                  key={sticker.id}
                  onPress={() => handleAddSticker(sticker)}
                  style={({ pressed }) => [
                    styles.trayCard,
                    { width: trayCardW },
                    unlocked ? styles.trayCardUnlocked : styles.trayCardLocked,
                    pressed && { transform: [{ scale: 0.95 }] },
                    webStyle({ cursor: 'pointer' }),
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={getStickerName(sticker, language)}
                >
                  {!unlocked && (
                    <View style={styles.trayCardLockDot} pointerEvents="none">
                      <Glyph name="lock" size={9} color="#92400E" strokeWidth={2.6} />
                    </View>
                  )}
                  <View style={[styles.trayImgBox, unlocked ? styles.trayImgBoxUnlocked : styles.trayImgBoxLocked]}>
                    {img ? (
                      <Remote3DImage
                        source={img}
                        style={[styles.trayImg, !unlocked && styles.trayImgLocked]}
                        contentFit="contain"
                        fallback={<Text style={[styles.trayEmoji, !unlocked && styles.trayImgLocked]}>{sticker.emoji}</Text>}
                      />
                    ) : (
                      <Text style={[styles.trayEmoji, !unlocked && styles.trayImgLocked]}>{sticker.emoji}</Text>
                    )}
                  </View>
                  <Text
                    style={[styles.trayLabel, !unlocked && styles.trayLabelLocked]}
                    numberOfLines={1}
                  >
                    {getStickerName(sticker, language)}
                  </Text>
                  {unlocked ? (
                    <View style={styles.trayAddPill}>
                      <Text style={styles.trayAddPillText}>
                        + {tr(language, { gu: 'ઉમેરો', hi: 'जोड़ें', en: 'Add' })}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.trayCoinPill}>
                      <GoldCoinIcon size={11} />
                      <Text style={styles.trayCoinText}>
                        {formatNumberDigits(price, language)}
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* Keepsake Postcard Preview & Download Modal */}
      <KidModal
        visible={showKeepsakeModal}
        onClose={() => setShowKeepsakeModal(false)}
        tone="sun"
        sparkles
        emblemIcon={<Art.MedalArt size={52} />}
        title={tr(language, {
          gu: 'તમારું 3D કીપસેક કાર્ડ તૈયાર છે!',
          hi: 'आपका 3D कीपसेक कार्ड तैयार है!',
          en: 'Your 3D Keepsake Card!',
        })}
        subtitle={
          childName
            ? `${childName} • ${activeScene.name[language] || activeScene.name.en}`
            : activeScene.name[language] || activeScene.name.en
        }
        maxWidth={460}
      >
        <View style={[styles.keepsakePreviewFrame, { borderColor: activeTheme.accent }]}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <SceneBackdropSvg sceneId={activeSceneId} uid="keepsake" />
          </View>
          {sceneStickers.map((node) => {
            const sticker = catalogById.get(node.stickerId);
            if (!sticker) return null;
            const box = Math.round(44 * clampStickerScale(node.scale));
            const img = getStickerImage(sticker.id) || getStickerImage(sticker.emoji);
            return (
              <View
                key={`keep-${node.id}`}
                style={[
                  styles.keepsakeMiniNode,
                  {
                    width: box,
                    height: box,
                    left: `${clampScenePercent(node.x)}%`,
                    top: `${clampScenePercent(node.y)}%`,
                    marginLeft: -box / 2,
                    marginTop: -box / 2,
                  },
                ]}
              >
                {img ? (
                  <Remote3DImage
                    source={img}
                    style={{ width: box, height: box }}
                    contentFit="contain"
                    fallback={<Text style={{ fontSize: box * 0.6 }}>{sticker.emoji}</Text>}
                  />
                ) : (
                  <Text style={{ fontSize: box * 0.6 }}>{sticker.emoji}</Text>
                )}
              </View>
            );
          })}
          <View style={styles.keepsakeWatermark}>
            <Text style={styles.keepsakeWatermarkText}>
              Clevo Kids • {formatNumberDigits(sceneStickers.length, language)}{' '}
              {tr(language, { gu: 'સ્ટીકરો', hi: 'स्टिकर', en: 'Stickers' })}
            </Text>
          </View>
        </View>

        {keepsakeStatus && (
          <View style={styles.keepsakeFeedback}>
            <Glyph name="check" size={16} color="#047857" strokeWidth={3} />
            <Text style={styles.keepsakeFeedbackText}>{keepsakeStatus}</Text>
          </View>
        )}

        <View style={styles.keepsakeBtns}>
          {Platform.OS === 'web' ? (
            <ClayButton
              tone="sky"
              size="md"
              onPress={handleDownloadWebKeepsake}
              disabled={exportingPng}
              style={{ flex: 1 }}
            >
              <Text style={styles.btnLightLabel}>
                {exportingPng
                  ? tr(language, { gu: 'બની રહ્યું છે...', hi: 'बन रहा है...', en: 'Creating PNG...' })
                  : tr(language, { gu: 'PNG કાર્ડ ડાઉનલોડ', hi: 'PNG कार्ड डाउनलोड', en: 'Download PNG Card' })}
              </Text>
            </ClayButton>
          ) : (
            <ClayButton tone="sky" size="md" onPress={handleNativeShareKeepsake} style={{ flex: 1 }}>
              <Text style={styles.btnLightLabel}>
                {tr(language, { gu: 'શેર / સેવ કરો', hi: 'शेयर / सेव करें', en: 'Share Keepsake' })}
              </Text>
            </ClayButton>
          )}
        </View>
      </KidModal>

      {/* Purchase Locked Sticker Modal */}
      {pendingBuySticker && (() => {
        const price = getStickerCoinPrice(pendingBuySticker.id, pendingBuySticker.category);
        const canAfford = coins >= price;
        const img = getStickerImage(pendingBuySticker.id) || getStickerImage(pendingBuySticker.emoji);
        const sName = getStickerName(pendingBuySticker, language);
        return (
          <KidModal
            visible={true}
            onClose={() => setPendingBuySticker(null)}
            tone="sun"
            sparkles
            emblemIcon={<GoldCoinIcon size={48} />}
            title={tr(language, {
              gu: `${sName} અનલૉક કરો`,
              hi: `${sName} अनलॉक करें`,
              en: `Unlock ${sName}`,
            })}
            subtitle={tr(language, {
              gu: `તમારા સિક્કા: ${formatNumberDigits(coins, 'gu')}`,
              hi: `आपके सिक्के: ${formatNumberDigits(coins, 'hi')}`,
              en: `Your Coins: ${coins}`,
            })}
            maxWidth={380}
          >
            <View style={styles.unlockPreviewBox}>
              {img ? (
                <Remote3DImage source={img} style={{ width: 88, height: 88 }} contentFit="contain" />
              ) : (
                <Text style={{ fontSize: 56 }}>{pendingBuySticker.emoji}</Text>
              )}
            </View>
            <Text style={styles.unlockHintText}>
              {canAfford
                ? tr(language, {
                  gu: `${formatNumberDigits(price, 'gu')} સિક્કા આપીને આ 3D સ્ટીકર તરત સીનમાં ઉમેરો!`,
                  hi: `${formatNumberDigits(price, 'hi')} सिक्कों से यह 3D स्टिकर अनलॉक करके सीन में जोड़ें!`,
                  en: `Spend ${price} coins to unlock & add ${sName} to your scene right now!`,
                })
                : tr(language, {
                  gu: `આ માટે ${formatNumberDigits(price, 'gu')} સિક્કા જોઈએ છે. રમતો રમીને વધુ સિક્કા કમાઓ!`,
                  hi: `इसके लिए ${formatNumberDigits(price, 'hi')} सिक्के चाहिए। खेल खेलकर और सिक्के कमाएं!`,
                  en: `Costs ${price} coins. Play lessons or games to collect a few more coins!`,
                })}
            </Text>
            <View style={styles.unlockModalBtns}>
              <ClayButton
                tone={canAfford ? 'sun' : 'sky'}
                size="md"
                onPress={async () => {
                  const target = pendingBuySticker;
                  if (!onPurchaseSticker) {
                    setPendingBuySticker(null);
                    return;
                  }
                  const bought = await onPurchaseSticker(target);
                  setPendingBuySticker(null);
                  if (bought) {
                    addStickerDirectToStage(target);
                  }
                }}
                style={{ flex: 1 }}
              >
                <View style={styles.btnInner}>
                  <GoldCoinIcon size={18} />
                  <Text
                    style={[
                      styles.btnLightLabel,
                      { color: canAfford ? kidTones.sun.onFill : kidTones.sky.onFill },
                    ]}
                  >
                    {canAfford
                      ? tr(language, {
                        gu: `${formatNumberDigits(price, 'gu')} સિક્કાથી ખોલો`,
                        hi: `${formatNumberDigits(price, 'hi')} सिक्कों में खरीदें`,
                        en: `Unlock for ${price}`,
                      })
                      : tr(language, { gu: 'ઓછા સિક્કા', hi: 'कम सिक्के', en: `Need ${price}` })}
                  </Text>
                </View>
              </ClayButton>
            </View>
          </KidModal>
        );
      })()}

      {/* Purchase Bonus Scene Backdrop Modal */}
      {pendingBuyScene && (() => {
        const price = getSceneCoinPrice(pendingBuyScene.id);
        const canAfford = coins >= price;
        const scName = pendingBuyScene.name[language] || pendingBuyScene.name.en;
        return (
          <KidModal
            visible={true}
            onClose={() => setPendingBuyScene(null)}
            tone="lavender"
            sparkles
            emblemIcon={<GoldCoinIcon size={48} />}
            title={tr(language, {
              gu: `${scName} ખોલો`,
              hi: `${scName} अनलॉक करें`,
              en: `Unlock ${scName}`,
            })}
            subtitle={tr(language, {
              gu: `તમારા સિક્કા: ${formatNumberDigits(coins, 'gu')}`,
              hi: `आपके सिक्के: ${formatNumberDigits(coins, 'hi')}`,
              en: `Your Coins: ${coins}`,
            })}
            maxWidth={400}
          >
            <View style={[styles.unlockScenePreview, { borderColor: getSceneVisualTheme(pendingBuyScene.id).accent }]}>
              <SceneBackdropSvg sceneId={pendingBuyScene.id} uid="buyPreview" />
            </View>
            <Text style={styles.unlockHintText}>
              {canAfford
                ? tr(language, {
                  gu: `${formatNumberDigits(price, 'gu')} સિક્કાથી આ નવું 3D બેકડ્રોપ હંમેશા માટે ખોલો!`,
                  hi: `${formatNumberDigits(price, 'hi')} सिक्कों में यह नया 3D सीन हमेशा के लिए अनलॉक करें!`,
                  en: `Unlock this bonus 3D world permanently for ${price} coins!`,
                })
                : tr(language, {
                  gu: `આ સીન ખોલવા ${formatNumberDigits(price, 'gu')} સિક્કા જોઈએ છે.`,
                  hi: `यह सीन खोलने के लिए ${formatNumberDigits(price, 'hi')} सिक्के चाहिए।`,
                  en: `This bonus scene costs ${price} coins.`,
                })}
            </Text>
            <View style={styles.unlockModalBtns}>
              <ClayButton
                tone={canAfford ? 'mint' : 'sky'}
                size="md"
                onPress={async () => {
                  const sc = pendingBuyScene;
                  if (!onPurchaseScene) {
                    setPendingBuyScene(null);
                    return;
                  }
                  const bought = await onPurchaseScene(sc);
                  setPendingBuyScene(null);
                  if (bought) {
                    stopStoryPlayback();
                    setActiveSceneId(sc.id);
                    setSelectedPlacedId(null);
                    setStoryCaption(null);
                  }
                }}
                style={{ flex: 1 }}
              >
                <View style={styles.btnInner}>
                  <GoldCoinIcon size={18} />
                  <Text
                    style={[
                      styles.btnLightLabel,
                      { color: canAfford ? kidTones.mint.onFill : kidTones.sky.onFill },
                    ]}
                  >
                    {canAfford
                      ? tr(language, {
                        gu: `${formatNumberDigits(price, 'gu')} સિક્કાથી ખોલો`,
                        hi: `${formatNumberDigits(price, 'hi')} सिक्कों में खरीदें`,
                        en: `Unlock for ${price}`,
                      })
                      : tr(language, { gu: 'ઓછા સિક્કા', hi: 'कम सिक्के', en: `Need ${price}` })}
                  </Text>
                </View>
              </ClayButton>
            </View>
          </KidModal>
        );
      })()}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    width: '100%',
    gap: 12,
  },
  studioHeaderCard: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  studioHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  studioBadge: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: kidRadii.pill,
    borderWidth: 1,
    borderColor: '#7DD3FC',
  },
  studioBadgeText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0369A1',
    letterSpacing: 0.4,
  },
  sceneCountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: kidRadii.pill,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  sceneCountChipText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#B45309',
  },
  studioTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: kidPalette.ink,
  },
  studioSub: {
    fontSize: 15,
    lineHeight: 21,
    color: kidPalette.inkMuted,
    marginTop: 2,
  },
  studioSplitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 18,
    width: '100%',
  },
  studioStackCol: {
    width: '100%',
    gap: 12,
  },
  studioStageCol: {
    flex: 1.08,
    minWidth: 0,
    gap: 12,
  },
  studioFullCol: {
    width: '100%',
    gap: 12,
  },
  trayPanel: {
    width: '100%',
    gap: 8,
  },
  studioTrayCol: {
    flex: 1,
    minWidth: 0,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: 24,
    padding: 14,
    borderWidth: 2,
    borderColor: '#EFE7F8',
  },
  scenesScroll: {
    width: '100%',
    flexGrow: 0,
  },
  scenesWrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  scenesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  scenePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 42,
    borderRadius: kidRadii.pill,
    borderWidth: 2,
  },
  scenePillInactive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#EFE7F8',
    borderBottomWidth: 3,
    borderBottomColor: '#E3D8F1',
  },
  scenePillText: {
    fontSize: 15,
    fontWeight: '500',
    color: kidPalette.inkSoft,
  },
  sceneMiniCount: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#2B2757',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  sceneMiniCountText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  stageFrame: {
    width: '100%',
    height: 264,
    borderRadius: 24,
    borderWidth: 2,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  stageTopChip: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: kidRadii.pill,
    zIndex: 5,
  },
  stageTopChipText: {
    fontSize: 15,
    fontWeight: '500',
  },
  emptyStageHint: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyStageText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2B2757',
    backgroundColor: 'rgba(255,255,255,0.86)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    textAlign: 'center',
    overflow: 'hidden',
  },
  placedNode: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  placedNodeSelected: {
    backgroundColor: 'rgba(255,255,255,0.34)',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  placedNodeSpotlight: {
    backgroundColor: 'rgba(254, 240, 138, 0.55)',
    borderWidth: 3,
    borderColor: '#F59E0B',
  },
  placedFallbackEmoji: {
    textAlign: 'center',
  },
  captionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 2,
  },
  captionText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: kidPalette.ink,
    lineHeight: 20,
  },
  inspectorDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  inspectorLeft: {
    flex: 1,
    minWidth: 0,
  },
  inspectorName: {
    fontSize: 15,
    fontWeight: '800',
    color: kidPalette.ink,
  },
  inspectorHint: {
    fontSize: 15,
    fontWeight: '700',
    color: kidPalette.inkMuted,
  },
  inspectorActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  toolCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E3D8F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolBtnDisabled: {
    opacity: 0.4,
  },
  toolSymbol: {
    fontSize: 19,
    fontWeight: '500',
    color: kidPalette.ink,
    lineHeight: 22,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  actionRowCentered: {
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  actionPrimaryBtn: {
    flex: 1.35,
  },
  actionSaveBtn: {
    flex: 1,
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  btnLightLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  clearBtn: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 4,
    borderBottomColor: '#E6DCF2',
  },
  trayHeader: {
    marginTop: 2,
  },
  trayTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: kidPalette.inkSoft,
  },
  trayCatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  trayCatChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: kidRadii.pill,
    borderWidth: 1.5,
  },
  trayCatChipActive: {
    backgroundColor: '#0369A1', // white label 5.9:1 (#0EA5E9 was 2.8:1)
    borderColor: '#075985',
  },
  trayCatChipInactive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E3D8F1',
  },
  trayCatText: {
    fontSize: 15,
    fontWeight: '500',
    color: kidPalette.inkSoft,
  },
  trayCatTextActive: {
    color: '#FFFFFF',
    fontWeight: '500',
  },
  trayGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingVertical: 4,
  },
  trayCard: {
    minHeight: 112,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderBottomWidth: 3.5,
    position: 'relative',
  },
  trayCardUnlocked: {
    backgroundColor: '#FFFFFF',
    borderColor: '#7DD3FC',
    borderBottomColor: '#38BDF8',
  },
  trayCardLocked: {
    backgroundColor: '#FFFFFF',
    borderColor: '#EFE7F8',
    borderBottomColor: '#E3D8F1',
  },
  trayCardLockDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  trayImgBox: {
    width: 54,
    height: 54,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trayImgBoxUnlocked: {
    backgroundColor: '#F0F9FF',
  },
  trayImgBoxLocked: {
    backgroundColor: '#F8FAFC',
  },
  trayImg: {
    width: 44,
    height: 44,
  },
  trayImgLocked: {
    opacity: 0.78,
  },
  trayEmoji: {
    fontSize: 30,
  },
  trayLabel: {
    marginTop: 4,
    width: '100%',
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
    color: kidPalette.ink,
    textAlign: 'center',
  },
  trayLabelLocked: {
    color: kidPalette.inkSoft,
  },
  trayAddPill: {
    marginTop: 4,
    backgroundColor: '#ECFDF5',
    borderWidth: 2,
    borderColor: '#6EE7B7',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderBottomWidth: 4,
    borderBottomColor: '#23DF95',
  },
  trayAddPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#047857',
  },
  keepsakePreviewFrame: {
    width: '100%',
    height: 190,
    borderRadius: 20,
    borderWidth: 3,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 12,
  },
  keepsakeMiniNode: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keepsakeWatermark: {
    position: 'absolute',
    bottom: 8,
    right: 10,
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: kidRadii.pill,
  },
  keepsakeWatermarkText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2B2757',
  },
  keepsakeFeedback: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#D1FAE5',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 10,
    borderBottomWidth: 4,
    borderBottomColor: '#5FF1A6',
  },
  keepsakeFeedbackText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#047857',
  },
  keepsakeBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  scenePriceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 2,
    borderColor: '#F59E0B',
    borderBottomWidth: 4,
    borderBottomColor: '#AB6C02',
  },
  scenePriceChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#B45309',
  },
  trayCoinPill: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEF3C7',
    borderWidth: 2,
    borderColor: '#F59E0B',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderBottomWidth: 4,
    borderBottomColor: '#AB6C02',
  },
  trayCoinText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
  },
  unlockPreviewBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  unlockScenePreview: {
    width: '100%',
    height: 120,
    borderRadius: 16,
    borderWidth: 2,
    overflow: 'hidden',
    marginBottom: 10,
  },
  unlockHintText: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    color: kidPalette.inkSoft,
    textAlign: 'center',
    marginBottom: 14,
  },
  unlockModalBtns: {
    flexDirection: 'row',
    gap: 10,
  },
});
