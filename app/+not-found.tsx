import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useApp } from '../src/context/AppContext';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { CloudEntrance, CloudFloat, CloudText, PeachButton } from '../src/components/cloud';
import { cloudColors, cloudFont, cloudSpace } from '../src/theme/cloudTheme';

export default function NotFoundScreen() {
  const router = useRouter();
  const { language } = useApp();

  const title =
    language === 'gu'
      ? 'અરે! આ પેજ મળ્યું નથી'
      : language === 'hi'
      ? 'अरे! यह पेज नहीं मिला'
      : 'Oops! Page Not Found';

  const subtitle =
    language === 'gu'
      ? 'ચિંતા ન કરો, ચાલો ફરીથી હોમ સ્ક્રીન પર જઈને શીખીએ!'
      : language === 'hi'
      ? 'चिंता मत करो, चलो होम स्क्रीन पर वापस चलें!'
      : "Don't worry, let's head back home and keep learning!";

  const btnText =
    language === 'gu'
      ? 'હોમ પર જાઓ'
      : language === 'hi'
      ? 'होम पर जाएं'
      : 'Go to Home';

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="notFoundGrad" />
      <View style={styles.container}>
        <CloudEntrance style={styles.hero}>
          <View style={styles.digits} accessible={false} importantForAccessibility="no-hide-descendants">
            <CloudText style={[styles.digit, styles.digitSoft]}>4</CloudText>
            <CloudText style={[styles.digit, styles.digitPeach]}>0</CloudText>
            <CloudText style={[styles.digit, styles.digitSoft]}>4</CloudText>
          </View>
          <CloudFloat style={styles.artWrap}>
            <Image source={require('../assets/images/magic/3d_elephant.webp')} contentFit="contain" style={styles.art} />
          </CloudFloat>
          <CloudText variant="h1" align="center" accessibilityRole="header" style={styles.title}>
            {title}
          </CloudText>
          <CloudText variant="body" align="center">
            {subtitle}
          </CloudText>
        </CloudEntrance>
        <PeachButton
          label={btnText}
          icon="home"
          fullWidth
          accessibilityLabel={btnText}
          onPress={() => router.replace('/home')}
          style={styles.button}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: 'transparent' },
  container: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: cloudSpace.screen,
    paddingBottom: 24,
  },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  digits: { flexDirection: 'row', alignItems: 'center', marginBottom: -46 },
  digit: {
    ...cloudFont('extrabold', 'en'),
    fontSize: 132,
    lineHeight: 140,
    letterSpacing: -6,
    textShadowColor: '#FFFFFF',
    textShadowOffset: { width: 0, height: 6 },
    textShadowRadius: 0,
  },
  digitSoft: { color: '#D4D0F7' },
  digitPeach: { color: cloudColors.peachHighlight },
  artWrap: { width: 120, height: 120, marginBottom: 10 },
  art: { width: 120, height: 120 },
  title: { marginBottom: 2 },
  button: { marginTop: 12 },
});
