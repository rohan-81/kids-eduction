import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { CloudIcon, CloudText, GlassCard, PeachButton, RoundButton } from '../../../src/components/cloud';
import { Art, Deva, Labelled, SanskritScreen, VoiceNote, tintAt, useSanskritLang, keyedBy } from '../../../src/components/sanskrit/kit';
import { useSanskritProgress } from '../../../src/components/sanskrit/useSanskritProgress';
import { useSanskritVoice } from '../../../src/components/sanskrit/useSanskritVoice';
import { CHARACTERS, SOURCE_LABELS } from '../../../src/data/sanskrit';
import { cloudColors, cloudShadow } from '../../../src/theme/cloudTheme';
import { useSafeRouter } from '../../../src/utils/navigationHelper';

function CharacterDetail() {
  const { id, letter } = useLocalSearchParams<{ id: string; letter?: string }>();
  const router = useSafeRouter();
  const { language, tr } = useSanskritLang();
  const voice = useSanskritVoice();
  const { mark } = useSanskritProgress();
  const index = CHARACTERS.findIndex((c) => c.id === id);
  const c = CHARACTERS[index];
  const known = c?.id;
  useEffect(() => {
    if (known) mark(`char:${known}`);
  }, [known, mark]);
  if (!c) return <Redirect href="/sanskrit/heroes" />;
  const next = CHARACTERS[(index + 1) % CHARACTERS.length];

  return (
    <SanskritScreen
      title={tr(c.name)}
      sub={tr({ gu: `${index + 1} / ${CHARACTERS.length}`, hi: `${index + 1} / ${CHARACTERS.length}`, en: `${index + 1} of ${CHARACTERS.length}` })}
      backTo="/sanskrit/heroes"
      footer={
        <>
          <VoiceNote muted={voice.muted} failed={voice.failed} />
          <View style={styles.footer}>
            <View style={styles.grow}>
              <PeachButton
                fullWidth
                icon={voice.playing ? 'pause' : 'story'}
                label={voice.playing ? tr({ gu: 'થોભો', hi: 'रुको', en: 'Stop' }) : tr({ gu: 'ટૂંકી વાર્તા સાંભળો', hi: 'छोटी कहानी सुनो', en: 'Hear the short story' })}
                onPress={() => {
                  if (voice.playing) voice.stop();
                  else voice.say([c.story[language]], { lang: language });
                }}
              />
            </View>
            <RoundButton icon="arrowRight" onPress={() => router.replace(`/sanskrit/character/${next.id}`)} accessibilityLabel={tr({ gu: 'આગળનું પાત્ર', hi: 'अगला पात्र', en: 'Next person' })} />
          </View>
        </>
      }
    >
      <GlassCard tint={tintAt(index)} padding={0} style={styles.hero}>
        <Art art={c.art} size={214} />
        {letter ? (
          <View style={styles.letter}>
            <CloudText variant="h1" align="center">
              {letter}
            </CloudText>
          </View>
        ) : null}
      </GlassCard>
      <View style={styles.nameRow}>
        <View style={styles.grow}>
          <Deva size={27} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {c.sa}
          </Deva>
          <CloudText variant="small" color={cloudColors.indigoBottom} weight="bold">
            {language === 'hi' ? tr(SOURCE_LABELS[c.source]) : `${tr(c.name)} · ${tr(SOURCE_LABELS[c.source])}`}
          </CloudText>
        </View>
        <RoundButton tone="peach" icon="volume" onPress={() => voice.say([c.sa])} accessibilityLabel={tr({ gu: 'નામ સાંભળો', hi: 'नाम सुनो', en: 'Hear the name' })} />
      </View>
      <CloudText variant="bodyStrong" weight="medium">
        {tr(c.who)}
      </CloudText>
      <GlassCard tint="mint" padding={14} radius={22} style={styles.quality}>
        <View style={styles.qualityIcon}>
          <CloudIcon name="sparkle" size={24} color="#1E7F55" />
        </View>
        <View style={styles.grow}>
          <CloudText variant="small" weight="bold" color="#1E7F55">
            {tr({ gu: 'શીખવા જેવો ગુણ', hi: 'सीखने योग्य गुण', en: 'A quality to learn' })}
          </CloudText>
          <CloudText variant="title">{tr(c.quality)}</CloudText>
        </View>
      </GlassCard>
      <GlassCard tint="sun" padding={14} radius={22}>
        <Labelled label={tr({ gu: 'ટૂંકી વાર્તા', hi: 'छोटी कहानी', en: 'Short story' })} color={cloudColors.goldInk}>
          {tr(c.story)}
        </Labelled>
      </GlassCard>
    </SanskritScreen>
  );
}

export default keyedBy('id', CharacterDetail);

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  hero: { alignItems: 'center', justifyContent: 'flex-end', paddingTop: 10, overflow: 'hidden' },
  letter: { position: 'absolute', left: 12, top: 12, minWidth: 58, borderRadius: 18, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: cloudColors.white, ...cloudShadow.small },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  quality: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qualityIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: cloudColors.white, alignItems: 'center', justifyContent: 'center' },
});
