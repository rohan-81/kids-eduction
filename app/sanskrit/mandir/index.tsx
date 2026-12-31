import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CloudEntrance, CloudIcon, CloudText, GlassCard, HighlightHeadline, IndigoBanner, StatPill } from '../../../src/components/cloud';
import { Pic } from '../../../src/components/mandir/kit';
import { useMandirProgress } from '../../../src/components/mandir/useMandirProgress';
import { SanskritScreen, useSanskritLang } from '../../../src/components/sanskrit/kit';
import { JYOTIRLINGAS, RUSHI_ART, TEMPLE_ART, templesIn, type TempleGroup, type TempleId, type Tri } from '../../../src/data/mandir';
import { cloudColors, cloudShadow, type CloudTint } from '../../../src/theme/cloudTheme';
import { countDone } from '../../../src/utils/mandirProgress';
import { useSafeRouter, type AppRoute } from '../../../src/utils/navigationHelper';

const CARDS: readonly { group: TempleGroup; art: TempleId; tint: CloudTint; route: AppRoute; title: Tri; note: Tri }[] = [
  {
    group: 'jyotirlinga', art: 'kashi', tint: 'sun', route: '/sanskrit/mandir/jyotirlinga',
    title: { gu: '12 જ્યોતિર્લિંગ', hi: '12 ज्योतिर्लिंग', en: '12 Jyotirlingas' },
    note: { gu: 'ભગવાન શિવનાં 12 ધામ', hi: 'भगवान शिव के 12 धाम', en: 'Holy homes of Shiva' },
  },
  {
    group: 'chardham', art: 'badri', tint: 'blue', route: '/sanskrit/mandir/temples?group=chardham',
    title: { gu: 'ચાર ધામ', hi: 'चार धाम', en: 'Char Dham' },
    note: { gu: 'ભારતની ચાર દિશામાં', hi: 'भारत की चार दिशाओं में', en: 'In four corners of India' },
  },
  {
    group: 'gujarat', art: 'dwarka', tint: 'peach', route: '/sanskrit/mandir/temples?group=gujarat',
    title: { gu: 'ગુજરાતનાં મંદિર', hi: 'गुजरात के मंदिर', en: 'Gujarat temples' },
    note: { gu: 'આપણા ઘરઆંગણે', hi: 'हमारे घर-आँगन में', en: 'Close to home' },
  },
  {
    group: 'famous', art: 'meenakshi', tint: 'rose', route: '/sanskrit/mandir/temples',
    title: { gu: 'પ્રખ્યાત મંદિર', hi: 'प्रसिद्ध मंदिर', en: 'Famous temples' },
    note: { gu: 'દેશભરનાં મંદિર', hi: 'देश भर के मंदिर', en: 'From all over India' },
  },
];

const FIT = { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.7 } as const;

export default function MandirHome() {
  const router = useSafeRouter();
  const { tr, n } = useSanskritLang();
  const { done, coins } = useMandirProgress();
  const seen = countDone(done, 'temple', JYOTIRLINGAS.map((t) => t.id));
  const total = JYOTIRLINGAS.length;
  const rushi = tr({ gu: 'ઋષિમુનિ', hi: 'ऋषि-मुनि', en: 'Sages' });
  const quiz = tr({ gu: 'ક્વિઝ', hi: 'क्विज़', en: 'Quiz' });
  return (
    <SanskritScreen
      title=""
      heading={
        <HighlightHeadline
          size="h2"
          highlight={tr({ gu: 'મંદિર', hi: 'मंदिर', en: 'Mandir' })}
          after={tr({ gu: ' દર્શન', hi: ' दर्शन', en: ' Darshan' })}
          style={styles.heading}
        />
      }
      right={<StatPill value={n(coins)} accessibilityLabel={`${n(coins)} ${tr({ gu: 'સિક્કા', hi: 'सिक्के', en: 'coins' })}`} />}
    >
      <IndigoBanner
        style={styles.banner}
        tag={tr({ gu: 'જ્યોતિર્લિંગ દર્શન', hi: 'ज्योतिर्लिंग दर्शन', en: 'Jyotirlingas seen' })}
        title={`${n(seen)}/${n(total)}`}
        progress={seen / total}
        art={<Pic source={TEMPLE_ART.somnath} size={150} style={styles.bannerArt} />}
        onPress={() => router.push('/sanskrit/mandir/jyotirlinga')}
        accessibilityLabel={tr({ gu: `${total} માંથી ${seen} જ્યોતિર્લિંગનાં દર્શન કર્યાં`, hi: `${total} में से ${seen} ज्योतिर्लिंग के दर्शन किए`, en: `${seen} of ${total} jyotirlingas seen` })}
      />
      <View style={styles.grid}>
        {CARDS.map((c, i) => (
          <CloudEntrance key={c.group} index={i} style={styles.cell}>
            <GlassCard tint={c.tint} padding={0} radius={30} onPress={() => router.push(c.route)} accessibilityLabel={`${tr(c.title)}. ${tr(c.note)}`} style={[styles.card, PAD.card]}>
              <Pic source={TEMPLE_ART[c.art]} size={122} style={styles.cardArt} />
              <View style={styles.count}>
                <CloudText variant="small" weight="bold" color={cloudColors.navy}>
                  {tr({ gu: `${templesIn(c.group).length} મંદિર`, hi: `${templesIn(c.group).length} मंदिर`, en: `${templesIn(c.group).length} temples` })}
                </CloudText>
              </View>
              <CloudText variant="title" align="center" {...FIT} style={styles.full}>
                {tr(c.title)}
              </CloudText>
              <CloudText variant="small" align="center" {...FIT} style={styles.full}>
                {tr(c.note)}
              </CloudText>
            </GlassCard>
          </CloudEntrance>
        ))}
      </View>
      <View style={styles.links}>
        <GlassCard padding={0} radius={24} containerStyle={styles.grow} onPress={() => router.push('/sanskrit/mandir/rushis')} accessibilityLabel={rushi} style={[styles.link, PAD.link]}>
          <Pic source={RUSHI_ART.vashishtha} size={56} style={styles.linkArt} />
          <CloudText variant="h3" {...FIT} style={styles.grow}>
            {rushi}
          </CloudText>
          <CloudIcon name="chevronRight" size={20} />
        </GlassCard>
        <GlassCard padding={0} radius={24} containerStyle={styles.grow} onPress={() => router.push('/sanskrit/mandir/quiz')} accessibilityLabel={quiz} style={[styles.link, PAD.link]}>
          <View style={styles.star}>
            <CloudIcon name="star" size={34} color={cloudColors.gold} />
          </View>
          <CloudText variant="h3" {...FIT} style={styles.grow}>
            {quiz}
          </CloudText>
          <CloudIcon name="chevronRight" size={20} />
        </GlassCard>
      </View>
    </SanskritScreen>
  );
}

/** Plain objects: on web a padding inside StyleSheet loses to GlassCard's own `padding`. */
const PAD = { card: { paddingBottom: 10, paddingHorizontal: 6 }, link: { paddingLeft: 8, paddingRight: 12 } };

const styles = StyleSheet.create({
  heading: { justifyContent: 'center', flexWrap: 'nowrap' },
  banner: { marginTop: 18 },
  bannerArt: { marginTop: -34 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14, marginTop: 4 },
  cell: { width: '48%' },
  card: { alignItems: 'center' },
  cardArt: { marginTop: 4 },
  count: { position: 'absolute', left: 10, top: 10, borderRadius: 13, paddingHorizontal: 9, paddingVertical: 3, backgroundColor: 'rgba(255,255,255,0.92)', ...cloudShadow.chip },
  full: { width: '100%' },
  links: { flexDirection: 'row', gap: 14 },
  grow: { flex: 1, minWidth: 0 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 62, overflow: 'hidden' },
  linkArt: { alignSelf: 'flex-end' },
  star: { width: 40, alignItems: 'center' },
});
