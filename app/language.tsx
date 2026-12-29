import React from 'react';
import { View, StyleSheet } from 'react-native';
import { ScriptText as Text } from '../src/components/home/ScriptText';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { AppLanguage } from '../src/types';
import { Header } from '../src/components/Header';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { CloudIcon, CloudText, GradientFill } from '../src/components/cloud';
import { cloudColors, cloudFont, cloudShadow, cloudSpace, cloudTints } from '../src/theme/cloudTheme';

export default function LanguageScreen() {
  const router = useRouter();
  const { language, setLanguage, t } = useApp();

  const options: Array<{
    code: AppLanguage;
    native: string;
    english: string;
    scriptSample: string;
    bgColor: string;
  }> = [
    {
      code: 'gu',
      native: 'ગુજરાતી',
      english: 'Gujarati',
      scriptSample: 'અ, આ, ઇ, ક, ખ, ગ',
      bgColor: cloudColors.peachTint,
    },
    {
      code: 'en',
      native: 'English',
      english: 'English (US/UK)',
      scriptSample: 'A, B, C, D, E, F',
      bgColor: cloudColors.blue,
    },
    {
      code: 'hi',
      native: 'हिन्दी',
      english: 'Hindi',
      scriptSample: 'अ, आ, इ, क, ख, ग',
      bgColor: cloudColors.mint,
    },
  ];

  const handleSelect = async (lang: AppLanguage) => {
    await setLanguage(lang);
    setTimeout(() => {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/home');
      }
    }, 200);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="langBgGrad" />
      <Header title={t('parent.language')} showBack={true} showStars={false} backHref="/home" />

      <View style={styles.container}>
        <CloudText variant="body" style={styles.introText}>
          {language === 'gu'
            ? 'તમારી મનપસંદ શીખવાની ભાષા પસંદ કરો. તમામ પાઠ, શબ્દો અને અવાજો તરત જ અપડેટ થશે.'
            : language === 'hi'
            ? 'अपनी पसंदीदा सीखने की भाषा चुनें। सभी पाठ, शब्द और आवाज़ें तुरंत अपडेट हो जाएंगी।'
            : 'Select your preferred learning language. All lessons, words, and voices will update instantly.'}
        </CloudText>

        <View style={styles.list}>
          {options.map((item) => {
            const isSelected = language === item.code;
            return (
              <TouchableOpacity
                key={item.code}
                onPress={() => handleSelect(item.code)}
                activeOpacity={0.8}
                style={[styles.card, isSelected && styles.selectedBorder]}
              >
                <View style={styles.letterBubble}>
                  <GradientFill colors={cloudTints[LANG_TINT[item.code]]} angle={160} radius={22} />
                  <Text style={[styles.letterText, item.code === 'gu' ? cloudFont('extrabold', 'gu') : item.code === 'hi' ? { fontFamily: undefined, ...cloudFont('extrabold', 'hi') } : null]}>{item.scriptSample.charAt(0)}</Text>
                </View>
                <View style={styles.textCol}>
                  <CloudText variant="h2" size={22}>{item.native}</CloudText>
                  <CloudText variant="small" lang="en">{item.english}</CloudText>
                  <CloudText variant="body" size={15} style={styles.sampleScript}>{item.scriptSample}</CloudText>
                </View>

                <View style={[styles.radioCircle, isSelected && styles.radioOn]}>
                  {isSelected && <CloudIcon name="check" size={18} color={cloudColors.white} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </SafeAreaView>
  );
}

/** Each language gets its own pastel letter tile. */
const LANG_TINT = { gu: 'peach', en: 'blue', hi: 'mint' } as const;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    paddingHorizontal: cloudSpace.screen,
    paddingTop: 8,
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
  },
  introText: { marginBottom: 20 },
  list: {
    gap: cloudSpace.card,
  },
  card: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: 28, borderWidth: 2, borderColor: '#FFFFFF', backgroundColor: cloudColors.glassStrong, minHeight: 104, ...cloudShadow.card },
  selectedBorder: { borderColor: cloudColors.indigo, backgroundColor: '#FFFFFF' },
  textCol: {
    flex: 1,
    gap: 1,
  },
  sampleScript: { marginTop: 2 },
  radioCircle: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: cloudColors.toggleOff, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginLeft: 12 },
  radioOn: { backgroundColor: cloudColors.indigo, borderColor: cloudColors.indigo },
  letterBubble: { width: 68, height: 68, borderRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  letterText: { ...cloudFont('extrabold'), fontSize: 32, color: cloudColors.navy },
});
