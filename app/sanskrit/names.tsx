import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CloudEntrance, CloudText, GlassCard, Segmented } from '../../src/components/cloud';
import { Art, Deva, SanskritScreen, tintAt, useSanskritLang } from '../../src/components/sanskrit/kit';
import { NAME_ALPHABET, getCharacter } from '../../src/data/sanskrit';
import { cloudColors, cloudShadow } from '../../src/theme/cloudTheme';
import { useSafeRouter } from '../../src/utils/navigationHelper';

export default function NameAlphabet() {
  const router = useSafeRouter();
  const { language, tr } = useSanskritLang();
  const [script, setScript] = useState<'sa' | 'gu'>('sa');
  const shown = language === 'gu' ? script : 'sa';
  return (
    <SanskritScreen title={tr({ gu: 'નામ કક્કો', hi: 'नाम वर्णमाला', en: 'Name letters' })} sub={tr({ gu: 'દરેક અક્ષર, એક મહાન પાત્ર', hi: 'हर अक्षर, एक महान पात्र', en: 'A great name for every letter' })}>
      {language === 'gu' ? (
        <Segmented
          selected={shown}
          onSelect={setScript}
          items={[
            { key: 'sa', label: 'संस्कृत' },
            { key: 'gu', label: 'ગુજરાતી' },
          ]}
        />
      ) : null}
      <View style={styles.grid}>
        {NAME_ALPHABET[shown].map(([letter, id], i) => {
          const c = getCharacter(id);
          if (!c) return null;
          return (
            <CloudEntrance key={`${shown}-${letter}`} index={Math.min(i, 8)} style={styles.cell}>
              <GlassCard tint={tintAt(i)} padding={6} radius={22} onPress={() => router.push(`/sanskrit/character/${c.id}?letter=${encodeURIComponent(letter)}`)} accessibilityLabel={`${letter}, ${tr(c.name)}`}>
                <View style={styles.art}>
                  <Art art={c.art} size={88} />
                </View>
                <View style={styles.letter}>
                  {shown === 'gu' ? (
                    <CloudText variant="h2" size={20} align="center">
                      {letter}
                    </CloudText>
                  ) : (
                    <Deva size={20} align="center">
                      {letter}
                    </Deva>
                  )}
                </View>
                <View style={styles.name}>
                  {shown === 'gu' ? (
                    <CloudText variant="small" weight="bold" color={cloudColors.navy} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                      {c.name.gu}
                    </CloudText>
                  ) : (
                    <Deva size={14} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                      {c.sa}
                    </Deva>
                  )}
                </View>
              </GlassCard>
            </CloudEntrance>
          );
        })}
      </View>
    </SanskritScreen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  cell: { width: '31.8%' },
  art: { alignItems: 'center', paddingTop: 12 },
  letter: { position: 'absolute', left: 5, top: 5, minWidth: 36, borderRadius: 12, paddingHorizontal: 6, backgroundColor: cloudColors.white, ...cloudShadow.small },
  name: { backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 14, paddingHorizontal: 4, paddingVertical: 3 },
});
