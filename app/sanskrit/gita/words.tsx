import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { CloudIcon, CloudPressable, CloudText, GlassCard, PeachButton, RoundButton } from '../../../src/components/cloud';
import { Art, Deva, SanskritScreen, VoiceNote, useSanskritLang, keyedBy } from '../../../src/components/sanskrit/kit';
import { useSanskritVoice } from '../../../src/components/sanskrit/useSanskritVoice';
import { GITA_LESSONS, gitaRef } from '../../../src/data/sanskrit';
import { cloudColors, cloudShadow } from '../../../src/theme/cloudTheme';
import { pronunciation } from '../../../src/utils/sanskritText';

function GitaWords() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { language, tr } = useSanskritLang();
  const voice = useSanskritVoice();
  const [at, setAt] = useState(0);
  const l = GITA_LESSONS.find((x) => x.id === id);
  if (!l) return <Redirect href="/sanskrit/gita" />;
  const word = l.words[at];
  const sound = pronunciation(word.sa, language);
  const pick = (i: number) => {
    setAt(i);
    voice.say([l.words[i].sa]);
  };

  return (
    <SanskritScreen
      title={tr({ gu: 'શબ્દે શબ્દે અર્થ', hi: 'शब्द-शब्द अर्थ', en: 'Word by word' })}
      sub={tr({ gu: `ગીતા ${gitaRef(l)} · પહેલો ભાગ`, hi: `गीता ${gitaRef(l)} · पहला भाग`, en: `Gita ${gitaRef(l)} · first half` })}
      backTo="/sanskrit/gita"
      footer={
        <>
          <VoiceNote muted={voice.muted} failed={voice.failed} />
          <View style={styles.footer}>
            <RoundButton tone="white" icon="arrowLeft" disabled={at === 0} onPress={() => pick(at - 1)} accessibilityLabel={tr({ gu: 'પાછલો શબ્દ', hi: 'पिछला शब्द', en: 'Previous word' })} />
            <View style={styles.grow}>
              <PeachButton fullWidth icon="volume" label={tr({ gu: 'શબ્દ સાંભળો', hi: 'शब्द सुनो', en: 'Hear the word' })} onPress={() => voice.say([word.sa])} />
            </View>
            <RoundButton icon="arrowRight" disabled={at === l.words.length - 1} onPress={() => pick(at + 1)} accessibilityLabel={tr({ gu: 'આગળનો શબ્દ', hi: 'अगला शब्द', en: 'Next word' })} />
          </View>
        </>
      }
    >
      <View>
        {l.lines.slice(0, 2).map((line) => (
          <Deva key={line} size={22} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
            {line}
          </Deva>
        ))}
        <CloudText variant="small" align="center">
          {tr({ gu: 'શબ્દ પર ટચ કરો', hi: 'शब्द को छुओ', en: 'Tap a word' })}
        </CloudText>
      </View>
      <View style={styles.words}>
        {l.words.map((w, i) => (
          <CloudPressable key={i} onPress={() => pick(i)} containerStyle={styles.word} style={[styles.wordIn, i === at && styles.wordOn]} accessibilityRole="button" accessibilityLabel={`${w.sa}, ${tr(w.meaning)}`} accessibilityState={{ selected: i === at }}>
            <Deva size={17} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={styles.full}>
              {w.sa}
            </Deva>
            <CloudText variant="small" align="center" color={i === at ? cloudColors.navy : cloudColors.grey} numberOfLines={2} style={styles.full}>
              {tr(w.meaning)}
            </CloudText>
          </CloudPressable>
        ))}
      </View>
      <GlassCard padding={14} radius={24} style={styles.focus}>
        <Art art={l.art} size={76} />
        <View style={styles.grow}>
          <Deva size={24} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {word.sa}
          </Deva>
          {sound ? <CloudText variant="small">{sound}</CloudText> : null}
          <CloudText variant="title" color={cloudColors.goldInk}>
            {tr(word.meaning)}
          </CloudText>
        </View>
      </GlassCard>
      <GlassCard tint="lav" padding={14} radius={24}>
        <CloudText variant="small" weight="bold" color={cloudColors.indigoBottom} align="center">
          {tr({ gu: 'અન્વય: શબ્દોને સહેલા ક્રમમાં ગોઠવીએ', hi: 'अन्वय: शब्दों को सरल क्रम में रखें', en: 'Anvaya: words in an easy order' })}
        </CloudText>
        <View style={styles.chain}>
          {l.anvaya.map((wi, i) => (
            <View key={wi} style={styles.link}>
              <View style={styles.chip}>
                <Deva size={15}>{l.words[wi].sa}</Deva>
              </View>
              {i < l.anvaya.length - 1 ? <CloudIcon name="chevronRight" size={14} color={cloudColors.hint} /> : null}
            </View>
          ))}
        </View>
        <CloudText variant="bodyStrong" align="center">
          {tr(l.anvayaMeaning)}
        </CloudText>
      </GlassCard>
    </SanskritScreen>
  );
}

export default keyedBy('id', GitaWords);

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  full: { width: '100%' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  words: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  word: { width: '31%' },
  wordIn: { minHeight: 64, borderRadius: 18, backgroundColor: cloudColors.white, paddingHorizontal: 6, paddingVertical: 6, alignItems: 'center', justifyContent: 'center', ...cloudShadow.small },
  wordOn: { backgroundColor: cloudColors.peach },
  focus: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  chain: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: 8, marginVertical: 10 },
  link: { flexDirection: 'row', alignItems: 'center' },
  chip: { backgroundColor: cloudColors.white, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 3 },
});
