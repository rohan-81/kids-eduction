import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CloudIcon, CloudText, GlassCard, IndigoBanner, RoundButton } from '../../src/components/cloud';
import { Deva, SanskritScreen, VoiceNote, useCelebration, usePlayerSizes, useSanskritLang } from '../../src/components/sanskrit/kit';
import { useSanskritProgress } from '../../src/components/sanskrit/useSanskritProgress';
import { useSanskritVoice } from '../../src/components/sanskrit/useSanskritVoice';
import { SHLOKAS, subhashitaIndexForDay } from '../../src/data/sanskrit';
import { soundEffects } from '../../src/services/soundEffects';
import { cloudColors } from '../../src/theme/cloudTheme';
import { pronunciation } from '../../src/utils/sanskritText';

const TIMES = 3;
const WEEKDAYS = { gu: ['સો', 'મં', 'બુ', 'ગુ', 'શુ', 'શ', 'ર'], hi: ['सो', 'मं', 'बु', 'गु', 'शु', 'श', 'र'], en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'] };

/** Listen, say it aloud, then confirm yourself. Nothing is recorded or scored. */
export default function Recite() {
  const { language, tr } = useSanskritLang();
  const voice = useSanskritVoice();
  const sizes = usePlayerSizes();
  const { streak, week, practisedToday } = useSanskritProgress();
  const { popup, celebrate } = useCelebration();
  const [index, setIndex] = useState(() => subhashitaIndexForDay() % SHLOKAS.length);
  const [stage, setStage] = useState<'listen' | 'say'>('listen');
  const [said, setSaid] = useState(0);
  const shlok = SHLOKAS[index];

  const listen = () => {
    if (voice.playing) {
      voice.stop();
      return;
    }
    // With the sound off the child can still read the verse aloud.
    if (!voice.say(shlok.lines, { onDone: () => setStage('say') })) setStage('say');
  };
  const nextVerse = () => {
    voice.stop();
    setIndex((index + 1) % SHLOKAS.length);
    setStage('listen');
    setSaid(0);
  };
  const confirm = async () => {
    voice.stop();
    soundEffects.playCorrectSound();
    const count = said + 1;
    setSaid(count);
    if (count < TIMES) {
      setStage('listen');
      return;
    }
    const paid = await practisedToday();
    celebrate({
      paid,
      art: shlok.art,
      subtitle: tr({ gu: 'તમે શ્લોક 3 વાર બોલ્યા!', hi: 'तुमने श्लोक 3 बार बोला!', en: 'You said the shlok 3 times!' }),
      primary: { label: tr({ gu: 'આગળનો', hi: 'अगला', en: 'Next' }), onPress: nextVerse },
    });
  };
  const full = said >= TIMES;
  const saying = stage === 'say' && !full;

  return (
    <SanskritScreen
      title={tr({ gu: 'આવૃત્તિ', hi: 'आवृत्ति', en: 'Recite' })}
      sub={tr({ gu: 'સાંભળો, પછી મોટેથી બોલો', hi: 'सुनो, फिर ज़ोर से बोलो', en: 'Listen, then say it aloud' })}
      footer={
        <>
          <VoiceNote muted={voice.muted} failed={voice.failed} />
          <View style={styles.controls}>
            <View style={styles.control}>
              <RoundButton tone="white" size={sizes.side} icon={voice.playing && saying ? 'pause' : 'volume'} onPress={listen} accessibilityLabel={tr({ gu: 'ફરી સાંભળો', hi: 'फिर सुनो', en: 'Hear again' })} />
              <CloudText variant="small" weight="bold" color={cloudColors.navy} align="center">
                {tr({ gu: 'ફરી સાંભળો', hi: 'फिर सुनो', en: 'Hear again' })}
              </CloudText>
            </View>
            <View style={styles.control}>
              <RoundButton
                tone="peach"
                size={sizes.main}
                icon={full ? 'arrowRight' : saying ? 'check' : voice.playing ? 'pause' : 'play'}
                onPress={full ? nextVerse : saying ? confirm : listen}
                accessibilityLabel={full ? tr({ gu: 'આગળનો શ્લોક', hi: 'अगला श्लोक', en: 'Next shlok' }) : saying ? tr({ gu: 'મેં બોલ્યું!', hi: 'मैंने बोला!', en: 'I said it!' }) : tr({ gu: 'સાંભળો', hi: 'सुनो', en: 'Listen' })}
              />
              <CloudText variant="bodyStrong" weight="bold" align="center">
                {full ? tr({ gu: 'આગળ', hi: 'आगे', en: 'Next' }) : saying ? tr({ gu: 'મેં બોલ્યું!', hi: 'मैंने बोला!', en: 'I said it!' }) : tr({ gu: 'સાંભળો', hi: 'सुनो', en: 'Listen' })}
              </CloudText>
            </View>
            <View style={styles.control}>
              <RoundButton tone="white" size={sizes.side} icon="arrowRight" onPress={nextVerse} accessibilityLabel={tr({ gu: 'બીજો શ્લોક', hi: 'दूसरा श्लोक', en: 'Another shlok' })} />
              <CloudText variant="small" weight="bold" color={cloudColors.navy} align="center">
                {tr({ gu: 'બીજો શ્લોક', hi: 'दूसरा श्लोक', en: 'Another' })}
              </CloudText>
            </View>
          </View>
        </>
      }
    >
      <IndigoBanner
        title={streak === 1 ? tr({ gu: '1 દિવસ થયો!', hi: '1 दिन हुआ!', en: '1 day so far!' }) : streak ? tr({ gu: `${streak} દિવસથી રોજ!`, hi: `${streak} दिन से रोज़!`, en: `${streak} days in a row!` }) : tr({ gu: 'આજથી શરૂ કરીએ!', hi: 'आज से शुरू करें!', en: 'Let us start today!' })}
      >
        <View style={styles.week}>
          {week.map((d, i) => (
            <View key={i} style={styles.day}>
              <View style={[styles.dayDot, d.done && styles.dayDone, d.today && !d.done && styles.dayToday]}>
                {d.done ? <CloudIcon name="check" size={16} color={cloudColors.navy} strokeWidth={3} /> : null}
              </View>
              <CloudText variant="small" color={cloudColors.white} align="center">
                {WEEKDAYS[language][i]}
              </CloudText>
            </View>
          ))}
        </View>
      </IndigoBanner>
      <GlassCard padding={12} style={styles.card}>
        <CloudText variant="small" weight="bold" color={cloudColors.indigoBottom} align="center">
          {tr(shlok.title)}
        </CloudText>
        {shlok.lines.map((line, i) => {
          const sound = pronunciation(line, language);
          return (
            <View key={line} style={[styles.line, voice.at === i && styles.on]}>
              <Deva size={21} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
                {line}
              </Deva>
              {sound ? (
                <CloudText variant="small" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {sound}
                </CloudText>
              ) : null}
            </View>
          );
        })}
      </GlassCard>
      <GlassCard padding={12} radius={22} style={styles.stars}>
        <View style={styles.starRow}>
          {Array.from({ length: TIMES }, (_, i) => (
            <CloudIcon key={i} name="star" size={30} color={i < said ? cloudColors.gold : cloudColors.track} />
          ))}
        </View>
        <CloudText variant="bodyStrong" style={styles.grow} accessibilityLiveRegion="polite">
          {full
            ? tr({ gu: 'સરસ! આ શ્લોક પૂરો થયો.', hi: 'बहुत बढ़िया! यह श्लोक पूरा हुआ।', en: 'Great! This shlok is done.' })
            : saying
              ? tr({ gu: 'હવે મોટેથી બોલો, પછી ✓ દબાવો.', hi: 'अब ज़ोर से बोलो, फिर ✓ दबाओ।', en: 'Now say it aloud, then press ✓.' })
              : tr({ gu: `${TIMES - said} વાર સાંભળો અને બોલો.`, hi: `${TIMES - said} बार सुनो और बोलो।`, en: `Listen and say it: ${TIMES - said} to go.` })}
        </CloudText>
      </GlassCard>
      {popup}
    </SanskritScreen>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  day: { alignItems: 'center', gap: 2, minWidth: 34 },
  dayDot: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' },
  dayDone: { backgroundColor: cloudColors.peach },
  dayToday: { borderWidth: 2, borderColor: cloudColors.white },
  card: { gap: 2 },
  line: { borderRadius: 14, paddingHorizontal: 6, paddingVertical: 2 },
  on: { backgroundColor: cloudColors.peachHighlight },
  stars: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  starRow: { flexDirection: 'row', gap: 4 },
  controls: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around' },
  control: { alignItems: 'center', gap: 4, minWidth: 96 },
});
