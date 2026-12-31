import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { CloudIcon, CloudPressable, CloudText, GhostButton, GlassCard, NavyButton, PeachButton, RoundButton } from '../../../src/components/cloud';
import { Art, Deva, Labelled, SanskritScreen, VoiceNote, useCelebration, useSanskritLang, keyedBy } from '../../../src/components/sanskrit/kit';
import { useSanskritProgress } from '../../../src/components/sanskrit/useSanskritProgress';
import { useSanskritVoice } from '../../../src/components/sanskrit/useSanskritVoice';
import { GITA_LESSONS } from '../../../src/data/sanskrit';
import { cloudColors, cloudShadow } from '../../../src/theme/cloudTheme';
import { useSafeRouter } from '../../../src/utils/navigationHelper';
import { pronunciation } from '../../../src/utils/sanskritText';

function GitaLessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useSafeRouter();
  const { language, tr } = useSanskritLang();
  const voice = useSanskritVoice();
  const { finish } = useSanskritProgress();
  const { popup, celebrate } = useCelebration();
  const [verseOn, setVerseOn] = useState(false);
  const [action, setAction] = useState<number | null>(null);
  const index = GITA_LESSONS.findIndex((l) => l.id === id);
  const l = GITA_LESSONS[index];
  if (!l) return <Redirect href="/sanskrit/gita" />;
  const next = GITA_LESSONS[(index + 1) % GITA_LESSONS.length];
  const verseAt = verseOn ? voice.at : null;

  const promise = async () => {
    voice.stop();
    const paid = await finish(`gita:${l.id}`);
    celebrate({
      paid,
      art: l.art,
      subtitle: action === null ? '' : tr(l.actions[action]),
      primary: { label: tr({ gu: 'આગળની શીખ', hi: 'अगली सीख', en: 'Next' }), onPress: () => router.replace(`/sanskrit/gita/${next.id}`) },
      secondary: { label: tr({ gu: 'ફરી વાંચો', hi: 'फिर पढ़ो', en: 'Read again' }), onPress: () => undefined },
    });
  };

  return (
    <SanskritScreen
      close
      title={tr(l.theme)}
      sub={tr({ gu: `ગીતા · અધ્યાય ${l.chapter}, શ્લોક ${l.verse}`, hi: `गीता · अध्याय ${l.chapter}, श्लोक ${l.verse}`, en: `Gita · chapter ${l.chapter}, verse ${l.verse}` })}
      backTo="/sanskrit/gita"
      footer={
        <PeachButton
          fullWidth
          disabled={action === null}
          trailingIcon="check"
          onPress={promise}
          label={action === null ? tr({ gu: 'નીચેથી એક કામ પસંદ કરો', hi: 'नीचे से एक काम चुनो', en: 'Choose one thing to do' }) : tr({ gu: 'હું આ કરીશ!', hi: 'यह ज़रूर करना है!', en: 'I will do this!' })}
        />
      }
    >
      <GlassCard padding={12} style={styles.card}>
        {l.lines.map((line, i) => {
          const sound = pronunciation(line, language);
          return (
            <View key={line} style={[styles.line, verseAt === i && styles.on]}>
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
        <View style={styles.buttons}>
          <View style={styles.grow}>
            <NavyButton
              size="sm"
              fullWidth
              icon={verseAt !== null ? 'pause' : 'volume'}
              label={verseAt !== null ? tr({ gu: 'થોભો', hi: 'रुको', en: 'Stop' }) : tr({ gu: 'સાંભળો', hi: 'सुनो', en: 'Listen' })}
              onPress={() => {
                if (verseAt !== null) voice.stop();
                else {
                  setVerseOn(true);
                  voice.say(l.lines);
                }
              }}
            />
          </View>
          <View style={styles.grow}>
            <GhostButton size="sm" fullWidth label={tr({ gu: 'શબ્દે શબ્દે અર્થ', hi: 'शब्द-शब्द अर्थ', en: 'Word by word' })} onPress={() => router.push(`/sanskrit/gita/words?id=${l.id}`)} />
          </View>
        </View>
        <VoiceNote muted={voice.muted} failed={voice.failed} />
      </GlassCard>
      <GlassCard tint="lav" padding={14} radius={22} style={styles.row}>
        <View style={styles.grow}>
          <Labelled label={tr({ gu: 'સરળ અર્થ', hi: 'सरल अर्थ', en: 'Simple meaning' })}>{tr(l.meaning)}</Labelled>
        </View>
        <RoundButton
          tone="white"
          icon="volume"
          accessibilityLabel={tr({ gu: 'અર્થ સાંભળો', hi: 'अर्थ सुनो', en: 'Hear the meaning' })}
          onPress={() => {
            setVerseOn(false);
            voice.say([l.meaning[language]], { lang: language });
          }}
        />
      </GlassCard>
      <GlassCard tint="sun" padding={14} radius={22} style={styles.row}>
        <Art art={l.storyArt} size={68} />
        <View style={styles.grow}>
          <Labelled label={tr({ gu: 'નાની વાર્તા', hi: 'छोटी कहानी', en: 'A little story' })} color={cloudColors.goldInk}>
            {tr(l.story)}
          </Labelled>
        </View>
      </GlassCard>
      <GlassCard tint="mint" padding={14} radius={22} style={styles.today}>
        <CloudText variant="title">{tr({ gu: 'આજે હું શું કરીશ?', hi: 'आज क्या करना है?', en: 'What will I do today?' })}</CloudText>
        <View style={styles.buttons}>
          {l.actions.map((a, i) => (
            <CloudPressable key={a.en} containerStyle={styles.grow} style={[styles.action, action === i && styles.actionOn]} onPress={() => setAction(i)} accessibilityRole="radio" accessibilityLabel={tr(a)} accessibilityState={{ checked: action === i }}>
              {action === i ? <CloudIcon name="check" size={18} color={cloudColors.success} strokeWidth={3} /> : null}
              <CloudText variant="bodyStrong" weight="bold" align="center" numberOfLines={2} style={styles.grow}>
                {tr(a)}
              </CloudText>
            </CloudPressable>
          ))}
        </View>
      </GlassCard>
      {popup}
    </SanskritScreen>
  );
}

export default keyedBy('id', GitaLessonScreen);

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  card: { gap: 2 },
  line: { borderRadius: 14, paddingHorizontal: 6, paddingVertical: 1 },
  on: { backgroundColor: cloudColors.peachHighlight },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  today: { gap: 2 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 56, borderRadius: 18, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: cloudColors.white, borderWidth: 2.5, borderColor: cloudColors.white, ...cloudShadow.small },
  actionOn: { borderColor: cloudColors.success },
});
