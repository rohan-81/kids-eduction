import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { cloudColors, cloudFont, cloudShadow } from '../theme/cloudTheme';
import Svg, { Path, Circle, Rect, Defs, LinearGradient, Stop } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
}

export const AuthUserIcon: React.FC<IconProps> = ({ size = 20, color = '#9A9CB8' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle
      cx="12"
      cy="7"
      r="4"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const AuthMailIcon: React.FC<IconProps> = ({ size = 20, color = '#9A9CB8' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x="3"
      y="4"
      width="18"
      height="16"
      rx="3"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="m3 7 9 6 9-6"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const AuthLockIcon: React.FC<IconProps> = ({ size = 20, color = '#9A9CB8' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x="4"
      y="11"
      width="16"
      height="11"
      rx="3"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M7 11V7a5 5 0 0 1 10 0v4"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx="12" cy="16.5" r="1.5" fill={color} />
  </Svg>
);

export const AuthEyeOpenIcon: React.FC<IconProps> = ({ size = 20, color = '#6E6AE0' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle
      cx="12"
      cy="12"
      r="3"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const AuthEyeClosedIcon: React.FC<IconProps> = ({ size = 20, color = '#9A9CB8' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="m1 1 22 22"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const AuthStarIcon: React.FC<IconProps> = ({ size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
      stroke="#D97706"
      strokeWidth={1.8}
      fill="#FCD34D"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const AuthBadgeLockIcon: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
    <Defs>
      <LinearGradient id="badgeLockGrad" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0%" stopColor="#8F8CF2" />
        <Stop offset="100%" stopColor="#6E6AE0" />
      </LinearGradient>
    </Defs>
    <Rect x="8" y="14" width="20" height="15" rx="4" fill="url(#badgeLockGrad)" />
    <Path
      d="M12 14v-4a6 6 0 1 1 12 0v4"
      stroke="#6E6AE0"
      strokeWidth={3}
      strokeLinecap="round"
    />
    <Circle cx="18" cy="20.5" r="2" fill="#FFFFFF" />
    <Rect x="17.2" y="21" width="1.6" height="3" rx="0.8" fill="#FFFFFF" />
  </Svg>
);

export const AuthBadgeSparkleIcon: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
    <Defs>
      <LinearGradient id="sparkleGrad" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0%" stopColor="#F59E0B" />
        <Stop offset="100%" stopColor="#D97706" />
      </LinearGradient>
    </Defs>
    <Path
      d="M18 4l3.2 8.4L30 15.6l-8.8 3.2L18 28l-3.2-9.2L6 15.6l8.8-3.2L18 4z"
      fill="url(#sparkleGrad)"
    />
    <Circle cx="28" cy="8" r="2.5" fill="#FBBF24" />
    <Circle cx="9" cy="25" r="1.8" fill="#FBBF24" />
  </Svg>
);


/**
 * Cloud Glass auth hero (13_login / 44_register): a white-ringed sky circle with two 3D kids,
 * kakko blocks bottom-left and a 3D star top-right. Purely decorative.
 */
export const AuthHero: React.FC<{ size?: number }> = ({ size = 150 }) => (
  <View style={[heroStyles.wrap, { width: size + 90, height: size + 20 }]} pointerEvents="none">
    <View style={[heroStyles.ring, { width: size, height: size, borderRadius: size / 2 }]}>
      <View style={[heroStyles.inner, { borderRadius: size / 2 }]}>
        <Image
          source={require('../../assets/images/3d_style/avatar_3d_boy.webp')}
          style={{ width: size * 0.44, height: size * 0.44, borderRadius: size * 0.22 }}
          contentFit="cover"
        />
        <Image
          source={require('../../assets/images/3d_style/avatar_3d_girl.webp')}
          style={{ width: size * 0.44, height: size * 0.44, borderRadius: size * 0.22 }}
          contentFit="cover"
        />
      </View>
    </View>
    <Image
      source={require('../../assets/images/home/abc_gu.webp')}
      style={[heroStyles.blocks, { width: size * 0.48, height: size * 0.48 }]}
      contentFit="contain"
    />
    <Image
      source={require('../../assets/images/subjects/star.webp')}
      style={[heroStyles.star, { width: size * 0.36, height: size * 0.36 }]}
      contentFit="contain"
    />
  </View>
);

const heroStyles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  ring: {
    backgroundColor: '#5DB8F2',
    padding: 7,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    ...cloudShadow.card,
  },
  inner: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: cloudColors.sun,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  blocks: { position: 'absolute', left: 0, bottom: 0 },
  star: { position: 'absolute', right: 4, top: 4 },
});

/** Shared Cloud Glass styles for the login / register screens (same keys in both). */
export const authCloudStyles = StyleSheet.create({
  safeContainer: { flex: 1, backgroundColor: 'transparent' },
  keyboardView: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 36,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 6,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: cloudColors.glassStrong,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.small,
  },
  langPill: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: 24,
    backgroundColor: cloudColors.glassStrong,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  langPillText: { ...cloudFont('bold'), fontSize: 15, color: cloudColors.navy },
  headerSection: { alignItems: 'center', marginBottom: 18 },
  badgeWrap: { marginBottom: 6 },
  badgeInner: { alignItems: 'center', justifyContent: 'center' },
  title: { ...cloudFont('extrabold'), fontSize: 28, lineHeight: 35, color: cloudColors.navy, textAlign: 'center', letterSpacing: -0.4 },
  subtitle: { ...cloudFont('medium'), fontSize: 15, lineHeight: 22, color: cloudColors.grey, textAlign: 'center', marginTop: 6, paddingHorizontal: 8 },
  formCard: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderRadius: 32,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    padding: 18,
    ...cloudShadow.card,
  },
  inputGroup: { marginBottom: 14 },
  inputLabel: { ...cloudFont('bold'), fontSize: 14, color: cloudColors.navy, marginBottom: 8, marginLeft: 4 },
  requiredAsterisk: { color: cloudColors.heart },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 58,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#ECE9FB',
    paddingHorizontal: 14,
  },
  inputContainerError: { borderColor: cloudColors.heart, backgroundColor: '#FFF7F9' },
  fieldIconWrap: { width: 26, alignItems: 'center', marginRight: 8 },
  textInput: { ...cloudFont('semibold'), flex: 1, fontSize: 16, color: cloudColors.navy, paddingVertical: 12 },
  eyeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  fieldErrorText: { ...cloudFont('semibold'), fontSize: 13, color: cloudColors.heart, marginTop: 6, marginLeft: 6 },
  forgotLinkBtn: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  forgotLinkText: { ...cloudFont('bold'), fontSize: 14, color: cloudColors.indigoBottom },
  btnWrapper: { marginTop: 6, marginBottom: 6 },
  loadingContainer: {
    minHeight: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: { ...cloudFont('bold'), fontSize: 15, color: cloudColors.navy },
  googleButton: {
    marginTop: 12,
    minHeight: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  googleBadge: { ...cloudFont('extrabold'), fontSize: 18, color: '#4285F4' },
  googleButtonText: { ...cloudFont('bold'), fontSize: 15, color: cloudColors.navy },
  switchAuthRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', marginTop: 14, gap: 6 },
  switchAuthPrompt: { ...cloudFont('medium'), fontSize: 15, color: cloudColors.grey },
  switchAuthLink: { ...cloudFont('extrabold'), fontSize: 15, color: cloudColors.indigoBottom, paddingVertical: 12 },
  guestButton: { marginTop: 16 },
  guestButtonText: { ...cloudFont('bold'), fontSize: 15, color: cloudColors.navy },
  privacyFooterBtn: { alignSelf: 'center', minHeight: 48, justifyContent: 'center', paddingHorizontal: 12, marginTop: 8 },
  privacyFooterText: { ...cloudFont('semibold'), fontSize: 14, color: cloudColors.grey, textDecorationLine: 'underline' },
});
