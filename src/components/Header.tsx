import { accessibilityText } from '../localization/accessibility';
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { Image } from 'expo-image';
import { spacing, radii } from '../theme/spacing';
import { useProgress, useSettings } from '../context/AppContext';
import { soundEffects } from '../services/soundEffects';
import { audioService } from '../services/audioService';
import { AppIcon } from './AppIcon';
import { formatNumberDigits } from '../utils/languageData';
import type { AppRoute } from '../utils/navigationHelper';
import { clayInk, clayTones } from '../theme/clayTheme';

/** One soft clay shadow (no elevation stacks). */
const clayShadow = {
  shadowColor: '#32235A',
  shadowOffset: { width: 2, height: 5 },
  shadowOpacity: 0.12,
  shadowRadius: 8,
  elevation: 3,
};

interface HeaderProps {
  title?: string;
  showBack?: boolean;
  showStars?: boolean;
  backHref?: AppRoute;
  onBack?: () => void;
}

const HeaderStarsBadge: React.FC<{ isNarrow: boolean; language: 'gu' | 'hi' | 'en' }> = React.memo(({ isNarrow, language }) => {
  const router = useRouter();
  const { progress } = useProgress();
  return (
    <TouchableOpacity
      onPress={() => {
        soundEffects.playBubblePop();
        router.push('/rewards');
      }}
      style={[styles.starBadge, isNarrow && styles.starBadgeNarrow]}
      activeOpacity={0.8}
    >
      <AppIcon name="star" size={isNarrow ? 15 : 18} />
      <Text style={[styles.starCount, isNarrow && styles.starCountNarrow]}>
        {formatNumberDigits(progress.stars || 0, language)}
      </Text>
    </TouchableOpacity>
  );
});

export const Header: React.FC<HeaderProps> = React.memo(({
  title,
  showBack = true,
  showStars = true,
  backHref,
  onBack,
}) => {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isNarrow = width < 360;
  // e.g. "Gujarati Consonants (Ka Kha Ga)" between the back button and the star/sound buttons
  const isLongTitle = width < 480 && (title?.length ?? 0) > 22;
  const { soundEnabled, toggleSound, language } = useSettings();

  const handleToggleSound = () => {
    toggleSound();
  };

  const handleBack = () => {
    // Immediately silence any speech or sound on back navigation
    audioService.stop();
    soundEffects.stopAnimalSound();
    soundEffects.stopBgm();

    if (soundEnabled) {
      soundEffects.playBubblePop();
    }
    if (onBack) {
      onBack();
      return;
    }
    if (Platform.OS === 'web') {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '';
      try {
        if (router.canGoBack()) {
          router.back();
          // Safety timeout: if URL did not change after back attempt, force navigate to backHref or /home
          setTimeout(() => {
            if (typeof window !== 'undefined') {
              const newPath = window.location.pathname + window.location.search;
              if (newPath === currentPath) {
                if (backHref) {
                  router.replace(backHref);
                } else {
                  router.replace('/home');
                }
              }
            }
          }, 150);
          return;
        }
      } catch {}
      if (backHref) {
        router.replace(backHref);
        return;
      }
      router.replace('/home');
      return;
    }

    try {
      if (router.canGoBack()) {
        router.back();
        return;
      }
    } catch {}
    if (backHref) {
      router.replace(backHref);
      return;
    }
    router.replace('/home');
  };

  return (
    <View style={[styles.header, isNarrow && styles.headerNarrow]}>
      <View style={[styles.left, isNarrow && styles.leftNarrow]}>
        {showBack ? (
          <TouchableOpacity
            onPress={handleBack}
            style={[styles.circleBtn, isNarrow && styles.circleBtnNarrow]}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel={accessibilityText(language, "Back")}
            accessibilityRole="button"
          >
            <View pointerEvents="none">
              <Svg width={isNarrow ? 18 : 22} height={isNarrow ? 18 : 22} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M15 4L7 12L15 20"
                  stroke={clayInk.ink}
                  strokeWidth={3.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </View>
          </TouchableOpacity>
        ) : (
          <View style={styles.brandContainer}>
            <Image
              source={require('../../assets/images/brand/clevo_wordmark.webp')}
              style={[styles.brandLogo, isNarrow && styles.brandLogoNarrow]}
              contentFit="contain"
              accessibilityLabel="Clevo Kids"
            />
          </View>
        )}
      </View>

      <View style={[styles.center, isNarrow && styles.centerNarrow]}>
        {title ? (
          <Text style={[styles.title, (isNarrow || isLongTitle) && styles.titleNarrow]} numberOfLines={3} ellipsizeMode="tail">
            {title}
          </Text>
        ) : null}
      </View>

      <View style={[styles.right, isNarrow && styles.rightNarrow]}>
        {showStars ? <HeaderStarsBadge isNarrow={isNarrow} language={language} /> : null}

        <TouchableOpacity hitSlop={{ top: 7, bottom: 7, left: 7, right: 7 }}
          onPress={handleToggleSound}
          style={[
            styles.circleBtn,
            isNarrow && styles.circleBtnNarrow,
            soundEnabled ? styles.soundBtnActive : styles.soundBtnMuted,
          ]}
          activeOpacity={0.7}
          accessibilityLabel={soundEnabled ? 'Mute sound' : 'Unmute sound'}
          accessibilityRole="button"
        >
          <AppIcon name={soundEnabled ? 'speaker' : 'speaker_muted'} size={isNarrow ? 18 : 22} />
        </TouchableOpacity>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: 'transparent',
    minHeight: 56,
  },
  headerNarrow: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    minHeight: 50,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 40,
    flexShrink: 0,
  },
  leftNarrow: {
    minWidth: 36,
  },
  center: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    justifyContent: 'center',
    marginHorizontal: 8,
  },
  centerNarrow: {
    marginHorizontal: 4,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    flexShrink: 0,
  },
  rightNarrow: {
    gap: 4,
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1E293B',
  },
  brandTitleNarrow: {
    fontSize: 17,
  },
  brandLogo: {
    height: 30,
    aspectRatio: 720 / 159,
  },
  brandLogoNarrow: {
    height: 24,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '900',
    color: clayInk.ink,
    letterSpacing: -0.2,
    textAlign: 'center',
    width: '100%',
    overflow: 'hidden',
  },
  titleNarrow: {
    fontSize: 16,
    lineHeight: 21,
  },
  // Chunky tactile circle (back / sound) with a 3D lip
  // White clay circle (back / sound): top-left rim light, thick lilac lip, one soft shadow
  circleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: clayTones.white.d,
    alignItems: 'center',
    justifyContent: 'center',
    ...clayShadow,
  },
  circleBtnNarrow: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  starBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: clayTones.button.c,
    paddingHorizontal: 12,
    minHeight: 40,
    borderRadius: 20,
    gap: 5,
    borderTopWidth: 1.5,
    borderTopColor: clayTones.button.hi,
    borderBottomWidth: 4,
    borderBottomColor: clayTones.button.d,
    ...clayShadow,
  },
  starBadgeNarrow: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    gap: 3,
  },
  starGlyph: {
    fontSize: 14,
    lineHeight: 18,
  },
  starCount: {
    fontSize: 16,
    fontWeight: '900',
    color: clayTones.button.ink,
  },
  starCountNarrow: {
    fontSize: 14,
  },
  soundBtnActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  soundBtnMuted: {
    backgroundColor: '#FFE4E1',
    borderColor: '#FFE4E1',
    borderBottomColor: '#F2B8B0',
  },
});
