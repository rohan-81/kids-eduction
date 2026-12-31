import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSettings } from '../../context/AppContext';
import { SANSKRIT_ART, type SanskritArtKey } from '../../data/sanskrit/art';
import type { Tri } from '../../data/sanskrit/types';
import { cloudColors, cloudShadow, cloudTints, type CloudTint } from '../../theme/cloudTheme';
import { formatNumberDigits } from '../../utils/languageData';
import type { AppRoute } from '../../utils/navigationHelper';
import { SANSKRIT_COINS } from '../../utils/sanskritProgress';
import { AppGlobalBackground } from '../common/AppGlobalBackground';
import { BottomNav } from '../BottomNav';
import {
  CloudIcon,
  CloudText,
  CoinIcon,
  GlassCard,
  GradientFill,
  RewardPopup,
  RoundButton,
  type CloudIconName,
  type CloudTextProps,
} from '../cloud';

export const TILE_TINTS = ['peach', 'sun', 'blue', 'mint', 'rose', 'lav'] as const satisfies readonly CloudTint[];
export const tintAt = (i: number) => TILE_TINTS[i % TILE_TINTS.length];

/** Current language plus helpers: pick a translation and write its digits the way the app does. */
export function useSanskritLang() {
  const { language } = useSettings();
  const n = useCallback(
    (v: string | number) => String(v).replace(/\d+/g, (d) => formatNumberDigits(d, language)),
    [language],
  );
  const tr = useCallback((s: Tri) => n(s[language] ?? s.en), [language, n]);
  return { language, tr, n };
}

/** Android's bold Devanagari draws this conjunct thin; a lighter weight keeps the whole line even. */
const THIN_IN_BOLD = /द्भ/;

/** Devanagari text: system font with room for matras above and below the line. */
export const Deva: React.FC<CloudTextProps & { size: number }> = ({ size, style, weight, color = cloudColors.navy, ...rest }) => (
  <CloudText {...rest} lang="hi" weight={weight ?? (THIN_IN_BOLD.test(String(rest.children)) ? 'medium' : 'bold')} color={color} style={[{ fontSize: size, lineHeight: Math.round(size * 1.55) }, style]} />
);

export const Art: React.FC<{ art: SanskritArtKey; size: number; style?: React.ComponentProps<typeof Image>['style'] }> = ({ art, size, style }) => (
  <Image source={SANSKRIT_ART[art]} contentFit="contain" style={[{ width: size, height: size }, style]} accessible={false} />
);

interface ScreenProps {
  title: string;
  /** Title is a Sanskrit name (Devanagari in every language). */
  deva?: boolean;
  sub?: string;
  close?: boolean;
  backTo?: AppRoute;
  /** Pinned action area; without it the bottom navigation is shown. */
  footer?: React.ReactNode;
  scrollKey?: string | number;
  /** Replaces the title text in the header. */
  heading?: React.ReactNode;
  /** Replaces the sound button. */
  right?: React.ReactNode;
  /** Children bring their own (virtualized) list, so no ScrollView is added. */
  list?: boolean;
  children: React.ReactNode;
}

/** Player button sizes: smaller on short phones so the verse keeps most of the screen. */
export function usePlayerSizes(): { main: 'lg' | 'play'; side: 'md' | 'lg' } {
  return useWindowDimensions().height < 700 ? { main: 'lg', side: 'md' } : { main: 'play', side: 'lg' };
}

/** Remounts a screen when its route parameter changes, so answers and playback never carry over. */
export function keyedBy(param: string, Screen: React.ComponentType): React.FC {
  return function KeyedScreen() {
    const params = useLocalSearchParams();
    return <Screen key={String(params[param] ?? '')} />;
  };
}

/** Shared frame: cloud sky, back + title + sound, scrolling content and a pinned footer or the nav bar. */
export const SanskritScreen: React.FC<ScreenProps> = ({ title, deva, sub, close, backTo = '/sanskrit', footer, scrollKey, heading, right, list, children }) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { soundEnabled, toggleSound } = useSettings();
  const { tr } = useSanskritLang();
  const back = () => (router.canGoBack() ? router.back() : router.replace(backTo));
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <AppGlobalBackground />
      <View style={styles.header}>
        <RoundButton
          tone="white"
          icon={close ? 'close' : 'arrowLeft'}
          onPress={back}
          accessibilityLabel={tr({ gu: 'પાછા', hi: 'वापस', en: 'Back' })}
        />
        <View style={styles.headerMid}>
          {heading ?? (deva ? (
            <Deva size={19} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityRole="header">
              {title}
            </Deva>
          ) : (
            <CloudText variant="title" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} accessibilityRole="header">
              {title}
            </CloudText>
          ))}
          {sub ? (
            <CloudText variant="small" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {sub}
            </CloudText>
          ) : null}
        </View>
        {right ?? <RoundButton
          tone="white"
          onPress={toggleSound}
          accessibilityLabel={soundEnabled ? tr({ gu: 'અવાજ બંધ કરો', hi: 'आवाज़ बंद करें', en: 'Mute sound' }) : tr({ gu: 'અવાજ ચાલુ કરો', hi: 'आवाज़ चालू करें', en: 'Turn sound on' })}
        >
          <CloudIcon name={soundEnabled ? 'volume' : 'volumeOff'} size={22} color={soundEnabled ? cloudColors.navy : cloudColors.heart} />
        </RoundButton>}
      </View>
      {list ? children : <ScrollView
        key={scrollKey}
        style={styles.flex}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: footer ? 18 : 124 + insets.bottom }]}
      >
        {children}
      </ScrollView>}
      {footer ? <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 8) + 10 }]}>{footer}</View> : <BottomNav activeTab="learn" />}
    </SafeAreaView>
  );
};

/** Shown under a listen button when nothing can be heard. */
export const VoiceNote: React.FC<{ muted: boolean; failed: boolean }> = ({ muted, failed }) => {
  const { tr } = useSanskritLang();
  if (!muted && !failed) return null;
  return (
    <CloudText variant="small" align="center" color={cloudColors.goldInk} accessibilityLiveRegion="polite">
      {muted
        ? tr({ gu: 'સાંભળવા માટે ઉપરથી અવાજ ચાલુ કરો.', hi: 'सुनने के लिए ऊपर से आवाज़ चालू करें।', en: 'Turn the sound on at the top to listen.' })
        : tr({ gu: 'અવાજ વાગી શક્યો નહીં. ફરી પ્રયત્ન કરો.', hi: 'आवाज़ नहीं चल सकी। फिर कोशिश करें।', en: 'The voice could not play. Please try again.' })}
    </CloudText>
  );
};

/** Round state mark at the end of a row: done or play. */
export const StateDot: React.FC<{ done?: boolean; icon?: CloudIconName }> = ({ done, icon = 'play' }) => (
  <View style={[styles.dot, done ? { backgroundColor: cloudColors.success } : cloudShadow.small]}>
    <CloudIcon name={done ? 'check' : icon} size={20} color={done ? cloudColors.white : cloudColors.navy} />
  </View>
);

interface RowProps {
  art?: SanskritArtKey;
  badge?: string;
  tint: CloudTint;
  sa: string;
  title: string;
  note?: string;
  done?: boolean;
  onPress: () => void;
}

/** List row: picture or sum, Sanskrit name, title in the app language, state mark. */
export const VerseRow: React.FC<RowProps> = ({ art, badge, tint, sa, title, note, done, onPress }) => (
  <GlassCard padding={10} radius={24} onPress={onPress} accessibilityLabel={`${title}. ${sa}`} style={styles.row}>
    <View style={styles.thumb}>
      <GradientFill colors={cloudTints[tint]} angle={160} radius={18} />
      {art ? <Art art={art} size={48} /> : null}
      {badge ? (
        <CloudText variant="number" size={13} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.badge}>
          {badge}
        </CloudText>
      ) : null}
    </View>
    <View style={styles.rowText}>
      <Deva size={17} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {sa}
      </Deva>
      <CloudText variant="small" numberOfLines={2}>
        {note ? `${title} · ${note}` : title}
      </CloudText>
    </View>
    <StateDot done={done} />
  </GlassCard>
);

export const SectionTitle: React.FC<{ children: string; style?: StyleProp<ViewStyle> }> = ({ children, style }) => (
  <View style={[styles.section, style]}>
    <CloudText variant="title" accessibilityRole="header">
      {children}
    </CloudText>
  </View>
);

/** Small coloured heading plus text inside a card. */
export const Labelled: React.FC<{ label: string; children: string; color?: string }> = ({ label, children, color = cloudColors.indigoBottom }) => (
  <View style={styles.labelled}>
    <CloudText variant="small" weight="bold" color={color}>
      {label}
    </CloudText>
    <CloudText variant="bodyStrong" weight="medium">
      {children}
    </CloudText>
  </View>
);

/** Step bar: green = done, navy = now, white = to do. */
export const Steps: React.FC<{ states: readonly ('done' | 'now' | 'todo')[]; label?: string }> = ({ states, label }) => (
  <View style={styles.steps}>
    {states.map((s, i) => (
      <View key={i} style={[styles.step, { backgroundColor: s === 'done' ? cloudColors.success : s === 'now' ? cloudColors.navy : cloudColors.white }]} />
    ))}
    {label ? (
      <CloudText variant="small" weight="bold" color={cloudColors.navy} style={styles.stepLabel}>
        {label}
      </CloudText>
    ) : null}
  </View>
);

export interface Celebration {
  title?: string;
  subtitle: string;
  art: SanskritArtKey;
  /** Star and coins were paid this time. */
  paid: boolean;
  primary?: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
}

/** Reward popup with the app's star and coin tiles (shown only when they were really paid). */
export function useCelebration() {
  const [shown, setShown] = useState<Celebration | null>(null);
  const { tr, n } = useSanskritLang();
  const close = () => setShown(null);
  const wrap = (a?: { label: string; onPress: () => void }) =>
    a && {
      label: a.label,
      onPress: () => {
        close();
        a.onPress();
      },
    };
  const popup = (
    <RewardPopup
      visible={!!shown}
      title={shown?.title ?? tr({ gu: 'શાબાશ!', hi: 'शाबाश!', en: 'Well done!' })}
      subtitle={shown?.subtitle}
      art={shown ? <Art art={shown.art} size={112} /> : undefined}
      tiles={
        shown?.paid
          ? [
              { label: tr({ gu: 'સિક્કા', hi: 'सिक्के', en: 'Coins' }), value: `+${n(SANSKRIT_COINS)}`, art: <CoinIcon /> },
              { label: tr({ gu: 'તારો', hi: 'सितारा', en: 'Star' }), value: `+${n(1)}`, art: <CloudIcon name="star" size={34} color={cloudColors.gold} /> },
            ]
          : []
      }
      primary={wrap(shown?.primary) ?? { label: tr({ gu: 'બરાબર', hi: 'ठीक है', en: 'OK' }), onPress: close }}
      secondary={wrap(shown?.secondary)}
      onClose={close}
    />
  );
  return { popup, celebrate: setShown };
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: cloudColors.bgMid },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  headerMid: { flex: 1, minWidth: 0 },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 6, gap: 12 },
  footer: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8, gap: 8 },
  dot: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: cloudColors.white },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 78 },
  thumb: { width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 54 },
  rowText: { flex: 1, minWidth: 0 },
  section: { paddingHorizontal: 4, marginTop: 4 },
  labelled: { gap: 2 },
  steps: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  step: { flex: 1, height: 7, borderRadius: 4 },
  stepLabel: { marginLeft: 6 },
});
