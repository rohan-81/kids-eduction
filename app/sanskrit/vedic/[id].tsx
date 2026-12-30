import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { CloudIcon, CloudPressable, CloudText, GlassCard, PeachButton, RoundButton } from '../../../src/components/cloud';
import { Deva, SanskritScreen, Steps, useCelebration, useSanskritLang, keyedBy } from '../../../src/components/sanskrit/kit';
import { useSanskritProgress } from '../../../src/components/sanskrit/useSanskritProgress';
import { useSanskritVoice } from '../../../src/components/sanskrit/useSanskritVoice';
import { getVedicLesson, makeVedicPractice, solveVedic, type VedicSum, type VedicWorked } from '../../../src/data/sanskrit';
import { soundEffects } from '../../../src/services/soundEffects';
import { cloudColors, cloudShadow } from '../../../src/theme/cloudTheme';
import { useSafeRouter } from '../../../src/utils/navigationHelper';

const COUNT = 5;
const PASS = 3;
const PART_COLORS = ['#C2571A', '#5B57D6', '#1E7F55'];

/** Steps of one sum and the pieces joined into the answer. */
const Working: React.FC<{ sum: VedicWorked }> = ({ sum }) => {
  const { tr, n } = useSanskritLang();
  return (
    <>
      {sum.steps.map((s, i) => (
        <View key={s.calc} style={styles.step}>
          <View style={styles.num}>
            <CloudText variant="number" color={cloudColors.white}>
              {n(i + 1)}
            </CloudText>
          </View>
          <CloudText variant="bodyStrong" style={styles.grow}>
            {tr(s.text)}
          </CloudText>
          <View style={styles.calc}>
            <CloudText variant="number" color={PART_COLORS[sum.steps.length === 3 ? 2 - i : i]}>
              {n(s.calc)}
            </CloudText>
          </View>
        </View>
      ))}
      <View style={styles.join}>
        <CloudText variant="bodyStrong">{tr({ gu: 'જોડો', hi: 'जोड़ो', en: 'Join' })}</CloudText>
        <View style={styles.parts}>
          {sum.parts.map((p, i) => (
            <CloudText key={i} variant="h1" color={PART_COLORS[i]}>
              {n(p)}
            </CloudText>
          ))}
        </View>
        <CloudText variant="h1">{n(`= ${sum.answer}`)}</CloudText>
        <CloudIcon name="check" size={26} color={cloudColors.success} strokeWidth={3} />
      </View>
    </>
  );
};

function VedicLessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useSafeRouter();
  const { tr, n } = useSanskritLang();
  const voice = useSanskritVoice();
  const { finish } = useSanskritProgress();
  const { popup, celebrate } = useCelebration();
  const [sums, setSums] = useState<VedicSum[]>([]);
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);
  const lesson = getVedicLesson(id);
  if (!lesson) return <Redirect href="/sanskrit/vedic" />;

  const example = solveVedic(lesson.id, lesson.example[0], lesson.example[1]);
  const sum = sums[at];
  const start = () => {
    voice.stop();
    setSums(makeVedicPractice(lesson.id, COUNT));
    setAt(0);
    setPicked(null);
    setChecked(false);
    setResults([]);
  };
  const next = async () => {
    if (!sum) return start();
    if (!checked) {
      const right = picked === sum.answer;
      if (right) soundEffects.playCorrectSound();
      else soundEffects.playWrongSound();
      setChecked(true);
      setResults([...results, right]);
      return;
    }
    if (at < sums.length - 1) {
      setAt(at + 1);
      setPicked(null);
      setChecked(false);
      return;
    }
    const score = results.filter(Boolean).length;
    const passed = score >= PASS;
    const paid = passed && (await finish(`vedic:${lesson.id}`));
    celebrate({
      paid,
      art: 'numbers',
      title: passed ? undefined : tr({ gu: 'સરસ પ્રયત્ન!', hi: 'अच्छी कोशिश!', en: 'Good try!' }),
      subtitle: tr({ gu: `${COUNT} માંથી ${score} સાચા`, hi: `${COUNT} में से ${score} सही`, en: `${score} of ${COUNT} correct` }),
      primary: { label: tr({ gu: 'પૂરું', hi: 'पूरा', en: 'Done' }), onPress: () => (router.canGoBack() ? router.back() : router.replace('/sanskrit/vedic')) },
      secondary: { label: tr({ gu: 'ફરી રમો', hi: 'फिर खेलो', en: 'Again' }), onPress: start },
    });
  };
  const right = sum && picked === sum.answer;

  return (
    <SanskritScreen
      close
      title={tr(lesson.title)}
      sub={sum ? tr({ gu: `પ્રશ્ન ${at + 1} / ${sums.length}`, hi: `प्रश्न ${at + 1} / ${sums.length}`, en: `Question ${at + 1} of ${sums.length}` }) : tr({ gu: 'ઉદાહરણ', hi: 'उदाहरण', en: 'Example' })}
      backTo="/sanskrit/vedic"
      scrollKey={sum ? at : 'example'}
      footer={
        <PeachButton
          fullWidth
          disabled={!!sum && picked === null}
          trailingIcon={sum && !checked ? 'check' : 'arrowRight'}
          onPress={next}
          label={!sum ? tr({ gu: 'હવે તમે કરો', hi: 'अब तुम करो', en: 'Now you try' }) : checked ? tr({ gu: 'આગળ', hi: 'आगे', en: 'Next' }) : tr({ gu: 'તપાસો', hi: 'जाँचो', en: 'Check' })}
        />
      }
    >
      {sum ? <Steps states={sums.map((_, i) => (i < at || (i === at && checked) ? 'done' : i === at ? 'now' : 'todo'))} /> : null}
      <View style={styles.sutra}>
        <View style={styles.grow}>
          <Deva size={24} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {lesson.sutra}
          </Deva>
          <CloudText variant="body" align="center">
            {`${tr({ gu: 'અર્થ', hi: 'अर्थ', en: 'Meaning' })}: ${tr(lesson.meaning)}`}
          </CloudText>
        </View>
        <RoundButton tone="white" icon="volume" onPress={() => voice.say([lesson.sutra])} accessibilityLabel={tr({ gu: 'સૂત્ર સાંભળો', hi: 'सूत्र सुनो', en: 'Hear the sutra' })} />
      </View>
      {!sum ? (
        <GlassCard padding={16} style={styles.card}>
          <CloudText variant="h1" align="center">
            {n(example.question)}
          </CloudText>
          <Working sum={example} />
        </GlassCard>
      ) : (
        <>
          <GlassCard tint="sun" padding={16} style={styles.card}>
            <CloudText variant="h1" align="center">
              {n(`${sum.question} = ?`)}
            </CloudText>
            <View style={styles.options}>
              {sum.options.map((o) => {
                const good = checked && o === sum.answer;
                const bad = checked && o === picked && !good;
                return (
                  <CloudPressable
                    key={o}
                    disabled={checked}
                    onPress={() => setPicked(o)}
                    accessibilityRole="radio"
                    accessibilityLabel={n(o)}
                    accessibilityState={{ checked: picked === o, disabled: checked }}
                    containerStyle={styles.grow}
                    style={[styles.option, picked === o && styles.picked, good && styles.good, bad && styles.bad]}
                  >
                    <CloudText variant="h2" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.optionText}>
                      {n(o)}
                    </CloudText>
                  </CloudPressable>
                );
              })}
            </View>
          </GlassCard>
          {checked ? (
            <GlassCard padding={16} style={styles.card}>
              <CloudText variant="title" color={right ? '#1E7F55' : cloudColors.goldInk} accessibilityLiveRegion="polite">
                {right ? tr({ gu: 'સાચું! જુઓ કેવી રીતે:', hi: 'सही! देखो कैसे:', en: 'Correct! Here is how:' }) : tr({ gu: 'ચાલો સાથે ગણીએ:', hi: 'चलो साथ गिनें:', en: 'Let us work it out:' })}
              </CloudText>
              <Working sum={sum} />
            </GlassCard>
          ) : null}
        </>
      )}
      {popup}
    </SanskritScreen>
  );
}

export default keyedBy('id', VedicLessonScreen);

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  sutra: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  card: { gap: 12 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  num: { width: 30, height: 30, borderRadius: 15, backgroundColor: cloudColors.navy, alignItems: 'center', justifyContent: 'center' },
  calc: { backgroundColor: '#F1EFFF', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  join: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: cloudColors.successTint, borderRadius: 20, padding: 12 },
  parts: { flexDirection: 'row', gap: 2 },
  options: { flexDirection: 'row', gap: 10 },
  option: { minHeight: 58, borderRadius: 20, backgroundColor: cloudColors.white, borderWidth: 2.5, borderColor: cloudColors.white, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, ...cloudShadow.small },
  optionText: { width: '100%' },
  picked: { borderColor: cloudColors.indigo },
  good: { borderColor: cloudColors.success, backgroundColor: cloudColors.successTint },
  bad: { borderColor: cloudColors.heart, backgroundColor: cloudColors.errorTint },
});
