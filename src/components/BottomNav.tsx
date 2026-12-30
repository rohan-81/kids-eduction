import React, { useEffect, useRef, useId, useState } from 'react';
import { View, StyleSheet, Pressable, Animated, useWindowDimensions, Platform } from 'react-native';
import { useSafeRouter, type AppRoute } from '../utils/navigationHelper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Rect, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { soundEffects } from '../services/soundEffects';
import { audioService } from '../services/audioService';
import { useSettings } from '../context/AppContext';
import { kidSizes } from '../theme/kidTheme';
import { cloudColors, cloudGradients, cloudShadow, cloudSizes } from '../theme/cloudTheme';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { CloudIcon, type CloudIconName } from './cloud/CloudIcon';
import { GradientFill } from './cloud/primitives';
import { webStyle } from '../utils/webStyle';

export type BottomNavTab =
  | 'home'
  | 'learn'
  | 'classes'
  | 'games'
  | 'challenges'
  | 'adventure'
  | 'progress'
  | 'rewards'
  | 'stories'
  | 'profile';

interface BottomNavProps {
  activeTab?: BottomNavTab;
  /** Colour the fade shield under the bar to match the screen background. */
  backdrop?: 'sunshine' | 'sky';
}


const useNative = Platform.OS !== 'web';
/** Inactive icon colour on the navy pill. */
const MUTED = 'rgba(255,255,255,0.55)';

interface TabButtonProps {
  label: string;
  icon: CloudIconName;
  active: boolean;
  size: number;
  onPress: () => void;
}

/** One icon-only tab; the label stays as the accessibility label. */
const TabButton = React.memo<TabButtonProps>(({ label, icon, active, size, onPress }) => {
  const squash = useRef(new Animated.Value(1)).current;
  return (
    <Pressable
      style={[styles.tabBtn, webStyle({ cursor: 'pointer' })]}
      onPress={onPress}
      onPressIn={() => Animated.timing(squash, { toValue: 0.9, duration: 90, useNativeDriver: useNative }).start()}
      onPressOut={() => Animated.spring(squash, { toValue: 1, damping: 14, stiffness: 260, useNativeDriver: useNative }).start()}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
    >
      <Animated.View style={[styles.tabIcon, { width: size, height: size, transform: [{ scale: squash }] }]}>
        <CloudIcon name={icon} size={24} color={active ? cloudColors.navy : MUTED} strokeWidth={active ? 2.4 : 2.2} />
      </Animated.View>
    </Pressable>
  );
});

/**
 * P3 Cloud Glass floating nav: dark navy pill (22 from the edges and the bottom, 74 high),
 * icon-only tabs, a 54px peach circle under the active tab that slides between tabs.
 */
export const BottomNav = React.memo<BottomNavProps>(({ activeTab = 'home', backdrop = 'sky' }) => {
  const router = useSafeRouter();
  const { language } = useSettings();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const navGradId = `bottomNavFadeGrad_${useId().replace(/:/g, '')}`;
  const isCompact = width < 380;
  const navMaxWidth = width >= 1024 ? 680 : width >= 768 ? 620 : 540;
  const barH = isCompact ? 66 : cloudSizes.nav;
  const dot = isCompact ? 48 : cloudSizes.navActive;
  const bottomGap = Math.max(insets.bottom, Platform.OS === 'ios' ? 14 : 10) + (isCompact ? 6 : 12);
  const [barW, setBarW] = useState(0);
  // 5 primary navigation destinations matching Reference 1 (High Contrast & Clear Visibility)
  const navItems = [
    {
      id: 'home',
      label: language === 'gu' ? 'હોમ' : language === 'hi' ? 'होम' : 'Home',
      href: '/home',
      icon: 'home' as CloudIconName,
    },
    {
      id: 'learn',
      label: language === 'gu' ? 'શીખો' : language === 'hi' ? 'सीखें' : 'Learn',
      href: '/subjects',
      icon: 'book' as CloudIconName,
    },
    {
      id: 'games',
      label: language === 'gu' ? 'રમતો' : language === 'hi' ? 'खेल' : 'Games',
      href: '/games',
      icon: 'games' as CloudIconName,
    },
    {
      id: 'stories',
      label: language === 'gu' ? 'વાર્તા' : language === 'hi' ? 'कहानी' : 'Stories',
      href: '/stories',
      icon: 'story' as CloudIconName,
    },
    {
      id: 'profile',
      label: language === 'gu' ? 'પ્રોફાઇલ' : language === 'hi' ? 'प्रोफ़ाइल' : 'Profile',
      href: '/profile',
      icon: 'user' as CloudIconName,
    },
  ] satisfies ReadonlyArray<{ href: AppRoute; [key: string]: unknown }>;

  const isActiveItem = (id: string) =>
    activeTab === id ||
    (id === 'games' && (activeTab === 'challenges' || activeTab === 'adventure')) ||
    (id === 'learn' && activeTab === 'classes') ||
    // Progress & rewards live under the child's Profile (reachable via "My Progress").
    (id === 'profile' && (activeTab === 'progress' || activeTab === 'rewards'));
  const foundIndex = navItems.findIndex((item) => isActiveItem(item.id));
  const hasActive = foundIndex >= 0;
  const activeIndex = Math.max(0, foundIndex);

  const PAD = 10;
  const slot = barW > 0 ? (barW - PAD * 2) / navItems.length : 0;
  const targetX = PAD + slot * activeIndex + slot / 2 - dot / 2;
  const slide = useRef(new Animated.Value(targetX)).current;
  const placed = useRef(false);
  useEffect(() => {
    if (!slot) return;
    if (!placed.current || reduceMotion) {
      slide.setValue(targetX);
      placed.current = true;
      return;
    }
    Animated.spring(slide, { toValue: targetX, damping: 16, stiffness: 220, mass: 0.8, useNativeDriver: useNative }).start();
  }, [targetX, slot, reduceMotion, slide]);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.navOuterWrapper,
        width < 360 && { paddingHorizontal: 12 },
        { paddingBottom: bottomGap },
      ]}
    >
      {/* Fade scrolling content beneath the floating bar (legacy sunshine shield ends in #FDE68A). */}
      <View
        pointerEvents="none"
        style={[
          styles.navShield,
          { height: (isCompact ? 64 : kidSizes.tabBar) + bottomGap + 18 },
        ]}
      >
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            {backdrop === 'sky' ? (
              <SvgLinearGradient id={navGradId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={cloudColors.bgBottom} stopOpacity="0" />
                <Stop offset="45%" stopColor={cloudColors.bgBottom} stopOpacity="0.8" />
                <Stop offset="100%" stopColor={cloudColors.bgBottom} stopOpacity="1" />
              </SvgLinearGradient>
            ) : (
              <SvgLinearGradient id={navGradId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#FFFDF5" stopOpacity="0" />
                <Stop offset="42%" stopColor="#FEF9C3" stopOpacity="0.98" />
                <Stop offset="100%" stopColor="#FDE68A" stopOpacity="1" />
              </SvgLinearGradient>
            )}
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${navGradId})`} />
        </Svg>
      </View>
      <View
        style={[styles.container, { maxWidth: navMaxWidth, height: barH, borderRadius: barH / 2 }]}
        accessibilityRole="tablist"
        onLayout={(e) => setBarW(e.nativeEvent.layout.width)}
      >
        {hasActive && slot > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activeDot,
              { width: dot, height: dot, borderRadius: dot / 2, top: (barH - dot) / 2, transform: [{ translateX: slide }] },
            ]}
          >
            <GradientFill colors={cloudGradients.peach} radius={dot / 2} />
          </Animated.View>
        ) : null}
        {navItems.map((item, index) => (
          <TabButton
            key={item.id}
            label={item.label}
            icon={item.icon}
            active={hasActive && index === activeIndex}
            size={dot}
            onPress={() => {
              audioService.stop();
              soundEffects.stopAnimalSound();
              soundEffects.stopBgm();
              soundEffects.playBubblePop();
              if (activeTab === item.id) return;
              router.replace(item.href);
            }}
          />
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  navShield: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: -1,
  },
  navOuterWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 100,
    paddingHorizontal: 14,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cloudColors.navy,
    paddingHorizontal: 10,
    width: '100%',
    ...cloudShadow.nav,
  },
  activeDot: {
    position: 'absolute',
    left: 0,
    backgroundColor: cloudColors.peach,
    ...cloudShadow.navActive,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
  },
  tabIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
