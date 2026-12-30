import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { CloudIcon, CloudPressable, CloudText, GlassCard, PeachButton, RoundButton } from '../../src/components/cloud';
import { Art, Deva, SanskritScreen, Steps, VoiceNote, useCelebration, useSanskritLang, keyedBy } from '../../src/components/sanskrit/kit';
import { useSanskritProgress } from '../../src/components/sanskrit/useSanskritProgress';
import { useSanskritVoice } from '../../src/components/sanskrit/useSanskritVoice';
import { makeSanskritQuiz } from '../../src/data/sanskrit/quiz';
import { soundEffects } from '../../src/services/soundEffects';
import { cloudColors, cloudShadow } from '../../src/theme/cloudTheme';
import { useSafeRouter } from '../../src/utils/navigationHelper';

const PASS = 3;

function SanskritQuiz() {
  const { kind: param } = useLocalSearchParams<{ kind?: string }>();
  const kind = param === 'gita' ? 'gita' : 'words';
  const router = useSafeRouter();
  const { tr } = useSanskritLang();
  const voice = useSanskritVoice();
  const { finish } = useSanskritProgress();
  const { popup, celebrate } = useCelebration();
  const [round, setRound] = useState(() => makeSanskritQuiz(kind));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const q = round[at];
  const right = picked === q.answer;

  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.answer) {
      soundEffects.playCorrectSound();
      setScore(score + 1);
    } else soundEffects.playWrongSound();
  };
  const restart = () => {
    setRound(makeSanskritQuiz(kind));
    setAt(0);
    setPicked(null);
    setScore(0);
  };
  const next = async () => {
    voice.stop();
    if (at < round.length - 1) {
      setAt(at + 1);
      setPicked(null);
      return;
    }
    const passed = score >= PASS;
    const paid = passed && (await finish(`quiz:${kind}`));
    celebrate({
      paid,
      art: 'trophy',
      title: passed ? undefined : tr({ gu: 'સરસ પ્રયત્ન!', hi: 'अच्छी कोशिश!', en: 'Good try!' }),
      subtitle: tr({ gu: `${round.length} માંથી ${score} સાચા`, hi: `${round.length} में से ${score} सही`, en: `${score} of ${round.length} correct` }),
      primary: { label: tr({ gu: 'પૂરું', hi: 'पूरा', en: 'Done' }), onPress: () => (router.canGoBack() ? router.back() : router.replace('/sanskrit')) },
      secondary: { label: tr({ gu: 'ફરી રમો', hi: 'फिर खेलो', en: 'Again' }), onPress: restart },
    });
  };

  return (
    <SanskritScreen
      close
      title={kind === 'gita' ? tr({ gu: 'ગીતા ક્વિઝ', hi: 'गीता क्विज़', en: 'Gita quiz' }) : tr({ gu: 'શબ્દની રમત', hi: 'शब्दों का खेल', en: 'Word game' })}
      sub={tr({ gu: `પ્રશ્ન ${at + 1} / ${round.length}`, hi: `प्रश्न ${at + 1} / ${round.length}`, en: `Question ${at + 1} of ${round.length}` })}
      scrollKey={at}
      footer={
        <>
          {picked !== null ? (
            <View style={[styles.feedback, { backgroundColor: right ? cloudColors.successTint : cloudColors.sun }]}>
              <CloudIcon name={right ? 'check' : 'info'} size={22} color={right ? '#1E7F55' : cloudColors.goldInk} strokeWidth={3} />
              <CloudText variant="bodyStrong" style={styles.grow} accessibilityLiveRegion="polite">
                {`${right ? tr({ gu: 'સાચું!', hi: 'सही!', en: 'Correct!' }) : tr({ gu: 'લીલું ચિત્ર સાચું છે.', hi: 'हरा चित्र सही है।', en: 'The green picture is right.' })} ${tr(q.why)}`}
              </CloudText>
            </View>
          ) : (
            <VoiceNote muted={voice.muted} failed={voice.failed} />
          )}
          <PeachButton fullWidth disabled={picked === null} trailingIcon="arrowRight" label={tr({ gu: 'આગળ', hi: 'आगे', en: 'Next' })} onPress={next} />
        </>
      }
    >
      <Steps states={round.map((_, i) => (i < at ? 'done' : i === at ? 'now' : 'todo'))} />
      <GlassCard tint="lav" padding={14} radius={24} style={styles.ask}>
        <View style={styles.grow}>
          <Deva size={kind === 'gita' ? 20 : 30} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {q.sa}
          </Deva>
          <CloudText variant="bodyStrong" align="center">
            {kind === 'gita' ? tr({ gu: 'આ શીખ પ્રમાણે કોણ કરે છે?', hi: 'इस सीख के अनुसार कौन करता है?', en: 'Who is following this lesson?' }) : tr({ gu: 'સાચું ચિત્ર પસંદ કરો', hi: 'सही चित्र चुनो', en: 'Choose the right picture' })}
          </CloudText>
        </View>
        <RoundButton tone="peach" icon="volume" onPress={() => voice.say([q.sa])} accessibilityLabel={tr({ gu: 'સાંભળો', hi: 'सुनो', en: 'Listen' })} />
      </GlassCard>
      <View style={styles.grid}>
        {q.options.map((o, i) => {
          const good = picked !== null && i === q.answer;
          const bad = picked === i && !good;
          // In the word game the name stays hidden until the child has answered.
          const label = kind === 'gita' || picked !== null ? tr(o.label) : ' ';
          return (
            <CloudPressable
              key={o.label.en}
              onPress={() => choose(i)}
              disabled={picked !== null}
              containerStyle={styles.cell}
              accessibilityRole="button"
              accessibilityLabel={tr(o.label)}
              accessibilityState={{ selected: picked === i, disabled: picked !== null }}
              style={[styles.option, good && styles.good, bad && styles.bad]}
            >
              <Art art={o.art} size={94} />
              <CloudText variant="bodyStrong" weight="bold" align="center" numberOfLines={2} style={styles.label}>
                {label}
              </CloudText>
            </CloudPressable>
          );
        })}
      </View>
      {popup}
    </SanskritScreen>
  );
}

export default keyedBy('kind', SanskritQuiz);

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  feedback: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10 },
  ask: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  cell: { width: '47.5%' },
  option: { minHeight: 152, borderRadius: 24, padding: 10, alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.9)', borderWidth: 2.5, borderColor: cloudColors.white, ...cloudShadow.small },
  label: { width: '100%' },
  good: { borderColor: cloudColors.success, backgroundColor: cloudColors.successTint },
  bad: { borderColor: cloudColors.heart, backgroundColor: cloudColors.errorTint },
});
