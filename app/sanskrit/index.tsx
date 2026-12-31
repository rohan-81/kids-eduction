import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CloudEntrance, CloudText, GlassCard, IndigoBanner, RoundButton } from '../../src/components/cloud';
import { MandirEntryCard } from '../../src/components/mandir/kit';
import { Art, Deva, SanskritScreen, tintAt, useSanskritLang } from '../../src/components/sanskrit/kit';
import { GITA_LESSONS, gitaRef, subhashitaIndexForDay, type SanskritArtKey, type Tri } from '../../src/data/sanskrit';
import { cloudColors } from '../../src/theme/cloudTheme';
import { useSafeRouter, type AppRoute } from '../../src/utils/navigationHelper';

const TILES: readonly { label: Tri; art: SanskritArtKey; route: AppRoute }[] = [
  { label: { gu: 'ગીતા જ્ઞાન', hi: 'गीता ज्ञान', en: 'Gita' }, art: 'krishna', route: '/sanskrit/gita' },
  { label: { gu: 'સુભાષિત', hi: 'सुभाषित', en: 'Good thought' }, art: 'lion', route: '/sanskrit/subhashit' },
  { label: { gu: 'શ્લોક', hi: 'श्लोक', en: 'Shlok' }, art: 'diya', route: '/sanskrit/verses?kind=shlok' },
  { label: { gu: 'સ્તોત્ર', hi: 'स्तोत्र', en: 'Stotra' }, art: 'flute', route: '/sanskrit/verses?kind=stotra' },
  { label: { gu: 'શબ્દો', hi: 'शब्द', en: 'Words' }, art: 'elephant', route: '/sanskrit/words' },
  { label: { gu: 'વૈદિક ગણિત', hi: 'वैदिक गणित', en: 'Vedic maths' }, art: 'numbers', route: '/sanskrit/vedic' },
  { label: { gu: 'નામ કક્કો', hi: 'नाम वर्णमाला', en: 'Name letters' }, art: 'arjun', route: '/sanskrit/names' },
  { label: { gu: 'ઋષિમુનિ', hi: 'ऋषि-मुनि', en: 'Sages' }, art: 'vasishtha', route: '/sanskrit/mandir/rushis?from=sanskrit' },
  { label: { gu: 'આવૃત્તિ', hi: 'आवृत्ति', en: 'Recite' }, art: 'namaste', route: '/sanskrit/recite' },
];

export default function SanskritHome() {
  const router = useSafeRouter();
  const { tr, n } = useSanskritLang();
  const today = GITA_LESSONS[subhashitaIndexForDay() % GITA_LESSONS.length];
  const open = () => router.push(`/sanskrit/gita/${today.id}`);
  return (
    <SanskritScreen title={tr({ gu: 'સંસ્કૃત શીખીએ', hi: 'संस्कृत सीखें', en: 'Learn Sanskrit' })} backTo="/home">
      <IndigoBanner title={tr(today.tagline)} tag={`${tr({ gu: 'આજની ગીતા', hi: 'आज की गीता', en: 'Today’s Gita' })} · ${n(gitaRef(today))}`} onPress={open}>
        <View style={styles.banner}>
          <Deva size={18} color={cloudColors.white} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.grow}>
            {today.lines[0]}
          </Deva>
          <RoundButton tone="peach" icon="play" onPress={open} accessibilityLabel={tr({ gu: 'શીખીએ', hi: 'सीखें', en: 'Learn' })} />
        </View>
      </IndigoBanner>
      <MandirEntryCard />
      <View style={styles.grid}>
        {TILES.map((t, i) => (
          <CloudEntrance key={t.route} index={i} style={styles.cell}>
            <GlassCard tint={tintAt(i)} padding={0} radius={24} onPress={() => router.push(t.route)} accessibilityLabel={tr(t.label)} style={styles.tile}>
              <View style={styles.art}>
                <Art art={t.art} size={80} />
              </View>
              <View style={styles.label}>
                <CloudText variant="bodyStrong" weight="bold" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {tr(t.label)}
                </CloudText>
              </View>
            </GlassCard>
          </CloudEntrance>
        ))}
      </View>
    </SanskritScreen>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  grow: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  cell: { width: '31.6%' },
  tile: { minHeight: 134, justifyContent: 'space-between' },
  art: { alignItems: 'center', paddingTop: 8 },
  label: { backgroundColor: 'rgba(255,255,255,0.85)', borderBottomLeftRadius: 24, borderBottomRightRadius: 24, paddingHorizontal: 6, paddingVertical: 8 },
});
