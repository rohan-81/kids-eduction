import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { ChipRow, RoundButton, SearchBar } from '../../../src/components/cloud';
import { EmptyNote, TempleRow, matches } from '../../../src/components/mandir/kit';
import { useMandirProgress } from '../../../src/components/mandir/useMandirProgress';
import { SanskritScreen, keyedBy, useSanskritLang } from '../../../src/components/sanskrit/kit';
import { TEMPLES, templesIn, type TempleGroup, type Tri } from '../../../src/data/mandir';
import { useSafeRouter } from '../../../src/utils/navigationHelper';

type Filter = Exclude<TempleGroup, 'jyotirlinga'> | 'fav';

const FILTERS: readonly { key: Filter; label: Tri; title: Tri }[] = [
  { key: 'famous', label: { gu: 'બધાં', hi: 'सभी', en: 'All' }, title: { gu: 'પ્રખ્યાત મંદિર', hi: 'प्रसिद्ध मंदिर', en: 'Famous temples' } },
  { key: 'chardham', label: { gu: 'ચાર ધામ', hi: 'चार धाम', en: 'Char Dham' }, title: { gu: 'ચાર ધામ', hi: 'चार धाम', en: 'Char Dham' } },
  { key: 'gujarat', label: { gu: 'ગુજરાત', hi: 'गुजरात', en: 'Gujarat' }, title: { gu: 'ગુજરાતનાં મંદિર', hi: 'गुजरात के मंदिर', en: 'Gujarat temples' } },
  { key: 'mataji', label: { gu: 'માતાજી', hi: 'माता जी', en: 'Mataji' }, title: { gu: 'માતાજીનાં મંદિર', hi: 'माता जी के मंदिर', en: 'Mataji temples' } },
  { key: 'south', label: { gu: 'દક્ષિણ ભારત', hi: 'दक्षिण भारत', en: 'South India' }, title: { gu: 'દક્ષિણ ભારતનાં મંદિર', hi: 'दक्षिण भारत के मंदिर', en: 'South India temples' } },
  { key: 'fav', label: { gu: 'મનપસંદ', hi: 'पसंदीदा', en: 'Favourites' }, title: { gu: 'મનપસંદ મંદિર', hi: 'पसंदीदा मंदिर', en: 'Favourite temples' } },
];

function Temples() {
  const { group } = useLocalSearchParams<{ group?: string }>();
  const router = useSafeRouter();
  const { tr } = useSanskritLang();
  const { done, favs } = useMandirProgress();
  const [filter, setFilter] = useState<Filter>(() => FILTERS.find((f) => f.key === group)?.key ?? 'famous');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const current = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
  const inFilter = filter === 'fav' ? TEMPLES.filter((t) => favs.includes(`temple:${t.id}`)) : templesIn(filter);
  // A search looks through every temple, whichever chip is on.
  const list = query.trim() ? TEMPLES.filter((t) => matches(query, t.name, t.place)) : inFilter;
  const searchLabel = tr({ gu: 'મંદિરનું નામ શોધો', hi: 'मंदिर का नाम खोजो', en: 'Search for a temple' });

  return (
    <SanskritScreen
      title={tr(current.title)}
      sub={tr({ gu: `${list.length} મંદિર`, hi: `${list.length} मंदिर`, en: `${list.length} ${list.length === 1 ? 'temple' : 'temples'}` })}
      backTo="/sanskrit/mandir"
      right={
        <RoundButton
          tone="white"
          icon={searching ? 'close' : 'search'}
          onPress={() => {
            setSearching(!searching);
            setQuery('');
          }}
          accessibilityLabel={searching ? tr({ gu: 'શોધ બંધ કરો', hi: 'खोज बंद करो', en: 'Close search' }) : searchLabel}
        />
      }
    >
      {searching ? (
        <SearchBar autoFocus value={query} onChangeText={setQuery} placeholder={searchLabel} accessibilityLabel={searchLabel} />
      ) : (
        <ChipRow items={FILTERS.map((f) => ({ key: f.key, label: tr(f.label) }))} selected={filter} onSelect={setFilter} contentPadding={16} style={styles.chips} />
      )}
      {list.map((t, i) => (
        <TempleRow
          key={t.id}
          temple={t}
          index={i + 2}
          seen={done.includes(`temple:${t.id}`)}
          onPress={() => router.push(filter === 'fav' || query.trim() ? `/sanskrit/mandir/temple/${t.id}` : `/sanskrit/mandir/temple/${t.id}?group=${filter}`)}
        />
      ))}
      {list.length ? null : (
        <EmptyNote>
          {query.trim()
            ? tr({ gu: 'આ નામનું મંદિર મળ્યું નહીં.', hi: 'इस नाम का मंदिर नहीं मिला।', en: 'No temple found with this name.' })
            : tr({ gu: 'મંદિર ખોલીને ઉપર હૃદય દબાવો, એટલે તે અહીં દેખાશે.', hi: 'मंदिर खोलकर ऊपर दिल दबाओ, तब वह यहाँ दिखेगा।', en: 'Open a temple and tap the heart at the top to see it here.' })}
        </EmptyNote>
      )}
    </SanskritScreen>
  );
}

export default keyedBy('group', Temples);

const styles = StyleSheet.create({
  chips: { marginHorizontal: -16, flexGrow: 0 },
});
