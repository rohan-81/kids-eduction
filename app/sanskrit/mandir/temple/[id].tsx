import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { CloudIcon, CloudText, GlassCard } from '../../../../src/components/cloud';
import { HeaderPill, HeartButton, HeroCard, InfoRow, LINK, ListenButton, Pic, StoryCard, StoryFooter } from '../../../../src/components/mandir/kit';
import { useMandirProgress } from '../../../../src/components/mandir/useMandirProgress';
import { SanskritScreen, keyedBy, tintAt, useSanskritLang } from '../../../../src/components/sanskrit/kit';
import { useSanskritVoice } from '../../../../src/components/sanskrit/useSanskritVoice';
import { TEMPLE_ART, getTemple, templeTitle, templesIn, type TempleGroup, type Tri } from '../../../../src/data/mandir';
import { cloudColors } from '../../../../src/theme/cloudTheme';
import { useSafeRouter } from '../../../../src/utils/navigationHelper';

const GROUP_NAMES: Record<TempleGroup, Tri> = {
  jyotirlinga: { gu: 'જ્યોતિર્લિંગ', hi: 'ज्योतिर्लिंग', en: 'Jyotirlinga' },
  famous: { gu: 'પ્રખ્યાત મંદિર', hi: 'प्रसिद्ध मंदिर', en: 'Famous temple' },
  chardham: { gu: 'ચાર ધામ', hi: 'चार धाम', en: 'Char Dham' },
  gujarat: { gu: 'ગુજરાતનાં મંદિર', hi: 'गुजरात के मंदिर', en: 'Gujarat' },
  mataji: { gu: 'માતાજીનાં મંદિર', hi: 'माता जी के मंदिर', en: 'Mataji' },
  south: { gu: 'દક્ષિણ ભારત', hi: 'दक्षिण भारत', en: 'South India' },
};

function TempleDetail() {
  const { id, group: from } = useLocalSearchParams<{ id: string; group?: string }>();
  const router = useSafeRouter();
  const { tr } = useSanskritLang();
  const voice = useSanskritVoice();
  const { favs, mark, toggleFav } = useMandirProgress();
  const temple = getTemple(id);
  const known = temple?.id;
  useEffect(() => {
    if (known) mark(`temple:${known}`);
  }, [known, mark]);
  if (!temple) return <Redirect href="/sanskrit/mandir" />;

  // Number and "next" follow the list the child came from.
  const group = temple.groups.find((g) => g === from) ?? temple.groups[0];
  const list = templesIn(group);
  const at = list.indexOf(temple);
  const next = list[(at + 1) % list.length];
  const item = `temple:${temple.id}`;

  return (
    <SanskritScreen
      title=""
      backTo="/sanskrit/mandir"
      heading={<HeaderPill>{`${tr(GROUP_NAMES[group])} ${tr({ gu: `${at + 1}/${list.length}`, hi: `${at + 1}/${list.length}`, en: `${at + 1}/${list.length}` })}`}</HeaderPill>}
      right={<HeartButton on={favs.includes(item)} onPress={() => toggleFav(item)} />}
      footer={
        <StoryFooter
          voice={voice}
          text={tr(temple.story)}
          label={tr({ gu: 'વાર્તા સાંભળો', hi: 'कहानी सुनो', en: 'Hear the story' })}
          nextLabel={tr({ gu: 'આગળનું મંદિર', hi: 'अगला मंदिर', en: 'Next temple' })}
          onNext={() => router.replace(`/sanskrit/mandir/temple/${next.id}?group=${group}`)}
        />
      }
    >
      <HeroCard tint={tintAt(at + 2)} clouds>
        <Pic source={TEMPLE_ART[temple.id]} size={236} />
      </HeroCard>
      <View style={styles.name}>
        <CloudText variant="h1" size={26} numberOfLines={2} accessibilityRole="header" style={styles.grow}>
          {tr(templeTitle(temple))}
        </CloudText>
        <ListenButton voice={voice} lines={[tr(templeTitle(temple)), tr(temple.place), tr(temple.why)]} label={tr({ gu: 'મંદિર વિશે સાંભળો', hi: 'मंदिर के बारे में सुनो', en: 'Hear about the temple' })} />
      </View>
      <GlassCard padding={14} radius={26} style={PAD}>
        <InfoRow icon="pin" bg="#DCEBFF" fg="#2F6FD0" label={tr({ gu: 'ક્યાં આવેલું છે', hi: 'कहाँ है', en: 'Where it is' })}>
          {tr(temple.place)}
        </InfoRow>
        <InfoRow icon="sparkle" bg="#E6E2FD" fg={LINK} label={tr({ gu: 'કોનું મંદિર', hi: 'किसका मंदिर', en: 'Whose temple' })}>
          {tr(temple.whose)}
        </InfoRow>
        <InfoRow icon="star" bg="#FFF0C7" fg={cloudColors.goldInk} label={tr({ gu: 'શા માટે પ્રસિદ્ધ', hi: 'क्यों प्रसिद्ध', en: 'Why it is famous' })} last>
          {tr(temple.why)}
        </InfoRow>
      </GlassCard>
      <StoryCard art={temple.storyArt} title={tr(temple.storyTitle)}>
        {tr(temple.story)}
      </StoryCard>
      {temple.note ? (
        <GlassCard tint="lav" padding={14} radius={22} style={styles.note}>
          <CloudIcon name="info" size={22} color={LINK} />
          <CloudText variant="body" color={cloudColors.navy} style={styles.grow}>
            {tr(temple.note)}
          </CloudText>
        </GlassCard>
      ) : null}
    </SanskritScreen>
  );
}

export default keyedBy('id', TempleDetail);

/** Plain objects: on web a padding inside StyleSheet loses to GlassCard's own `padding`. */
const PAD = { paddingVertical: 4 };

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
