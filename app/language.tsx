import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../src/theme/colors';
import { spacing, radii, shadows } from '../src/theme/spacing';
import { webStyle } from '../src/utils/webStyle';
import { useApp } from '../src/context/AppContext';
import { AppLanguage } from '../src/types';
import { Header } from '../src/components/Header';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { Glyph } from '../src/components/fun/KidIcons';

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
      bgColor: colors.mint,
    },
    {
      code: 'en',
      native: 'English',
      english: 'English (US/UK)',
      scriptSample: 'A, B, C, D, E, F',
      bgColor: colors.skyBlue,
    },
    {
      code: 'hi',
      native: 'हिन्दी',
      english: 'Hindi',
      scriptSample: 'अ, आ, इ, क, ख, ग',
      bgColor: colors.peach,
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
        <Text style={styles.introText}>
          {language === 'gu'
            ? 'તમારી મનપસંદ શીખવાની ભાષા પસંદ કરો. તમામ પાઠ, શબ્દો અને અવાજો તરત જ અપડેટ થશે.'
            : language === 'hi'
            ? 'अपनी पसंदीदा सीखने की भाषा चुनें। सभी पाठ, शब्द और आवाज़ें तुरंत अपडेट हो जाएंगी।'
            : 'Select your preferred learning language. All lessons, words, and voices will update instantly.'}
        </Text>

        <View style={styles.list}>
          {options.map((item) => {
            const isSelected = language === item.code;
            return (
              <TouchableOpacity
                key={item.code}
                onPress={() => handleSelect(item.code)}
                activeOpacity={0.8}
                style={[
                  styles.card,
                  { backgroundColor: LANG_CLAY[item.code].c, borderColor: LANG_CLAY[item.code].hi, borderBottomColor: LANG_CLAY[item.code].d },
                  isSelected && styles.selectedBorder,
                ]}
              >
                <View style={styles.letterBubble}>
                  <Text style={[styles.letterText, { color: LANG_CLAY[item.code].d }]}>{item.scriptSample.charAt(0)}</Text>
                </View>
                <View style={styles.textCol}>
                  <Text style={[styles.nativeTitle, { color: LANG_CLAY[item.code].ink }]}>{item.native}</Text>
                  <Text style={[styles.englishTitle, { color: LANG_CLAY[item.code].ink }]}>{item.english}</Text>
                  <Text style={[styles.sampleScript, { color: LANG_CLAY[item.code].ink }]}>{item.scriptSample}</Text>
                </View>

                <View
                  style={[
                    styles.radioCircle,
                    isSelected && { backgroundColor: '#7FD86C', borderColor: '#FFFFFF', borderBottomColor: '#46A835' },
                  ]}
                >
                  {isSelected && <Glyph name="check" size={17} color={'#FFFFFF'} strokeWidth={3} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </SafeAreaView>
  );
}

/** Each language gets its own clay colour. */
const LANG_CLAY: Record<string, { c: string; hi: string; d: string; ink: string }> = {
  gu: { c: '#FFB547', hi: '#FFCE85', d: '#D98318', ink: '#6B3300' },
  en: { c: '#5CC6FF', hi: '#8ED7FF', d: '#2D93D6', ink: '#0B4A75' },
  hi: { c: '#FF8DB0', hi: '#FFB1C9', d: '#D95C86', ink: '#7A1840' },
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    padding: spacing.xl,
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
  },
  introText: { fontSize: 16, color: '#5F5A8E', marginBottom: 20, lineHeight: 23, fontWeight: '700' },
  list: {
    gap: spacing.lg,
  },
  card: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: 28, borderTopWidth: 2, borderLeftWidth: 1.5, borderRightWidth: 1, minHeight: 104, borderBottomWidth: 8, ...webStyle({ boxShadow: 'inset 2px 3px 0 rgba(255,255,255,0.35), 4px 14px 16px rgba(50,35,90,0.15)' }) },
  selectedBorder: { borderWidth: 3, borderTopWidth: 3, borderColor: '#FFFFFF' },
  textCol: {
    flex: 1,
  },
  nativeTitle: { fontSize: 24, fontWeight: '900' },
  englishTitle: { fontSize: 15, marginTop: 2, fontWeight: '800' },
  sampleScript: { fontSize: 15, fontWeight: '900', marginTop: 4, opacity: 0.85 },
  radioCircle: { width: 38, height: 38, borderRadius: 19, borderWidth: 3, borderColor: '#FFFFFF', backgroundColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center', marginLeft: 12, borderBottomWidth: 5, borderBottomColor: 'rgba(0,0,0,0.12)' },
  radioCheck: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  letterBubble: { width: 62, height: 62, borderRadius: 31, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginRight: 14, borderBottomWidth: 5, borderBottomColor: 'rgba(0,0,0,0.12)' },
  letterText: { fontSize: 30, fontWeight: '900' },
});
