import React from 'react';
import { View, Text, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { Image } from 'expo-image';
import { useRouter, Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../src/theme/colors';
import { spacing, radii, shadows } from '../src/theme/spacing';
import { useApp } from '../src/context/AppContext';
import { Header } from '../src/components/Header';
import { BottomNav } from '../src/components/BottomNav';
import { ClayBadgeToken } from '../src/components/SubjectBadgeIcons';
import * as Art from '../src/components/art3d/Art3D';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { ClayPanel, clayCream } from '../src/components/home/ClayKit';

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
        <ClayPanel tone={clayCream} radius={30} lip={8} faceStyle={styles.aboutCard}>
          <Image
            source={require('../assets/images/brand/clevo_logo.webp')}
            contentFit="contain"
            style={styles.brandLogo}
            accessibilityLabel="Clevo Kids"
          />
          <Text style={styles.versionTag}>
            {language === 'gu' ? 'આવૃત્તિ ૧.૦.૦ • નાના બાળકો માટે' : language === 'hi' ? 'संस्करण १.०.० • छोटे बच्चों के लिए' : 'Version 1.0.0 • Early Childhood Edition'}
          </Text>

          <Text style={styles.aboutText}>
            {language === 'gu'
              ? 'Clevo Kids એ ૨ થી ૮ વર્ષના બાળકો માટે વિશિષ્ટ રીતે રચાયેલ એક રંગીન, સલામત અને આકર્ષક શૈક્ષણિક પ્લેટફોર્મ છે. આ એપમાં પ્રી-સ્કૂલ, ધોરણ ૧-૨ અને ધોરણ ૩-૫ નો વ્યાપક અભ્યાસક્રમ સમાવિષ્ટ છે.'
              : language === 'hi'
              ? 'Clevo Kids २ से ८ वर्ष के बच्चों के लिए विशेष रूप से डिज़ाइन किया गया एक सुरक्षित, रंगीन और आकर्षक शैक्षिक मंच है। इसमें प्री-स्कूल से लेकर कक्षा ५ तक का पाठ्यक्रम शामिल है।'
              : 'Clevo Kids is a child-friendly, interactive learning app designed for ages 2 to 8. Featuring structured curricula for Pre-School Nursery, Class 1-2, and Class 3-5 across multilingual scripts.'}
          </Text>

          <View style={styles.featuresList}>
            <View style={styles.featureItem}>
              <ClayBadgeToken art={Art.ShieldArt} tone="mint" size={34} />
              <Text style={styles.featureText}>
                {language === 'gu' ? 'બાળકો માટે સુરક્ષિત અને જાહેરાત વિનાનું શિક્ષણ' : language === 'hi' ? 'बच्चों के लिए सुरक्षित और विज्ञापन-मुक्त शिक्षा' : '100% Kid-Safe & Ad-Free Learning'}
              </Text>
            </View>
            <View style={styles.featureItem}>
              <ClayBadgeToken art={Art.MegaphoneArt} tone="sky" size={34} />
              <Text style={styles.featureText}>
                {language === 'gu' ? 'ગુજરાતી, અંગ્રેજી અને હિન્દીમાં ઑડિયો' : language === 'hi' ? 'गुजराती, अंग्रेज़ी और हिंदी में ऑडियो' : 'Trilingual Audio (Gujarati, English, Hindi)'}
              </Text>
            </View>
            <View style={styles.featureItem}>
              <ClayBadgeToken art={Art.PencilArt} tone="gold" size={34} />
              <Text style={styles.featureText}>
                {language === 'gu' ? 'છાપી શકાય તેવી A4 લેખન અભ્યાસપત્રિકાઓ' : language === 'hi' ? 'छापने योग्य A4 लेखन अभ्यास पत्रक' : 'Printable A4 Tracing Worksheets'}
              </Text>
            </View>
            <View style={styles.featureItem}>
              <ClayBadgeToken art={Art.TrophyArt} tone="peach" size={34} />
              <Text style={styles.featureText}>
                {language === 'gu' ? 'પ્રમાણપત્રો અને સિદ્ધિના બૅજ' : language === 'hi' ? 'प्रमाणपत्र और उपलब्धि बैज' : 'Certificates & Milestone Badges'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.privacyBtn}
            onPress={() => router.push('/privacy' as Href)}
            activeOpacity={0.75}
            accessibilityRole="button"
          >
            <Text style={styles.privacyBtnText}>
              {language === 'gu'
                ? 'પ્રાઇવસી પોલિસી વાંચો'
                : language === 'hi'
                ? 'गोपनीयता नीति पढ़ें'
                : 'Read Privacy Policy'}
            </Text>
          </TouchableOpacity>
        </ClayPanel>

        <View style={{ height: 90 }} />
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
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    maxWidth: 700,
    alignSelf: 'center',
    width: '100%',
  },
  containerMobile: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  aboutCard: { padding: 24, alignItems: 'center' },
  brandLogo: {
    width: 220,
    aspectRatio: 640 / 410,
    marginBottom: 10,
  },
  logoBadge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    borderBottomWidth: 6,
    borderBottomColor: '#FFDB4B',
  },
  appName: {
    fontSize: 26,
    fontWeight: '900',
    color: '#2B2757',
    marginBottom: 4,
  },
  versionTag: { fontSize: 15, fontWeight: '900', color: '#0B4A75', backgroundColor: '#8ED7FF', paddingVertical: 5, paddingHorizontal: 14, borderRadius: 999, marginBottom: 16, overflow: 'hidden', borderBottomWidth: 3, borderBottomColor: '#2D93D6' },
  aboutText: { fontSize: 15, color: '#5F5A8E', lineHeight: 22, textAlign: 'center', marginBottom: 18, fontWeight: '700' },
  featuresList: { width: '100%', gap: 10 },
  featureItem: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 18, paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: 4, borderBottomColor: '#EAD6B8' },
  featureText: { flex: 1, fontSize: 15, fontWeight: '800', color: '#2B2757' },
  privacyBtn: { marginTop: 20, width: '100%', minHeight: 54, justifyContent: 'center', borderRadius: 22, backgroundColor: '#5CC6FF', borderTopWidth: 2, borderTopColor: '#8ED7FF', alignItems: 'center', borderBottomWidth: 6, borderBottomColor: '#2D93D6' },
  privacyBtnText: { fontSize: 16, fontWeight: '900', color: '#0B4A75' },
});
