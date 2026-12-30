import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { CloudText, GlassCard, ProgressBar, RoundButton } from '../../../src/components/cloud';
import { Art, Deva, Labelled, SanskritScreen, VoiceNote, useCelebration, usePlayerSizes, useSanskritLang, keyedBy } from '../../../src/components/sanskrit/kit';
import { useSanskritProgress } from '../../../src/components/sanskrit/useSanskritProgress';
import { useSanskritVoice } from '../../../src/components/sanskrit/useSanskritVoice';
import { SHLOKAS } from '../../../src/data/sanskrit';
import { cloudColors, cloudShadow } from '../../../src/theme/cloudTheme';
import { useSafeRouter } from '../../../src/utils/navigationHelper';
import { pronunciation } from '../../../src/utils/sanskritText';

function ShlokPlayer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useSafeRouter();
  const { language, tr, n } = useSanskritLang();
  const voice = useSanskritVoice();
  const sizes = usePlayerSizes();
  const { finish } = useSanskritProgress();
  const { popup, celebrate } = useCelebration();
  const [slow, setSlow] = useState(false);
  const [paused, setPaused] = useState(0);
  // Only a listen that covered the verse from the first line counts as finished.
  const fromStart = useRef(true);
  const index = SHLOKAS.findIndex((s) => s.id === id);
  const shlok = SHLOKAS[index];
  if (!shlok) return <Redirect href="/sanskrit" />;
  const total = shlok.lines.length;
  const next = SHLOKAS[(index + 1) % SHLOKAS.length];

  const play = (from: number, slowNow = slow) => {
    if (from === 0) fromStart.current = true;
    setPaused(0);
    voice.say(shlok.lines, {
      from,
      slow: slowNow,
      onDone: async () => {
        if (!fromStart.current) return;
        if (await finish(`shlok:${shlok.id}`)) {
          celebrate({
            paid: true,
            art: shlok.art,
            subtitle: tr({ gu: 'તમે આખો શ્લોક સાંભળ્યો.', hi: 'तुमने पूरा श्लोक सुना।', en: 'You listened to the whole shlok.' }),
            primary: { label: tr({ gu: 'આગળનો', hi: 'अगला', en: 'Next' }), onPress: () => router.replace(`/sanskrit/shlok/${next.id}`) },
          });
        }
      },
    });
  };
  const toggle = () => {
    if (voice.at !== null) {
      setPaused(voice.at);
      voice.stop();
    } else play(paused);
  };
  const here = voice.at ?? paused;

  return (
    <SanskritScreen
      close
      title={tr(shlok.title)}
      sub={tr({ gu: `લીટી ${here + 1} / ${total}`, hi: `पंक्ति ${here + 1} / ${total}`, en: `Line ${here + 1} of ${total}` })}
      backTo="/sanskrit/verses?kind=shlok"
      footer={
        <>
          <VoiceNote muted={voice.muted} failed={voice.failed} />
          <ProgressBar value={voice.at === null && !paused ? 0 : (here + 1) / total} height={8} />
          <View style={styles.controls}>
            <View style={styles.control}>
              <RoundButton tone="white" size={sizes.side} icon="refresh" onPress={() => play(0)} accessibilityLabel={tr({ gu: 'ફરીથી', hi: 'फिर से', en: 'Again' })} />
              <CloudText variant="small" weight="bold" color={cloudColors.navy} align="center">
                {tr({ gu: 'ફરીથી', hi: 'फिर से', en: 'Again' })}
              </CloudText>
            </View>
            <View style={styles.control}>
              <RoundButton tone="peach" size={sizes.main} icon={voice.playing ? 'pause' : 'play'} onPress={toggle} accessibilityLabel={voice.playing ? tr({ gu: 'થોભો', hi: 'रुको', en: 'Pause' }) : tr({ gu: 'સાંભળો', hi: 'सुनो', en: 'Listen' })} />
              <CloudText variant="small" weight="bold" color={cloudColors.navy} align="center">
                {voice.playing ? tr({ gu: 'થોભો', hi: 'रुको', en: 'Pause' }) : tr({ gu: 'સાંભળો', hi: 'सुनो', en: 'Listen' })}
              </CloudText>
            </View>
            <View style={styles.control}>
              <RoundButton
                tone={slow ? 'navy' : 'white'}
                size={sizes.side}
                onPress={() => {
                  setSlow(!slow);
                  if (voice.at !== null) play(voice.at, !slow);
                }}
                accessibilityLabel={tr({ gu: 'ધીમે', hi: 'धीरे', en: 'Slow' })}
              >
                <CloudText variant="number" color={slow ? cloudColors.white : cloudColors.navy}>
                  {n('0.7×')}
                </CloudText>
              </RoundButton>
              <CloudText variant="small" weight="bold" color={cloudColors.navy} align="center">
                {tr({ gu: 'ધીમે', hi: 'धीरे', en: 'Slow' })}
              </CloudText>
            </View>
          </View>
        </>
      }
    >
      <View style={styles.bubble}>
        <Art art={shlok.art} size={52} />
      </View>
      <GlassCard padding={10} style={styles.card}>
        {shlok.lines.map((line, i) => {
          const on = voice.at === i;
          const sound = pronunciation(line, language);
          return (
            <Pressable
              key={line}
              onPress={() => {
                fromStart.current = i === 0;
                play(i);
              }}
              accessibilityRole="button"
              accessibilityLabel={line}
              style={[styles.line, on && styles.lineOn, voice.playing && !on && styles.lineDim]}
            >
              <Deva size={24} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
                {line}
              </Deva>
              {sound ? (
                <CloudText variant="small" align="center" color={on ? cloudColors.goldInk : cloudColors.grey} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                  {sound}
                </CloudText>
              ) : null}
            </Pressable>
          );
        })}
      </GlassCard>
      <GlassCard tint="lav" padding={14} radius={22}>
        <Labelled label={tr({ gu: 'સરળ અર્થ', hi: 'सरल अर्थ', en: 'Simple meaning' })}>{tr(shlok.meaning)}</Labelled>
      </GlassCard>
      {popup}
    </SanskritScreen>
  );
}

export default keyedBy('id', ShlokPlayer);

const styles = StyleSheet.create({
  bubble: {
    alignSelf: 'center',
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: cloudColors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: -46,
    zIndex: 2,
    ...cloudShadow.small,
  },
  card: { paddingTop: 40, gap: 2 },
  line: { borderRadius: 18, paddingHorizontal: 8, paddingVertical: 4 },
  lineOn: { backgroundColor: cloudColors.peachHighlight },
  lineDim: { opacity: 0.5 },
  controls: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around' },
  control: { alignItems: 'center', gap: 4, minWidth: 84 },
});
