import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CloudEntrance, CloudPressable, CloudText, GlassCard } from '../../src/components/cloud';
import { Art, Deva, SanskritScreen, SectionTitle, tintAt, useSanskritLang } from '../../src/components/sanskrit/kit';
import { useSanskritProgress } from '../../src/components/sanskrit/useSanskritProgress';
import { CHARACTERS } from '../../src/data/sanskrit';
import { cloudColors, cloudShadow, cloudTints } from '../../src/theme/cloudTheme';
import { useSafeRouter } from '../../src/utils/navigationHelper';

export default function Heroes() {
  const router = useSafeRouter();
  const { language, tr } = useSanskritLang();
  const { done } = useSanskritProgress();
  const met = CHARACTERS.filter((c) => done.includes(`char:${c.id}`)).length;
  return (
    <SanskritScreen title={tr({ gu: 'મહાન પાત્રો', hi: 'महान पात्र', en: 'Great people' })} sub={tr({ gu: `${CHARACTERS.length} માંથી ${met} મળ્યા`, hi: `${CHARACTERS.length} में से ${met} मिले`, en: `Met ${met} of ${CHARACTERS.length}` })}>
      <SectionTitle>{tr({ gu: 'ઋષિમુનિ', hi: 'ऋषि-मुनि', en: 'Sages' })}</SectionTitle>
      <View style={styles.grid}>
        {CHARACTERS.filter((c) => c.group === 'rishi').map((c, i) => (
          <CloudEntrance key={c.id} index={i} style={styles.rishi}>
            <GlassCard tint={tintAt(i)} padding={0} radius={22} onPress={() => router.push(`/sanskrit/character/${c.id}`)} accessibilityLabel={tr(c.name)}>
              <View style={styles.art}>
                <Art art={c.art} size={88} />
              </View>
              <View style={styles.label}>
                <Deva size={15} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {c.sa}
                </Deva>
                {language !== 'hi' ? (
                  <CloudText variant="small" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                    {tr(c.name)}
                  </CloudText>
                ) : null}
              </View>
            </GlassCard>
          </CloudEntrance>
        ))}
        {/* Eight sages: an empty third cell keeps the last row left aligned. */}
        <View style={styles.rishi} />
      </View>
      <SectionTitle>{tr({ gu: 'વીર પાત્રો', hi: 'वीर पात्र', en: 'Heroes' })}</SectionTitle>
      <View style={styles.grid}>
        {CHARACTERS.filter((c) => c.group === 'hero').map((c, i) => (
          <CloudPressable key={c.id} containerStyle={styles.hero} style={styles.heroIn} onPress={() => router.push(`/sanskrit/character/${c.id}`)} accessibilityRole="button" accessibilityLabel={tr(c.name)}>
            <View style={[styles.bubble, { backgroundColor: cloudTints[tintAt(i)][1] }]}>
              <Art art={c.art} size={60} />
            </View>
            <Deva size={14} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.full}>
              {c.sa}
            </Deva>
            {language !== 'hi' ? (
              <CloudText variant="small" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={styles.full}>
                {tr(c.name)}
              </CloudText>
            ) : null}
          </CloudPressable>
        ))}
      </View>
    </SanskritScreen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  rishi: { width: '31.6%' },
  art: { alignItems: 'center', paddingTop: 8 },
  label: { backgroundColor: 'rgba(255,255,255,0.88)', borderBottomLeftRadius: 22, borderBottomRightRadius: 22, paddingHorizontal: 4, paddingVertical: 5 },
  hero: { width: '24%' },
  heroIn: { alignItems: 'center' },
  bubble: { width: 70, height: 70, borderRadius: 35, borderWidth: 2.5, borderColor: cloudColors.white, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', ...cloudShadow.small },
  full: { width: '100%' },
});
