import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { CloudText, GlassCard } from '../../../../src/components/cloud';
import { HeaderPill, HeartButton, HeroCard, ListenButton, Pic, StoryCard, StoryFooter } from '../../../../src/components/mandir/kit';
import { useMandirProgress } from '../../../../src/components/mandir/useMandirProgress';
import { SanskritScreen, keyedBy, tintAt, useSanskritLang } from '../../../../src/components/sanskrit/kit';
import { useSanskritVoice } from '../../../../src/components/sanskrit/useSanskritVoice';
import { FACT_LABELS, RUSHIS, RUSHI_ART, RUSHI_GROUPS, RUSHI_LARGE_ART, getRushi } from '../../../../src/data/mandir';
import { useSafeRouter } from '../../../../src/utils/navigationHelper';

function RushiDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useSafeRouter();
  const { tr } = useSanskritLang();
  const voice = useSanskritVoice();
  const { favs, mark, toggleFav } = useMandirProgress();
  const rushi = getRushi(id);
  const known = rushi?.id;
  useEffect(() => {
    if (known) mark(`rushi:${known}`);
  }, [known, mark]);
  if (!rushi) return <Redirect href="/sanskrit/mandir/rushis" />;

  const at = RUSHIS.indexOf(rushi);
  const next = RUSHIS[(at + 1) % RUSHIS.length];
  const item = `rushi:${rushi.id}`;
  const isStory = rushi.kind === 'story';
  const about = tr(rushi.who ?? rushi.line);

  return (
    <SanskritScreen
      title=""
      backTo="/sanskrit/mandir/rushis"
      heading={<HeaderPill>{tr(RUSHI_GROUPS[rushi.group])}</HeaderPill>}
      right={<HeartButton on={favs.includes(item)} onPress={() => toggleFav(item)} />}
      footer={
        <StoryFooter
          voice={voice}
          text={tr(rushi.story)}
          label={isStory ? tr({ gu: 'વાર્તા સાંભળો', hi: 'कहानी सुनो', en: 'Hear the story' }) : tr({ gu: 'સાંભળો', hi: 'सुनो', en: 'Listen' })}
          nextLabel={tr({ gu: 'આગળના ઋષિ', hi: 'अगले ऋषि', en: 'Next sage' })}
          onNext={() => router.replace(`/sanskrit/mandir/rushi/${next.id}`)}
        />
      }
    >
      <HeroCard tint={tintAt(at + 3)}>
        <Pic source={RUSHI_LARGE_ART[rushi.id] ?? RUSHI_ART[rushi.id]} size={232} />
      </HeroCard>
      <View style={styles.name}>
        <CloudText variant="h1" size={26} numberOfLines={2} accessibilityRole="header" style={styles.grow}>
          {tr(rushi.name)}
        </CloudText>
        <ListenButton voice={voice} lines={[tr(rushi.name), about]} label={tr({ gu: 'નામ સાંભળો', hi: 'नाम सुनो', en: 'Hear the name' })} />
      </View>
      <CloudText variant="body" size={16}>
        {about}
      </CloudText>
      <View style={styles.facts}>
        {rushi.facts.map((f) => (
          <GlassCard key={f.label} padding={8} radius={20} style={styles.fact}>
            <CloudText variant="small" align="center" numberOfLines={1}>
              {tr(FACT_LABELS[f.label])}
            </CloudText>
            <CloudText variant="h3" align="center" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>
              {tr(f.value)}
            </CloudText>
          </GlassCard>
        ))}
      </View>
      <StoryCard art={rushi.storyArt} title={isStory ? tr({ gu: 'ટૂંકી વાર્તા', hi: 'छोटी कहानी', en: 'Short story' }) : tr({ gu: 'જાણવા જેવું', hi: 'जानने योग्य', en: 'Good to know' })}>
        {tr(rushi.story)}
      </StoryCard>
    </SanskritScreen>
  );
}

export default keyedBy('id', RushiDetail);

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  facts: { flexDirection: 'row', gap: 10 },
  fact: { flex: 1, minWidth: 0, justifyContent: 'center' },
});
