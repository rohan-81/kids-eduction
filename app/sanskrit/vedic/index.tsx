import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CloudText, IndigoBanner } from '../../../src/components/cloud';
import { Art, SanskritScreen, VerseRow, tintAt, useSanskritLang } from '../../../src/components/sanskrit/kit';
import { useSanskritProgress } from '../../../src/components/sanskrit/useSanskritProgress';
import { VEDIC_LESSONS } from '../../../src/data/sanskrit';
import { cloudColors } from '../../../src/theme/cloudTheme';
import { useSafeRouter } from '../../../src/utils/navigationHelper';

const LEVELS = [
  { level: 1, color: '#BFEBD6', name: { gu: 'સહેલું', hi: 'आसान', en: 'Easy' } },
  { level: 2, color: '#FFE08A', name: { gu: 'થોડું વિચારો', hi: 'थोड़ा सोचो', en: 'Think a little' } },
] as const;

export default function VedicHome() {
  const router = useSafeRouter();
  const { tr, n } = useSanskritLang();
  const { done } = useSanskritProgress();
  const total = VEDIC_LESSONS.length;
  const finished = VEDIC_LESSONS.filter((l) => done.includes(`vedic:${l.id}`)).length;
  return (
    <SanskritScreen title={tr({ gu: 'વૈદિક ગણિત', hi: 'वैदिक गणित', en: 'Vedic maths' })} sub={tr({ gu: 'ઝડપી ગણતરીની મજા', hi: 'तेज़ गणना का मज़ा', en: 'Fun with fast sums' })}>
      <IndigoBanner
        tag={tr({ gu: `${total} સૂત્ર`, hi: `${total} सूत्र`, en: `${total} sutras` })}
        title={tr({ gu: 'સૂત્ર શીખો, ઝટપટ ગણો!', hi: 'सूत्र सीखो, झटपट गिनो!', en: 'Learn a sutra, count fast!' })}
        progress={finished / total}
        progressLabel={n(`${finished}/${total}`)}
        art={<Art art="numbers" size={92} />}
      />
      {LEVELS.map(({ level, color, name }) => (
        <React.Fragment key={level}>
          <View style={styles.level}>
            <View style={[styles.tag, { backgroundColor: color }]}>
              <CloudText variant="small" weight="bold" color={cloudColors.navy}>
                {tr({ gu: `સ્તર ${level}`, hi: `स्तर ${level}`, en: `Level ${level}` })}
              </CloudText>
            </View>
            <CloudText variant="bodyStrong" style={styles.grow}>
              {tr(name)}
            </CloudText>
          </View>
          {VEDIC_LESSONS.filter((l) => l.level === level).map((l, i) => (
            <VerseRow key={l.id} badge={n(l.badge)} tint={tintAt(level + i + 1)} sa={l.sutra} title={tr(l.title)} done={done.includes(`vedic:${l.id}`)} onPress={() => router.push(`/sanskrit/vedic/${l.id}`)} />
          ))}
        </React.Fragment>
      ))}
    </SanskritScreen>
  );
}

const styles = StyleSheet.create({
  level: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  tag: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4 },
  grow: { flex: 1 },
});
