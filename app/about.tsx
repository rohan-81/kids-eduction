import React from 'react';
import { View, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { useRouter, Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { Header } from '../src/components/Header';
import { BottomNav } from '../src/components/BottomNav';
import * as Art from '../src/components/art3d/Art3D';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { CloudEntrance, CloudText, GlassCard, PeachButton } from '../src/components/cloud';
import { cloudColors, cloudShadow, cloudSpace } from '../src/theme/cloudTheme';

/** Feature line: 3D art in a white bubble + label. */
const Feature: React.FC<{ art: React.FC<{ size?: number }>; children: React.ReactNode }> = ({ art: ArtIcon, children }) => (
  <View style={styles.featureItem}>
    <View style={styles.featureArt}>
      <ArtIcon size={30} />
    </View>
    <CloudText variant="bodyStrong" weight="bold" size={15} style={styles.featureText}>
      {children}
    </CloudText>
  </View>
);

export default function AboutScreen() {
  const router = useRouter();
  const { language } = useApp();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="aboutBgGrad" />
      <Header
        title={language === 'gu' ? 'એપ વિશે' : language === 'hi' ? 'ऐप के बारे में' : 'About'}
        showBack={true}
        backHref="/home"
      />

      <ScrollView
        contentContainerStyle={[styles.container, isMobile && styles.containerMobile]}
        showsVerticalScrollIndicator={false}
      >
        <CloudEntrance>
        <GlassCard radius={32} padding={22} style={styles.aboutCard}>
          <Image
            source={require('../assets/images/brand/clevo_logo.webp')}
            contentFit="contain"
            style={styles.brandLogo}
            accessibilityLabel="Clevo Kids"
          />
          <View style={styles.versionTag}>
            <CloudText variant="buttonSm" size={15} color={cloudColors.indigo} align="center">
            {language === 'gu' ? 'આવૃત્તિ ૧.૦.૦ • નાના બાળકો માટે' : language === 'hi' ? 'संस्करण १.०.० • छोटे बच्चों के लिए' : 'Version 1.0.0 • Early Childhood Edition'}
            </CloudText>
          </View>

          <CloudText variant="body" align="center" style={styles.aboutText}>
            {language === 'gu'
              ? 'Clevo Kids એ ૨ થી ૮ વર્ષના બાળકો માટે વિશિષ્ટ રીતે રચાયેલ એક રંગીન, સલામત અને આકર્ષક શૈક્ષણિક પ્લેટફોર્મ છે. આ એપમાં પ્રી-સ્કૂલ, ધોરણ ૧-૨ અને ધોરણ ૩-૫ નો વ્યાપક અભ્યાસક્રમ સમાવિષ્ટ છે.'
              : language === 'hi'
              ? 'Clevo Kids २ से ८ वर्ष के बच्चों के लिए विशेष रूप से डिज़ाइन किया गया एक सुरक्षित, रंगीन और आकर्षक शैक्षिक मंच है। इसमें प्री-स्कूल से लेकर कक्षा ५ तक का पाठ्यक्रम शामिल है।'
              : 'Clevo Kids is a child-friendly, interactive learning app designed for ages 2 to 8. Featuring structured curricula for Pre-School Nursery, Class 1-2, and Class 3-5 across multilingual scripts.'}
          </CloudText>

          <View style={styles.featuresList}>
            <Feature art={Art.ShieldArt}>
                {language === 'gu' ? 'બાળકો માટે સુરક્ષિત અને જાહેરાત વિનાનું શિક્ષણ' : language === 'hi' ? 'बच्चों के लिए सुरक्षित और विज्ञापन-मुक्त शिक्षा' : '100% Kid-Safe & Ad-Free Learning'}
            </Feature>
            <Feature art={Art.MegaphoneArt}>
                {language === 'gu' ? 'ગુજરાતી, અંગ્રેજી અને હિન્દીમાં ઑડિયો' : language === 'hi' ? 'गुजराती, अंग्रेज़ी और हिंदी में ऑडियो' : 'Trilingual Audio (Gujarati, English, Hindi)'}
            </Feature>
            <Feature art={Art.PencilArt}>
                {language === 'gu' ? 'છાપી શકાય તેવી A4 લેખન અભ્યાસપત્રિકાઓ' : language === 'hi' ? 'छापने योग्य A4 लेखन अभ्यास पत्रक' : 'Printable A4 Tracing Worksheets'}
            </Feature>
            <Feature art={Art.TrophyArt}>
                {language === 'gu' ? 'પ્રમાણપત્રો અને સિદ્ધિના બૅજ' : language === 'hi' ? 'प्रमाणपत्र और उपलब्धि बैज' : 'Certificates & Milestone Badges'}
            </Feature>
          </View>

          <PeachButton
            label={language === 'gu' ? 'પ્રાઇવસી પોલિસી વાંચો' : language === 'hi' ? 'गोपनीयता नीति पढ़ें' : 'Read Privacy Policy'}
            icon="shield"
            fullWidth
            style={styles.privacyBtn}
            onPress={() => router.push('/privacy' as Href)}
          />
        </GlassCard>
        </CloudEntrance>

      </ScrollView>

      <BottomNav activeTab="profile" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    paddingHorizontal: cloudSpace.screen,
    paddingTop: 8,
    paddingBottom: 130,
    maxWidth: 640,
    alignSelf: 'center',
    width: '100%',
  },
  containerMobile: {
    paddingHorizontal: 18,
  },
  aboutCard: { alignItems: 'center' },
  brandLogo: {
    width: 210,
    aspectRatio: 640 / 410,
    marginBottom: 8,
  },
  versionTag: {
    backgroundColor: '#ECE9FE',
    borderRadius: 999,
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  aboutText: { marginBottom: 18 },
  featuresList: { width: '100%', gap: 10 },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  featureArt: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F4F2FF',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.chip,
  },
  featureText: { flex: 1 },
  privacyBtn: { marginTop: 20 },
});
