import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CloudEntrance, CloudIcon, CloudText, GhostButton, GlassCard, IndigoBanner } from '../../../src/components/cloud';
import { Art, Deva, SanskritScreen, SectionTitle, tintAt, useSanskritLang } from '../../../src/components/sanskrit/kit';
import { useSanskritProgress } from '../../../src/components/sanskrit/useSanskritProgress';
import { GITA_LESSONS, gitaRef, subhashitaIndexForDay } from '../../../src/data/sanskrit';
import { cloudColors } from '../../../src/theme/cloudTheme';
import { useSafeRouter } from '../../../src/utils/navigationHelper';

export default function GitaHome() {
  const router = useSafeRouter();
  const { tr, n } = useSanskritLang();
  const { done } = useSanskritProgress();
  const today = GITA_LESSONS[subhashitaIndexForDay() % GITA_LESSONS.length];
  const gita = tr({ gu: 'ગીતા', hi: 'गीता', en: 'Gita' });
  return (
    <SanskritScreen title={tr({ gu: 'ગીતા જ્ઞાન', hi: 'गीता ज्ञान', en: 'Gita wisdom' })} sub={tr({ gu: 'શ્રીકૃષ્ણની શીખ, રોજના જીવન માટે', hi: 'श्रीकृष्ण की सीख, रोज़ के जीवन के लिए', en: 'Krishna’s lessons for every day' })}>
      <IndigoBanner
        tag={`${tr({ gu: 'આજે', hi: 'आज', en: 'Today' })} · ${gita} ${n(gitaRef(today))}`}
        title={tr(today.tagline)}
        art={<Art art="krishna" size={104} />}
        onPress={() => router.push(`/sanskrit/gita/${today.id}`)}
      >
        <Deva size={17} color={cloudColors.white} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {today.lines[0]}
        </Deva>
      </IndigoBanner>
      <SectionTitle>{tr({ gu: 'આજે શું શીખવું છે?', hi: 'आज क्या सीखना है?', en: 'What shall we learn?' })}</SectionTitle>
      <View style={styles.grid}>
        {GITA_LESSONS.map((l, i) => (
          <CloudEntrance key={l.id} index={i} style={i === GITA_LESSONS.length - 1 && GITA_LESSONS.length % 2 ? styles.wide : styles.cell}>
            <GlassCard tint={tintAt(i + 3)} padding={12} radius={24} onPress={() => router.push(`/sanskrit/gita/${l.id}`)} accessibilityLabel={`${tr(l.theme)}. ${tr(l.tagline)}`} style={styles.card}>
              <View style={styles.top}>
                <View style={styles.ref}>
                  <CloudText variant="small" weight="bold" color={cloudColors.indigoBottom}>
                    {`${gita} ${n(gitaRef(l))}`}
                  </CloudText>
                </View>
                {done.includes(`gita:${l.id}`) ? <CloudIcon name="check" size={20} color={cloudColors.success} strokeWidth={3} /> : null}
              </View>
              <View style={styles.art}>
                <Art art={l.art} size={62} />
              </View>
              <CloudText variant="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                {tr(l.theme)}
              </CloudText>
              <CloudText variant="small" numberOfLines={2}>
                {tr(l.tagline)}
              </CloudText>
            </GlassCard>
          </CloudEntrance>
        ))}
      </View>
      <GhostButton fullWidth icon="games" label={tr({ gu: 'ગીતા ક્વિઝ રમો', hi: 'गीता क्विज़ खेलो', en: 'Play the Gita quiz' })} onPress={() => router.push('/sanskrit/quiz?kind=gita')} />
    </SanskritScreen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  cell: { width: '48.4%' },
  wide: { width: '100%' },
  card: { minHeight: 158 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ref: { backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
  art: { alignItems: 'flex-end', marginTop: -4 },
});
