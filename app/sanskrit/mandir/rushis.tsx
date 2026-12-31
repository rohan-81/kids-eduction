import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChipRow, CloudIcon, CloudText, GlassCard, RoundButton, SearchBar } from '../../../src/components/cloud';
import { DoneBadge, EmptyNote, LINK, Pic, matches } from '../../../src/components/mandir/kit';
import { useMandirProgress } from '../../../src/components/mandir/useMandirProgress';
import { SanskritScreen, tintAt, useSanskritLang } from '../../../src/components/sanskrit/kit';
import { RUSHIS, RUSHI_ART, RUSHI_GROUPS, type Rushi } from '../../../src/data/mandir';
import { firstLetters, rushiRows, type RushiRow } from '../../../src/data/mandir/gallery';
import { cloudColors } from '../../../src/theme/cloudTheme';
import { countDone } from '../../../src/utils/mandirProgress';
import { useSafeRouter } from '../../../src/utils/navigationHelper';

const ALL = 'all';

const RushiCard = React.memo<{ rushi: Rushi; tint: number; met: boolean; onOpen: (id: string) => void }>(function RushiCard({ rushi, tint, met, onOpen }) {
  const { tr } = useSanskritLang();
  return (
    <GlassCard tint={tintAt(tint)} padding={0} radius={24} containerStyle={styles.cell} onPress={() => onOpen(rushi.id)} accessibilityLabel={`${tr(rushi.name)}. ${tr(rushi.line)}`} style={styles.card}>
      <Pic source={RUSHI_ART[rushi.id]} size={90} />
      {met ? <DoneBadge size={24} /> : null}
      <View style={styles.label}>
        <CloudText variant="h3" size={15} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={styles.full}>
          {tr(rushi.name)}
        </CloudText>
        <CloudText variant="small" size={12} align="center" numberOfLines={3}>
          {tr(rushi.line)}
        </CloudText>
      </View>
    </GlassCard>
  );
});

export default function Rushis() {
  const router = useSafeRouter();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const insets = useSafeAreaInsets();
  const { language, tr, n } = useSanskritLang();
  const { done, favs } = useMandirProgress();
  const [query, setQuery] = useState('');
  const [letter, setLetter] = useState(ALL);
  const [onlyFavs, setOnlyFavs] = useState(false);
  const met = useMemo(() => new Set(done), [done]);
  const letters = useMemo(() => firstLetters(language), [language]);

  const rows = useMemo(() => {
    const found = RUSHIS.filter(
      (r) =>
        (letter === ALL || r.name[language].startsWith(letter)) &&
        (!onlyFavs || favs.includes(`rushi:${r.id}`)) &&
        matches(query, r.name),
    );
    return rushiRows(found, letter === ALL && !query.trim() && !onlyFavs);
  }, [favs, language, letter, onlyFavs, query]);

  const open = useCallback((id: string) => router.push(`/sanskrit/mandir/rushi/${id}`), [router]);
  const count = useCallback((x: number) => tr({ gu: `${x} ઋષિ`, hi: `${x} ऋषि`, en: `${x} ${x === 1 ? 'sage' : 'sages'}` }), [tr]);
  const foundTitle =
    letter !== ALL
      ? tr({ gu: `‘${letter}’ થી શરૂ થતાં નામ`, hi: `‘${letter}’ से शुरू होने वाले नाम`, en: `Names starting with ${letter}` })
      : onlyFavs
        ? tr({ gu: 'મનપસંદ ઋષિ', hi: 'पसंदीदा ऋषि', en: 'Favourite sages' })
        : tr({ gu: 'મળેલાં નામ', hi: 'मिले हुए नाम', en: 'Names found' });

  const renderItem = useCallback(
    ({ item }: { item: RushiRow }) =>
      item.type === 'title' ? (
        <View style={styles.section}>
          <CloudText variant="title" accessibilityRole="header" style={styles.grow}>
            {item.group ? tr(RUSHI_GROUPS[item.group]) : foundTitle}
          </CloudText>
          <CloudText variant="bodyStrong" weight="bold" color={LINK}>
            {count(item.count)}
          </CloudText>
        </View>
      ) : (
        <View style={styles.row}>
          {item.rushis.map((r, i) => (
            <RushiCard key={r.id} rushi={r} tint={item.first + i + Math.floor(item.first / 6)} met={met.has(`rushi:${r.id}`)} onOpen={open} />
          ))}
          {Array.from({ length: 3 - item.rushis.length }, (_, i) => (
            <View key={i} style={styles.cell} />
          ))}
        </View>
      ),
    [count, foundTitle, met, open, tr],
  );

  const searchLabel = tr({ gu: 'ઋષિનું નામ શોધો', hi: 'ऋषि का नाम खोजो', en: 'Search for a sage' });
  const heroesLabel = tr({ gu: 'રામ, કૃષ્ણ, અર્જુન જેવાં વીર પાત્રો ›', hi: 'राम, कृष्ण, अर्जुन जैसे वीर पात्र ›', en: 'Heroes like Ram, Krishna and Arjun ›' });
  return (
    <SanskritScreen
      list
      title={tr({ gu: 'ઋષિમુનિ', hi: 'ऋषि-मुनि', en: 'Sages' })}
      sub={tr({
        gu: `કુલ ${RUSHIS.length} ઋષિ · ${countDone(done, 'rushi', RUSHIS.map((r) => r.id))} મળ્યા`,
        hi: `कुल ${RUSHIS.length} ऋषि · ${countDone(done, 'rushi', RUSHIS.map((r) => r.id))} मिले`,
        en: `${RUSHIS.length} sages · met ${countDone(done, 'rushi', RUSHIS.map((r) => r.id))}`,
      })}
      backTo={from === 'sanskrit' ? '/sanskrit' : '/sanskrit/mandir'}
      right={
        <RoundButton
          tone="white"
          onPress={() => setOnlyFavs(!onlyFavs)}
          accessibilityLabel={onlyFavs ? tr({ gu: 'બધા ઋષિ બતાવો', hi: 'सभी ऋषि दिखाओ', en: 'Show all sages' }) : tr({ gu: 'મનપસંદ ઋષિ બતાવો', hi: 'पसंदीदा ऋषि दिखाओ', en: 'Show favourite sages' })}
        >
          <CloudIcon name="heart" size={22} color={onlyFavs ? cloudColors.heart : cloudColors.navy} />
        </RoundButton>
      }
    >
      <FlatList
        data={rows}
        keyExtractor={(item) => item.key}
        renderItem={renderItem}
        initialNumToRender={6}
        maxToRenderPerBatch={4}
        windowSize={7}
        style={styles.grow}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: 124 + insets.bottom }]}
        ListHeaderComponent={
          <View>
            <GlassCard padding={14} radius={22} containerStyle={styles.heroes} onPress={() => router.push('/sanskrit/heroes')} accessibilityLabel={heroesLabel}>
              <CloudText variant="h3" size={15} align="center">
                {heroesLabel}
              </CloudText>
            </GlassCard>
            <SearchBar
              value={query}
              onChangeText={setQuery}
              placeholder={searchLabel}
              accessibilityLabel={searchLabel}
              right={query ? <RoundButton tone="white" icon="close" onPress={() => setQuery('')} accessibilityLabel={tr({ gu: 'શોધ સાફ કરો', hi: 'खोज साफ़ करो', en: 'Clear search' })} style={styles.clear} /> : undefined}
            />
            <ChipRow
              items={[{ key: ALL, label: tr({ gu: 'બધા', hi: 'सभी', en: 'All' }) }, ...letters.map((l) => ({ key: l, label: l }))]}
              selected={letter}
              onSelect={setLetter}
              contentPadding={16}
              style={styles.chips}
            />
          </View>
        }
        ListEmptyComponent={
          <EmptyNote>
            {onlyFavs && !favs.some((f) => f.startsWith('rushi:'))
              ? tr({ gu: 'ઋષિ ખોલીને ઉપર હૃદય દબાવો, એટલે તે અહીં દેખાશે.', hi: 'ऋषि खोलकर ऊपर दिल दबाओ, तब वे यहाँ दिखेंगे।', en: 'Open a sage and tap the heart at the top to see them here.' })
              : tr({ gu: `આ નામના ઋષિ મળ્યા નહીં. કુલ ${n(RUSHIS.length)} ઋષિ જોવા ‘બધા’ દબાવો.`, hi: `इस नाम के ऋषि नहीं मिले। कुल ${n(RUSHIS.length)} ऋषि देखने के लिए ‘सभी’ दबाओ।`, en: `No sage found. Tap All to see all ${RUSHIS.length} sages.` })}
          </EmptyNote>
        }
      />
    </SanskritScreen>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  full: { width: '100%' },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 6 },
  heroes: { marginBottom: 10 },
  chips: { marginHorizontal: -16, marginTop: 6, flexGrow: 0 },
  clear: { width: 36, height: 36, borderRadius: 18 },
  section: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, paddingTop: 8, paddingBottom: 8 },
  row: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  cell: { flex: 1 },
  card: { alignItems: 'center', flexGrow: 1, overflow: 'hidden' },
  label: { width: '100%', flexGrow: 1, minHeight: 64, paddingHorizontal: 5, paddingTop: 3, paddingBottom: 7, backgroundColor: 'rgba(255,255,255,0.94)' },
});
