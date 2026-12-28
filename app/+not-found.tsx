import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useApp } from '../src/context/AppContext';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { colors } from '../src/theme/colors';
import { shadows } from '../src/theme/spacing';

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
        <View style={[styles.card, shadows.card]}>
          <Text style={styles.emoji}>🧭</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
          <TouchableOpacity
            style={styles.button}
            onPress={() => router.replace('/home')}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={btnText}
          >
            <Text style={styles.buttonText}>{btnText}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAF9F6',
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  emoji: {
    fontSize: 56,
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  button: {
    minHeight: 54,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 22,
    backgroundColor: '#7FD86C',
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 5,
    borderBottomColor: '#46A835',
    borderTopWidth: 2,
    borderTopColor: '#A5E496',
  },
  buttonText: {
    color: '#1F5A14',
    fontSize: 17,
    fontWeight: '900',
  },
});

