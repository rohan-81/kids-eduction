import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { CloudText, GlassCard, PeachButton, RoundButton } from '../../../src/components/cloud';
import { Art, Deva, SanskritScreen, Steps, VoiceNote, useCelebration, useSanskritLang, keyedBy } from '../../../src/components/sanskrit/kit';
import { useSanskritProgress } from '../../../src/components/sanskrit/useSanskritProgress';
import { useSanskritVoice } from '../../../src/components/sanskrit/useSanskritVoice';
import { STOTRAS } from '../../../src/data/sanskrit';
import { cloudColors } from '../../../src/theme/cloudTheme';
import { pronunciation } from '../../../src/utils/sanskritText';

function StotraReader() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { language, tr, n } = useSanskritLang();
  const voice = useSanskritVoice();
  const { done, mark, finish } = useSanskritProgress();
  const { popup, celebrate } = useCelebration();
  const [at, setAt] = useState(0);
  const stotra = STOTRAS.find((s) => s.id === id);
  if (!stotra) return <Redirect href="/sanskrit" />;
  const verse = stotra.verses[at];
  const total = stotra.verses.length;
  const key = (v: string) => `stotra:${stotra.id}:${v}`;

  const go = (to: number) => {
    voice.stop();
    setAt(to);
  };
  const listen = () => {
    if (voice.playing) {
      voice.stop();
      return;
    }
    voice.say(verse.lines, {
      onDone: async () => {
        await mark(key(verse.id));
        const all = stotra.verses.every((v) => v.id === verse.id || done.includes(key(v.id)));
        if (all && (await finish(`stotra:${stotra.id}`))) {
          celebrate({ paid: true, art: stotra.art, subtitle: tr({ gu: 'તમે બધાં પદ સાંભળ્યાં.', hi: 'तुमने सभी पद सुने।', en: 'You listened to every verse.' }) });
        }
      },
    });
  };

  return (
    <SanskritScreen
      deva
      title={stotra.name}
      sub={`${tr(stotra.title)} · ${tr(stotra.part)}`}
      backTo="/sanskrit/verses?kind=stotra"
      scrollKey={at}
      footer={
        <>
          <VoiceNote muted={voice.muted} failed={voice.failed} />
          <View style={styles.footer}>
            <RoundButton tone="white" icon="arrowLeft" disabled={at === 0} onPress={() => go(at - 1)} accessibilityLabel={tr({ gu: 'પાછલું પદ', hi: 'पिछला पद', en: 'Previous verse' })} />
            <View style={styles.grow}>
              <PeachButton fullWidth icon={voice.playing ? 'pause' : 'volume'} onPress={listen} label={voice.playing ? tr({ gu: 'થોભો', hi: 'रुको', en: 'Stop' }) : tr({ gu: 'પદ સાંભળો', hi: 'पद सुनो', en: 'Listen' })} />
            </View>
            <RoundButton icon="arrowRight" disabled={at === total - 1} onPress={() => go(at + 1)} accessibilityLabel={tr({ gu: 'આગળનું પદ', hi: 'अगला पद', en: 'Next verse' })} />
          </View>
        </>
      }
    >
      <Steps states={stotra.verses.map((v, i) => (i === at ? 'now' : done.includes(key(v.id)) ? 'done' : 'todo'))} label={n(`${at + 1} / ${total}`)} />
      <GlassCard padding={14} style={styles.card}>
        <View style={styles.top}>
          <View style={styles.tag}>
            <CloudText variant="small" weight="bold" color={cloudColors.white}>
              {tr({ gu: `પદ ${at + 1}`, hi: `पद ${at + 1}`, en: `Verse ${at + 1}` })}
            </CloudText>
          </View>
          <Art art={stotra.art} size={44} />
        </View>
        {verse.lines.map((line, i) => {
          const sound = pronunciation(line, language);
          return (
            <View key={line} style={[styles.line, voice.at === i && styles.on]}>
              <Deva size={21} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
                {line}
              </Deva>
              {sound ? (
                <CloudText variant="small" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} color={voice.at === i ? cloudColors.goldInk : cloudColors.grey}>
                  {sound}
                </CloudText>
              ) : null}
            </View>
          );
        })}
        <View style={styles.words}>
          {verse.words.map((w) => (
            <View key={w.sa} style={styles.word}>
              <Deva size={15} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {w.sa}
              </Deva>
              <CloudText variant="small" align="center" numberOfLines={2}>
                {tr(w.meaning)}
              </CloudText>
            </View>
          ))}
        </View>
        <CloudText variant="bodyStrong" weight="medium" style={styles.meaning}>
          {tr(verse.meaning)}
        </CloudText>
      </GlassCard>
      {popup}
    </SanskritScreen>
  );
}

export default keyedBy('id', StotraReader);

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  card: { gap: 4 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tag: { backgroundColor: cloudColors.navy, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4 },
  line: { borderRadius: 14, paddingHorizontal: 6, paddingVertical: 2 },
  on: { backgroundColor: cloudColors.peachHighlight },
  words: { flexDirection: 'row', gap: 8, backgroundColor: cloudColors.lav, borderRadius: 18, padding: 8, marginTop: 8 },
  word: { flex: 1, minWidth: 0, backgroundColor: cloudColors.white, borderRadius: 14, paddingHorizontal: 4, paddingVertical: 6 },
  meaning: { marginTop: 8 },
});
