import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CloudIcon, CloudPressable, CloudText, GlassCard, HudPill, PeachButton, StatPill } from '../../../src/components/cloud';
import { IndiaMini } from '../../../src/components/mandir/IndiaMap';
import { DoneBadge, ListenButton, Pic } from '../../../src/components/mandir/kit';
import { useMandirProgress } from '../../../src/components/mandir/useMandirProgress';
import { SanskritScreen, Steps, useCelebration, useSanskritLang } from '../../../src/components/sanskrit/kit';
import { useSanskritVoice } from '../../../src/components/sanskrit/useSanskritVoice';
import { STATES, TEMPLE_ART } from '../../../src/data/mandir';
import { makeMandirQuiz } from '../../../src/data/mandir/quiz';
import { soundEffects } from '../../../src/services/soundEffects';
import { cloudColors, cloudShadow } from '../../../src/theme/cloudTheme';
import { useSafeRouter } from '../../../src/utils/navigationHelper';

const HEARTS = 3;

export default function MandirQuiz() {
  const router = useSafeRouter();
  const { tr, n } = useSanskritLang();
  const voice = useSanskritVoice();
  const { coins, finishQuiz } = useMandirProgress();
  const { popup, celebrate } = useCelebration();
  const [round, setRound] = useState(() => makeMandirQuiz());
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const q = round[at];
  const right = picked === q.answer;
  const answered = at + (picked === null ? 0 : 1);
  const hearts = Math.max(0, HEARTS - (answered - score));
  const ask = tr({ gu: 'આ મંદિર ક્યાં છે?', hi: 'यह मंदिर कहाँ है?', en: 'Where is this temple?' });

  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.answer) {
      soundEffects.playCorrectSound();
      setScore(score + 1);
    } else soundEffects.playWrongSound();
  };
  const restart = () => {
    setRound(makeMandirQuiz());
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
    const passed = hearts > 0;
    const paid = passed && (await finishQuiz());
    celebrate({
      paid,
      art: 'trophy',
      title: passed ? undefined : tr({ gu: 'સરસ પ્રયત્ન!', hi: 'अच्छी कोशिश!', en: 'Good try!' }),
      subtitle: tr({ gu: `${round.length} માંથી ${score} સાચા`, hi: `${round.length} में से ${score} सही`, en: `${score} of ${round.length} correct` }),
      primary: { label: tr({ gu: 'પૂરું', hi: 'पूरा', en: 'Done' }), onPress: () => (router.canGoBack() ? router.back() : router.replace('/sanskrit/mandir')) },
      secondary: { label: tr({ gu: 'ફરી રમો', hi: 'फिर खेलो', en: 'Again' }), onPress: restart },
    });
  };

  return (
    <SanskritScreen
      close
      title=""
      backTo="/sanskrit/mandir"
      scrollKey={at}
      heading={
        <HudPill style={styles.hearts} accessibilityLabel={`${n(hearts)}/${n(HEARTS)}`}>
          {Array.from({ length: HEARTS }, (_, i) => (
            <CloudIcon key={i} name="heart" size={20} color={i < hearts ? cloudColors.heart : '#E3E0F7'} />
          ))}
        </HudPill>
      }
      right={<StatPill value={n(coins)} />}
      footer={
        <>
          {picked !== null ? (
            <View style={[styles.feedback, { backgroundColor: right ? cloudColors.successTint : cloudColors.sun }]}>
              <CloudIcon name={right ? 'star' : 'info'} size={26} color={right ? cloudColors.gold : cloudColors.goldInk} />
              <CloudText variant="bodyStrong" weight="bold" color={right ? '#1E7F55' : cloudColors.navy} style={styles.grow} accessibilityLiveRegion="polite">
                {`${right ? tr({ gu: 'વાહ, સાચું!', hi: 'वाह, सही!', en: 'Wow, correct!' }) : tr({ gu: 'લીલો નકશો સાચો છે.', hi: 'हरा नक्शा सही है।', en: 'The green map is right.' })} ${tr(q.temple.place)}`}
              </CloudText>
            </View>
          ) : null}
          <PeachButton fullWidth disabled={picked === null} trailingIcon="arrowRight" label={tr({ gu: 'આગળ', hi: 'आगे', en: 'Next' })} onPress={next} />
        </>
      }
    >
      <GlassCard padding={14} radius={24} style={styles.ask}>
        <View style={styles.grow}>
          <CloudText variant="small">
            {tr({ gu: `મંદિર ક્વિઝ · ${at + 1}/${round.length}`, hi: `मंदिर क्विज़ · ${at + 1}/${round.length}`, en: `Temple quiz · ${at + 1}/${round.length}` })}
          </CloudText>
          <CloudText variant="title">{ask}</CloudText>
        </View>
        <ListenButton voice={voice} lines={[tr(q.temple.name), ask]} label={tr({ gu: 'પ્રશ્ન સાંભળો', hi: 'प्रश्न सुनो', en: 'Hear the question' })} />
      </GlassCard>
      <Steps states={round.map((_, i) => (i < at ? 'done' : i === at ? 'now' : 'todo'))} />
      <GlassCard tint="lav" padding={0} radius={30} style={styles.picture}>
        <Pic source={TEMPLE_ART[q.temple.id]} size={136} />
        <View style={styles.name}>
          <CloudText variant="bodyStrong" weight="bold">
            {tr(q.temple.name)}
          </CloudText>
        </View>
      </GlassCard>
      <View style={styles.grid}>
        {q.options.map((id, i) => {
          const good = picked !== null && i === q.answer;
          const bad = picked === i && !good;
          const state = STATES[id];
          return (
            <CloudPressable
              key={id}
              onPress={() => choose(i)}
              disabled={picked !== null}
              containerStyle={styles.cell}
              accessibilityRole="button"
              accessibilityLabel={tr(state.name)}
              accessibilityState={{ selected: picked === i, disabled: picked !== null }}
              style={[styles.option, good && styles.good, bad && styles.bad]}
            >
              <IndiaMini lat={state.lat} lon={state.lon} height={74} />
              <CloudText variant="h3" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.full}>
                {tr(state.name)}
              </CloudText>
              {good ? <DoneBadge size={30} /> : null}
            </CloudPressable>
          );
        })}
      </View>
      {popup}
    </SanskritScreen>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  full: { width: '100%' },
  hearts: { alignSelf: 'center' },
  feedback: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10 },
  ask: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  picture: { alignItems: 'center', overflow: 'hidden' },
  name: { position: 'absolute', left: 12, bottom: 12, maxWidth: '45%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: 'rgba(255,255,255,0.92)', ...cloudShadow.chip },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  cell: { width: '48.2%' },
  option: { borderRadius: 26, paddingHorizontal: 6, paddingTop: 6, paddingBottom: 6, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.88)', borderWidth: 2.5, borderColor: cloudColors.white, ...cloudShadow.small },
  good: { borderColor: cloudColors.success, backgroundColor: cloudColors.successTint },
  bad: { borderColor: cloudColors.heart, backgroundColor: cloudColors.errorTint },
});
