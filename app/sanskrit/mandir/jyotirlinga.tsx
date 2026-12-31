import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CloudEntrance, CloudIcon, CloudText, GlassCard, RoundButton, SearchBar, Segmented } from '../../../src/components/cloud';
import { JyotirlingaMap } from '../../../src/components/mandir/IndiaMap';
import { DoneBadge, EmptyNote, LINK, Pic, matches } from '../../../src/components/mandir/kit';
import { useMandirProgress } from '../../../src/components/mandir/useMandirProgress';
import { SanskritScreen, tintAt, useSanskritLang } from '../../../src/components/sanskrit/kit';
import { JYOTIRLINGAS, TEMPLE_ART, type TempleId } from '../../../src/data/mandir';
import { cloudColors, cloudShadow } from '../../../src/theme/cloudTheme';
import { countDone } from '../../../src/utils/mandirProgress';
import { useSafeRouter } from '../../../src/utils/navigationHelper';

const FIT = { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.7 } as const;

export default function Jyotirlingas() {
  const router = useSafeRouter();
  const { tr, n } = useSanskritLang();
  const { done } = useMandirProgress();
  const [view, setView] = useState<'list' | 'map'>('list');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<TempleId>('somnath');
  const seen = useMemo(() => new Set(done), [done]);
  const met = countDone(done, 'temple', JYOTIRLINGAS.map((t) => t.id));
  const total = JYOTIRLINGAS.length;
  const shown = JYOTIRLINGAS.map((t, i) => ({ t, i })).filter(({ t }) => matches(query, t.name, t.place));
  const pickedAt = JYOTIRLINGAS.findIndex((t) => t.id === selected);
  const picked = JYOTIRLINGAS[pickedAt];
  const open = (id: TempleId) => router.push(`/sanskrit/mandir/temple/${id}?group=jyotirlinga`);
  const searchLabel = tr({ gu: 'મંદિરનું નામ શોધો', hi: 'मंदिर का नाम खोजो', en: 'Search for a temple' });

  return (
    <SanskritScreen
      title={tr({ gu: '12 જ્યોતિર્લિંગ', hi: '12 ज्योतिर्लिंग', en: '12 Jyotirlingas' })}
      sub={tr({ gu: `દર્શન કરેલાં ${met}/${total}`, hi: `दर्शन किए ${met}/${total}`, en: `Seen ${met}/${total}` })}
      backTo="/sanskrit/mandir"
      right={
        <RoundButton
          tone="white"
          icon={searching ? 'close' : 'search'}
          onPress={() => {
            setSearching(!searching);
            setQuery('');
            setView('list');
          }}
          accessibilityLabel={searching ? tr({ gu: 'શોધ બંધ કરો', hi: 'खोज बंद करो', en: 'Close search' }) : searchLabel}
        />
      }
    >
      {searching ? (
        <SearchBar autoFocus value={query} onChangeText={setQuery} placeholder={searchLabel} accessibilityLabel={searchLabel} />
      ) : (
        <Segmented
          items={[
            { key: 'list', label: tr({ gu: 'યાદી', hi: 'सूची', en: 'List' }) },
            { key: 'map', label: tr({ gu: 'નકશો', hi: 'नक्शा', en: 'Map' }) },
          ]}
          selected={view}
          onSelect={setView}
        />
      )}
      {view === 'map' ? (
        <>
          <View style={styles.map}>
            <JyotirlingaMap selected={selected} seen={seen} onSelect={setSelected} />
          </View>
          <GlassCard padding={0} radius={28} onPress={() => open(picked.id)} accessibilityLabel={tr(picked.name)} style={[styles.picked, PAD.picked]}>
            <Pic source={TEMPLE_ART[picked.id]} size={104} />
            <View style={styles.grow}>
              <CloudText variant="title" {...FIT}>
                {tr(picked.name)}
              </CloudText>
              <CloudText variant="small" numberOfLines={2}>
                {tr(picked.place)}
              </CloudText>
              <CloudText variant="small" weight="bold" color={LINK} {...FIT}>
                {tr({ gu: `જ્યોતિર્લિંગ ${pickedAt + 1}/${total}`, hi: `ज्योतिर्लिंग ${pickedAt + 1}/${total}`, en: `Jyotirlinga ${pickedAt + 1}/${total}` })}
              </CloudText>
            </View>
            <View style={styles.go}>
              <CloudIcon name="arrowRight" color={cloudColors.white} />
            </View>
          </GlassCard>
        </>
      ) : shown.length ? (
        <View style={styles.grid}>
          {shown.map(({ t, i }) => (
            <CloudEntrance key={t.id} index={i} style={styles.cell}>
              <GlassCard tint={tintAt(i + 2)} padding={0} radius={26} onPress={() => open(t.id)} accessibilityLabel={`${n(i + 1)}. ${tr(t.name)}. ${tr(t.place)}`} style={[styles.card, PAD.card]}>
                <Pic source={TEMPLE_ART[t.id]} size={122} />
                <View style={styles.num}>
                  <CloudText variant="number" size={15} color={cloudColors.white} align="center">
                    {n(i + 1)}
                  </CloudText>
                </View>
                {seen.has(`temple:${t.id}`) ? <DoneBadge /> : null}
                <CloudText variant="h3" align="center" {...FIT} style={styles.full}>
                  {tr(t.name)}
                </CloudText>
                <CloudText variant="small" align="center" {...FIT} style={styles.full}>
                  {tr(t.place)}
                </CloudText>
              </GlassCard>
            </CloudEntrance>
          ))}
        </View>
      ) : (
        <EmptyNote>{tr({ gu: 'આ નામનું મંદિર મળ્યું નહીં.', hi: 'इस नाम का मंदिर नहीं मिला।', en: 'No temple found with this name.' })}</EmptyNote>
      )}
    </SanskritScreen>
  );
}

/** Plain objects: on web a padding inside StyleSheet loses to GlassCard's own `padding`. */
const PAD = { card: { paddingHorizontal: 6, paddingBottom: 9 }, picked: { paddingLeft: 4, paddingRight: 14 } };

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  full: { width: '100%' },
  map: { marginHorizontal: -4 },
  picked: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  go: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: cloudColors.navy, ...cloudShadow.round },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  cell: { width: '48.2%' },
  card: { alignItems: 'center' },
  num: { position: 'absolute', left: 9, top: 9, minWidth: 32, height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: cloudColors.navy },
});
