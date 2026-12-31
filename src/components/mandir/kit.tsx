import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useSettings } from '../../context/AppContext';
import { FAMOUS_TEMPLES, JYOTIRLINGAS, RUSHIS, RUSHI_ART, STORY_ART, TEMPLE_ART, type StoryArtKey, type Temple } from '../../data/mandir';
import { cloudColors, cloudShadow, cloudTints, type CloudTint } from '../../theme/cloudTheme';
import { useSafeRouter } from '../../utils/navigationHelper';
import type { ImageAsset } from '../../utils/remoteAssets';
import { CloudIcon, CloudText, GlassCard, GradientFill, PeachButton, RoundButton, type CloudIconName } from '../cloud';
import { tintAt, useSanskritLang } from '../sanskrit/kit';
import type { useSanskritVoice } from '../sanskrit/useSanskritVoice';

export const LINK = '#5B57CC';
const FIT = { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.7 } as const;

export const Pic: React.FC<{ source: ImageAsset; size: number; style?: React.ComponentProps<typeof Image>['style'] }> = ({ source, size, style }) => (
  <Image source={source} contentFit="contain" style={[{ width: size, height: size }, style]} accessible={false} />
);

/** Way in from the Sanskrit home. */
export const MandirEntryCard: React.FC = () => {
  const router = useSafeRouter();
  const { tr, n } = useSanskritLang();
  const title = tr({ gu: 'મંદિર દર્શન', hi: 'मंदिर दर्शन', en: 'Mandir Darshan' });
  return (
    <GlassCard tint="sun" padding={0} radius={26} onPress={() => router.push('/sanskrit/mandir')} accessibilityLabel={title} style={[styles.entry, PAD.entry]}>
      <Pic source={TEMPLE_ART.somnath} size={96} />
      <View style={styles.grow}>
        <CloudText variant="title" {...FIT}>
          {title}
        </CloudText>
        <CloudText variant="small" numberOfLines={2}>
          {tr({
            gu: `${n(JYOTIRLINGAS.length + FAMOUS_TEMPLES.length)} મંદિર અને ${n(RUSHIS.length)} ઋષિમુનિ`,
            hi: `${n(JYOTIRLINGAS.length + FAMOUS_TEMPLES.length)} मंदिर और ${n(RUSHIS.length)} ऋषि-मुनि`,
            en: `${JYOTIRLINGAS.length + FAMOUS_TEMPLES.length} temples and ${RUSHIS.length} sages`,
          })}
        </CloudText>
      </View>
      <Pic source={RUSHI_ART.valmiki} size={68} style={styles.entryRushi} />
      <CloudIcon name="chevronRight" size={20} />
    </GlassCard>
  );
};

export const DoneBadge: React.FC<{ size?: number }> = ({ size = 26 }) => (
  <View style={[styles.done, { width: size, height: size, borderRadius: size / 2 }]}>
    <CloudIcon name="check" size={size * 0.54} color={cloudColors.white} strokeWidth={3.4} />
  </View>
);

export const HeaderPill: React.FC<{ children: string }> = ({ children }) => (
  <View style={styles.pill}>
    <CloudText variant="bodyStrong" weight="bold" align="center" accessibilityRole="header" {...FIT}>
      {children}
    </CloudText>
  </View>
);

/** Heart in the header: favourite or not. */
export const HeartButton: React.FC<{ on: boolean; onPress: () => void }> = ({ on, onPress }) => {
  const { tr } = useSanskritLang();
  return (
    <RoundButton
      tone="white"
      onPress={onPress}
      accessibilityLabel={on ? tr({ gu: 'મનપસંદમાંથી કાઢો', hi: 'पसंदीदा से हटाओ', en: 'Remove from favourites' }) : tr({ gu: 'મનપસંદમાં ઉમેરો', hi: 'पसंदीदा में जोड़ो', en: 'Add to favourites' })}
    >
      <CloudIcon name="heart" size={22} color={on ? cloudColors.heart : cloudColors.navy} filled={on} />
    </RoundButton>
  );
};

export const EmptyNote: React.FC<{ children: string }> = ({ children }) => (
  <GlassCard padding={20} radius={24}>
    <CloudText variant="bodyStrong" align="center">
      {children}
    </CloudText>
  </GlassCard>
);

/** Row for the temple lists: picture, name, place, whose, one line. */
export const TempleRow: React.FC<{ temple: Temple; index: number; seen: boolean; onPress: () => void }> = ({ temple, index, seen, onPress }) => {
  const { tr } = useSanskritLang();
  return (
    <GlassCard padding={7} radius={26} onPress={onPress} accessibilityLabel={`${tr(temple.name)}. ${tr(temple.place)}`} style={[styles.row, PAD.row]}>
      <View style={styles.thumb}>
        <GradientFill colors={cloudTints[tintAt(index)]} angle={160} radius={21} />
        <Pic source={TEMPLE_ART[temple.id]} size={96} style={styles.thumbArt} />
        {seen ? <DoneBadge size={24} /> : null}
      </View>
      <View style={styles.grow}>
        <CloudText variant="title" {...FIT}>
          {tr(temple.name)}
        </CloudText>
        <View style={styles.place}>
          <CloudIcon name="pin" size={14} color={cloudColors.grey} />
          <CloudText variant="small" {...FIT} style={styles.grow}>
            {tr(temple.place)}
          </CloudText>
        </View>
        <CloudText variant="small" weight="bold" color={LINK} {...FIT}>
          {tr(temple.whose)}
        </CloudText>
        <CloudText variant="small" color="#4F5674" {...FIT}>
          {tr(temple.line)}
        </CloudText>
      </View>
      <CloudIcon name="chevronRight" size={20} color={cloudColors.hint} />
    </GlassCard>
  );
};

/** Icon, coloured label and text; used for where, whose and why. */
export const InfoRow: React.FC<{ icon: CloudIconName; bg: string; fg: string; label: string; children: string; last?: boolean }> = ({ icon, bg, fg, label, children, last }) => (
  <View style={[styles.info, !last && styles.divider]}>
    <View style={[styles.infoIcon, { backgroundColor: bg }]}>
      <CloudIcon name={icon} size={22} color={fg} />
    </View>
    <View style={styles.grow}>
      <CloudText variant="small" weight="bold" color={fg}>
        {label}
      </CloudText>
      <CloudText variant="bodyStrong" weight="bold">
        {children}
      </CloudText>
    </View>
  </View>
);

export const StoryCard: React.FC<{ art: StoryArtKey; title: string; children: string }> = ({ art, title, children }) => (
  <GlassCard tint="sun" padding={14} radius={26} style={styles.story}>
    <Pic source={STORY_ART[art]} size={64} />
    <View style={styles.grow}>
      <CloudText variant="h3">{title}</CloudText>
      <CloudText variant="body" color="#4F5674">
        {children}
      </CloudText>
    </View>
  </GlassCard>
);

/** Big picture card at the top of a detail page. */
export const HeroCard: React.FC<{ tint: CloudTint; clouds?: boolean; children: React.ReactNode }> = ({ tint, clouds, children }) => (
  <GlassCard tint={tint} padding={0} radius={34} style={styles.hero}>
    <View style={styles.glow} />
    {clouds ? (
      <>
        <View style={[styles.cloud, { left: 20, top: 78 }]}>
          <View style={styles.puff} />
        </View>
        <View style={[styles.cloud, { right: 18, top: 122 }]}>
          <View style={styles.puff} />
        </View>
      </>
    ) : null}
    {children}
  </GlassCard>
);

type Voice = ReturnType<typeof useSanskritVoice>;

/** Peach speaker. While the app is muted it turns the sound on instead. */
export const ListenButton: React.FC<{ voice: Voice; lines: readonly string[]; label: string }> = ({ voice, lines, label }) => {
  const { toggleSound } = useSettings();
  const { language, tr } = useSanskritLang();
  return (
    <RoundButton
      tone="peach"
      icon={voice.muted ? 'volumeOff' : 'volume'}
      onPress={() => (voice.muted ? toggleSound() : voice.say(lines, { lang: language }))}
      accessibilityLabel={voice.muted ? tr({ gu: 'અવાજ ચાલુ કરો', hi: 'आवाज़ चालू करें', en: 'Turn sound on' }) : label}
    />
  );
};

/** Pinned bar of a detail page: listen to the story, then go to the next one. */
export const StoryFooter: React.FC<{ voice: Voice; text: string; label: string; nextLabel: string; onNext: () => void }> = ({ voice, text, label, nextLabel, onNext }) => {
  const { toggleSound } = useSettings();
  const { language, tr } = useSanskritLang();
  const press = () => {
    if (voice.muted) toggleSound();
    else if (voice.playing) voice.stop();
    else voice.say([text], { lang: language });
  };
  return (
    <>
      {voice.failed && !voice.muted ? (
        <CloudText variant="small" align="center" color={cloudColors.goldInk} accessibilityLiveRegion="polite">
          {tr({ gu: 'અવાજ વાગી શક્યો નહીં. ફરી પ્રયત્ન કરો.', hi: 'आवाज़ नहीं चल सकी। फिर कोशिश करें।', en: 'The voice could not play. Please try again.' })}
        </CloudText>
      ) : null}
      <View style={styles.footer}>
        <View style={styles.grow}>
          <PeachButton
            fullWidth
            icon={voice.muted ? 'volumeOff' : voice.playing ? 'pause' : 'volume'}
            label={voice.muted ? tr({ gu: 'અવાજ ચાલુ કરો', hi: 'आवाज़ चालू करें', en: 'Turn sound on' }) : voice.playing ? tr({ gu: 'થોભો', hi: 'रुको', en: 'Stop' }) : label}
            onPress={press}
          />
        </View>
        <RoundButton icon="arrowRight" onPress={onNext} accessibilityLabel={nextLabel} />
      </View>
    </>
  );
};

/** Case-insensitive search over a name in all three languages. */
export const matches = (query: string, ...texts: readonly { gu: string; hi: string; en: string }[]): boolean => {
  const q = query.normalize('NFC').trim().toLowerCase();
  return !q || texts.some((t) => [t.gu, t.hi, t.en].some((s) => s.normalize('NFC').toLowerCase().includes(q)));
};

/** Plain objects: on web a padding inside StyleSheet loses to GlassCard's own `padding`. */
const PAD = { entry: { paddingLeft: 6, paddingRight: 14 }, row: { paddingRight: 12 } };

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 96, overflow: 'hidden' },
  entryRushi: { alignSelf: 'flex-end' },
  done: { position: 'absolute', right: 7, top: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: cloudColors.success, borderWidth: 2.5, borderColor: cloudColors.white },
  pill: { alignSelf: 'center', maxWidth: '100%', minHeight: 36, borderRadius: 18, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: cloudColors.glassStrong, ...cloudShadow.small },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 100, height: 92, borderRadius: 21, alignItems: 'center', justifyContent: 'flex-end' },
  thumbArt: { marginBottom: 0 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  divider: { borderBottomWidth: 1.5, borderBottomColor: 'rgba(31,35,64,0.07)' },
  infoIcon: { width: 42, height: 42, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  story: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hero: { height: 244, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  glow: { position: 'absolute', alignSelf: 'center', top: 6, width: 232, height: 232, borderRadius: 116, backgroundColor: 'rgba(255,255,255,0.5)' },
  cloud: { position: 'absolute', width: 62, height: 20, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.95)' },
  puff: { position: 'absolute', left: 16, top: -13, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.95)' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
