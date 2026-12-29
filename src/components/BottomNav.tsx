import React, { useEffect, useRef, useId } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, useWindowDimensions, Platform } from 'react-native';
import { useSafeRouter, type AppRoute } from '../utils/navigationHelper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect, Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { soundEffects } from '../services/soundEffects';
import { audioService } from '../services/audioService';
import { useSettings } from '../context/AppContext';
import { kidSizes } from '../theme/kidTheme';
import { clayInk, clayTones } from '../theme/clayTheme';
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

/** Inactive icons: soft filled lilac clay shapes (A2 dock) with white detail lines. */
const MUTED = '#C3BBE6';
const MUTED_DETAIL = '#FFFFFF';
/** Detail strokes drawn on top of a white (active) icon. */
const ACTIVE_DETAIL = clayTones.orange.d;
const useNative = Platform.OS !== 'web';

interface TabButtonProps {
  label: string;
  active: boolean;
  compact: boolean;
  renderIcon: (active: boolean, color: string) => React.ReactNode;
  onPress: () => void;
}

/** One tactile tab: squashes on press; the active tab sits on a raised orange clay pill. */
const TabButton = React.memo<TabButtonProps>(({ label, active, compact, renderIcon, onPress }) => {
  const lift = useRef(new Animated.Value(active ? 1 : 0)).current;
  const squash = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(lift, { toValue: active ? 1 : 0, friction: 5, tension: 120, useNativeDriver: useNative }).start();
  }, [active, lift]);

  const translateY = lift.interpolate({ inputRange: [0, 1], outputRange: [0, -3] });
  const bubbleScale = lift.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });
  const iconScale = lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const pillW = compact ? 46 : 56;
  const pillH = compact ? 32 : 36;

  return (
    <Pressable
      style={[styles.tabBtn, webStyle({ cursor: 'pointer' })]}
      onPress={onPress}
      onPressIn={() => Animated.timing(squash, { toValue: 0.86, duration: 70, useNativeDriver: useNative }).start()}
      onPressOut={() => Animated.spring(squash, { toValue: 1, friction: 3, tension: 180, useNativeDriver: useNative }).start()}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
    >
      <Animated.View style={{ alignItems: 'center', transform: [{ translateY }, { scale: squash }] }}>
        <View style={{ width: pillW, height: pillH + 4, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.bubble,
              {
                width: pillW,
                height: pillH,
                borderRadius: pillH / 2,
                opacity: lift,
                transform: [{ scale: bubbleScale }],
              },
            ]}
          />
          <Animated.View style={{ transform: [{ scale: iconScale }] }}>{renderIcon(active, '#FFFFFF')}</Animated.View>
        </View>
        <Text
          style={[styles.tabLabel, compact && styles.tabLabelCompact, active && styles.tabLabelActive]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
});

export const BottomNav = React.memo<BottomNavProps>(({ activeTab = 'home', backdrop = 'sky' }) => {
  const router = useSafeRouter();
  const { language } = useSettings();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const navGradId = `bottomNavFadeGrad_${useId().replace(/:/g, '')}`;
  const isCompact = width < 380;
  const navMaxWidth = width >= 1024 ? 680 : width >= 768 ? 620 : 540;
  // 5 primary navigation destinations matching Reference 1 (High Contrast & Clear Visibility)
  const navItems = [
    {
      id: 'home',
      label: language === 'gu' ? 'હોમ' : language === 'hi' ? 'होम' : 'Home',
      href: '/home',
      icon: (active: boolean, c: string) => (
        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
          <Path
            d="M3 10.5L12 3L21 10.5V20C21 20.6 20.6 21 20 21H15V14H9V21H4C3.4 21 3 20.6 3 20V10.5Z"
            fill={active ? c : MUTED}
            stroke={active ? c : MUTED}
            strokeWidth={active ? 2.4 : 2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      ),
    },
    {
      id: 'learn',
      label: language === 'gu' ? 'શીખો' : language === 'hi' ? 'सीखें' : 'Learn',
      href: '/subjects',
      icon: (active: boolean, c: string) => (
        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 4L3 8.5L12 13L21 8.5L12 4Z"
            fill={active ? c : MUTED}
            stroke={active ? c : MUTED}
            strokeWidth={active ? 2.4 : 2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M6 10.5V16C6 18 8.7 20 12 20C15.3 20 18 18 18 16V10.5"
            stroke={active ? c : MUTED}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path d="M21 8.5V15" stroke={active ? c : MUTED} strokeWidth={2.2} strokeLinecap="round" />
        </Svg>
      ),
    },
    {
      id: 'games',
      label: language === 'gu' ? 'રમતો' : language === 'hi' ? 'खेल' : 'Games',
      href: '/games',
      icon: (active: boolean, c: string) => (
        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
          <Rect
            x="3"
            y="6"
            width="18"
            height="13"
            rx="5"
            fill={active ? c : MUTED}
            stroke={active ? c : MUTED}
            strokeWidth={2.2}
          />
          <Path
            d="M7 12.5H11M9 10.5V14.5"
            stroke={active ? ACTIVE_DETAIL : MUTED_DETAIL}
            strokeWidth={2}
            strokeLinecap="round"
          />
          <Circle cx="16" cy="11.5" r="1.3" fill={active ? ACTIVE_DETAIL : MUTED_DETAIL} />
          <Circle cx="18" cy="13.5" r="1.3" fill={active ? ACTIVE_DETAIL : MUTED_DETAIL} />
        </Svg>
      ),
    },
    {
      id: 'stories',
      label: language === 'gu' ? 'વાર્તા' : language === 'hi' ? 'कहानी' : 'Stories',
      href: '/stories',
      icon: (active: boolean, c: string) => (
        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
          {/* Open picture book */}
          <Path
            d="M12 6.5C10 5 7 4.5 3.5 5V18.5C7 18 10 18.5 12 20C14 18.5 17 18 20.5 18.5V5C17 4.5 14 5 12 6.5Z"
            fill={active ? c : MUTED}
            stroke={active ? c : MUTED}
            strokeWidth={2.2}
            strokeLinejoin="round"
          />
          <Path d="M12 6.5V20" stroke={active ? ACTIVE_DETAIL : MUTED_DETAIL} strokeWidth={2} strokeLinecap="round" />
          {/* Gentle page lines to clearly look like an open book */}
          <Path d="M6 9.5H9.5M6 13H9.5M6 16.5H9" stroke={active ? ACTIVE_DETAIL : MUTED_DETAIL} strokeWidth={1.5} strokeLinecap="round" />
          <Path d="M14.5 9.5H18M14.5 13H18M15 16.5H18" stroke={active ? ACTIVE_DETAIL : MUTED_DETAIL} strokeWidth={1.5} strokeLinecap="round" />
        </Svg>
      ),
    },
    {
      id: 'profile',
      label: language === 'gu' ? 'પ્રોફાઇલ' : language === 'hi' ? 'प्रोफ़ाइल' : 'Profile',
      href: '/profile',
      icon: (active: boolean, c: string) => (
        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
          <Circle
            cx="12"
            cy="8"
            r="4.5"
            fill={active ? c : MUTED}
            stroke={active ? c : MUTED}
            strokeWidth={active ? 2.4 : 2.2}
          />
          <Path
            d="M4 20C4 16.5 7.5 14.5 12 14.5C16.5 14.5 20 16.5 20 20"
            stroke={active ? c : MUTED}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        </Svg>
      ),
    },
  ] satisfies ReadonlyArray<{ href: AppRoute; [key: string]: unknown }>;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.navOuterWrapper,
        width < 360 && { paddingHorizontal: 8 },
        { paddingBottom: Math.max(insets.bottom, Platform.OS === 'ios' ? 14 : 10) },
      ]}
    >
      {/* Fade scrolling content beneath the floating bar. */}
      <View
        pointerEvents="none"
        style={[
          styles.navShield,
          { height: (isCompact ? 64 : kidSizes.tabBar) + Math.max(insets.bottom, Platform.OS === 'ios' ? 14 : 10) },
        ]}
      >
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            {backdrop === 'sky' ? (
              <SvgLinearGradient id={navGradId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#FFF6EA" stopOpacity="0" />
                <Stop offset="30%" stopColor="#FFF4E7" stopOpacity="0.85" />
                <Stop offset="55%" stopColor="#FFF3E4" stopOpacity="1" />
                <Stop offset="100%" stopColor="#FFF3E4" stopOpacity="1" />
              </SvgLinearGradient>
            ) : (
              <SvgLinearGradient id={navGradId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#FFFDF5" stopOpacity="0" />
                <Stop offset="24%" stopColor="#FEF9C3" stopOpacity="0.72" />
                <Stop offset="42%" stopColor="#FEF9C3" stopOpacity="0.98" />
                <Stop offset="55%" stopColor="#FEF3C7" stopOpacity="1" />
                <Stop offset="100%" stopColor="#FDE68A" stopOpacity="1" />
              </SvgLinearGradient>
            )}
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${navGradId})`} />
        </Svg>
      </View>
      <View style={[styles.container, { maxWidth: navMaxWidth }, isCompact && styles.containerCompact]} accessibilityRole="tablist">
        {navItems.map((item) => {
          const isActive =
            activeTab === item.id ||
            (item.id === 'games' && (activeTab === 'challenges' || activeTab === 'adventure')) ||
            (item.id === 'learn' && activeTab === 'classes') ||
            // Progress & rewards live under the child's Profile (reachable via "My Progress").
            (item.id === 'profile' && (activeTab === 'progress' || activeTab === 'rewards'));

          return (
            <TabButton
              key={item.id}
              label={item.label}
              active={isActive}
              compact={isCompact}
              renderIcon={item.icon}
              onPress={() => {
                audioService.stop();
                soundEffects.stopAnimalSound();
                soundEffects.stopBgm();
                soundEffects.playBubblePop();
                if (activeTab === item.id) return;
                router.replace(item.href);
              }}
            />
          );
        })}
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
    paddingHorizontal: 16,
  },
  container: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 6,
    borderRadius: 28,
    width: '100%',
    maxWidth: 560,
    height: kidSizes.tabBar,
    // Clay dock: thick lilac bottom lip + one soft shadow.
    borderBottomWidth: 5,
    borderBottomColor: '#DCCFEB',
    borderTopWidth: 1.5,
    borderTopColor: '#FFFFFF',
    shadowColor: '#32235A',
    shadowOffset: { width: 3, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 8,
  },
  containerCompact: {
    height: 64,
    paddingHorizontal: 4,
    borderRadius: 24,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
  },
  bubble: {
    position: 'absolute',
    top: 0,
    backgroundColor: clayTones.orange.c,
    borderTopWidth: 1.5,
    borderTopColor: clayTones.orange.hi,
    borderBottomWidth: 3,
    borderBottomColor: clayTones.orange.d,
  },
  tabLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    color: clayInk.muted,
    marginTop: 1,
  },
  tabLabelCompact: {
    fontSize: 12,
  },
  tabLabelActive: {
    color: clayInk.ink,
    fontWeight: '900',
  },
});
