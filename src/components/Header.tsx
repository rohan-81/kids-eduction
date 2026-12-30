import { accessibilityText } from '../localization/accessibility';
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { spacing, radii } from '../theme/spacing';
import { useProgress, useSettings } from '../context/AppContext';
import { soundEffects } from '../services/soundEffects';
import { audioService } from '../services/audioService';
import { AppIcon } from './AppIcon';
import { formatNumberDigits } from '../utils/languageData';
import type { AppRoute } from '../utils/navigationHelper';
import { cloudColors, cloudFont, cloudFontFor, cloudShadow } from '../theme/cloudTheme';
import { CloudIcon } from './cloud/CloudIcon';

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
      <View style={[styles.starDot, isNarrow && styles.starDotNarrow]}>
        <AppIcon name="star" size={isNarrow ? 15 : 18} />
      </View>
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
              <CloudIcon name="arrowLeft" size={isNarrow ? 20 : 22} color={cloudColors.navy} strokeWidth={2.4} />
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
          <Text
            style={[styles.title, cloudFontFor(title, 'bold'), (isNarrow || isLongTitle) && styles.titleNarrow]}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            ellipsizeMode="tail"
            accessibilityRole="header"
          >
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
          <CloudIcon
            name={soundEnabled ? 'volume' : 'volumeOff'}
            size={isNarrow ? 19 : 21}
            color={soundEnabled ? cloudColors.navy : cloudColors.heart}
          />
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
    paddingVertical: 8,
    backgroundColor: 'transparent',
    minHeight: 64,
  },
  headerNarrow: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    minHeight: 56,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 48,
    flexShrink: 0,
  },
  leftNarrow: {
    minWidth: 42,
  },
  center: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    justifyContent: 'center',
    marginHorizontal: 10,
  },
  centerNarrow: {
    marginHorizontal: 6,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    flexShrink: 0,
  },
  rightNarrow: {
    gap: 6,
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandLogo: {
    height: 30,
    aspectRatio: 720 / 159,
  },
  brandLogoNarrow: {
    height: 24,
  },
  // Centered 18px bold title (Montserrat / Anek Gujarati picked from the text).
  title: {
    fontSize: 18,
    lineHeight: 24,
    color: cloudColors.navy,
    textAlign: 'center',
    width: '100%',
    overflow: 'hidden',
  },
  titleNarrow: {
    fontSize: 16,
    lineHeight: 21,
  },
  // Round white glass button (back / sound)
  circleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.small,
  },
  circleBtnNarrow: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  // White glass stat pill with a star
  starBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    paddingLeft: 5,
    paddingRight: 13,
    height: 44,
    borderRadius: 22,
    gap: 6,
    ...cloudShadow.small,
  },
  starBadgeNarrow: {
    height: 40,
    paddingRight: 9,
    gap: 4,
  },
  starDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFF3CC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  starDotNarrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  starCount: {
    ...cloudFont('extrabold'),
    fontSize: 16,
    color: cloudColors.navy,
  },
  starCountNarrow: {
    fontSize: 14,
  },
  soundBtnActive: {
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  soundBtnMuted: {
    backgroundColor: '#FFE1E7',
  },
});
