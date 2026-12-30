import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ChipRow, CloudEntrance, CloudIcon, CloudText, GlassCard, PeachButton } from '../../src/components/cloud';
import { Art, Deva, SanskritScreen, VoiceNote, tintAt, useSanskritLang } from '../../src/components/sanskrit/kit';
import { useSanskritVoice } from '../../src/components/sanskrit/useSanskritVoice';
import { SANSKRIT_WORDS, WORD_GROUPS, type WordGroup } from '../../src/data/sanskrit';
import { cloudColors, cloudShadow } from '../../src/theme/cloudTheme';
import { useSafeRouter } from '../../src/utils/navigationHelper';
import { pronunciation } from '../../src/utils/sanskritText';

export default function SanskritWords() {
  const router = useSafeRouter();
  const { language, tr } = useSanskritLang();
  const voice = useSanskritVoice();
  const [group, setGroup] = useState<WordGroup | 'all'>('all');
  const [said, setSaid] = useState<string | null>(null);
  return (
    <SanskritScreen
      title={tr({ gu: 'સંસ્કૃત શબ્દો', hi: 'संस्कृत शब्द', en: 'Sanskrit words' })}
      sub={tr({ gu: `${SANSKRIT_WORDS.length} શબ્દો · ચિત્ર પર ટચ કરો`, hi: `${SANSKRIT_WORDS.length} शब्द · चित्र को छुओ`, en: `${SANSKRIT_WORDS.length} words · tap a picture` })}
      footer={
        <>
          <VoiceNote muted={voice.muted} failed={voice.failed} />
          <PeachButton fullWidth icon="games" label={tr({ gu: 'શબ્દની રમત રમો', hi: 'शब्दों का खेल खेलो', en: 'Play the word game' })} onPress={() => router.push('/sanskrit/quiz?kind=words')} />
        </>
      }
    >
      <ChipRow
        contentPadding={0}
        selected={group}
        onSelect={setGroup}
        items={[{ key: 'all' as const, label: tr({ gu: 'બધા', hi: 'सभी', en: 'All' }) }, ...WORD_GROUPS.map((g) => ({ key: g.key, label: tr(g.label) }))]}
      />
      <View style={styles.grid}>
        {SANSKRIT_WORDS.filter((w) => group === 'all' || w.group === group).map((w, i) => {
          const on = voice.playing && said === w.id;
          const sound = pronunciation(w.sa, language);
          return (
            <CloudEntrance key={w.id} index={Math.min(i, 6)} style={styles.cell}>
              <GlassCard
                tint={tintAt(i)}
                padding={12}
                radius={24}
                accessibilityLabel={`${w.sa}, ${tr(w.meaning)}`}
                onPress={() => {
                  setSaid(w.id);
                  voice.say([w.sa]);
                }}
              >
                <View style={styles.art}>
                  <Art art={w.art} size={92} />
                </View>
                <View style={styles.foot}>
                  <View style={styles.text}>
                    <Deva size={21} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
                      {w.sa}
                    </Deva>
                    {sound ? (
                      <CloudText variant="small" color={cloudColors.indigoBottom} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                        {sound}
                      </CloudText>
                    ) : null}
                    <CloudText variant="small" numberOfLines={1}>
                      {tr(w.meaning)}
                    </CloudText>
                  </View>
                  <View style={[styles.sound, on && styles.soundOn]}>
                    <CloudIcon name="volume" size={18} color={cloudColors.navy} />
                  </View>
                </View>
              </GlassCard>
            </CloudEntrance>
          );
        })}
      </View>
    </SanskritScreen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  cell: { width: '48.4%' },
  art: { alignItems: 'center' },
  foot: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  text: { flex: 1, minWidth: 0 },
  sound: { width: 38, height: 38, borderRadius: 19, backgroundColor: cloudColors.white, alignItems: 'center', justifyContent: 'center', ...cloudShadow.small },
  soundOn: { backgroundColor: cloudColors.peach },
});
