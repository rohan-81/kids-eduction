import React from 'react';
import { View, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { Header } from '../src/components/Header';
import { BottomNav } from '../src/components/BottomNav';
import { soundEffects } from '../src/services/soundEffects';
import type { TokenTone } from '../src/components/SubjectBadgeIcons';
import * as Art from '../src/components/art3d/Art3D';
import { SUBJECT_CARD_ART } from '../src/utils/imageHelper';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { CloudEntrance, CloudFloat, CloudText, GlassCard } from '../src/components/cloud';
import { cloudShadow, cloudSpace } from '../src/theme/cloudTheme';

/** Soft icon bubble colour per token tone. */
const BUBBLE: Record<TokenTone, string> = {
  peach: '#FFE8DA',
  sky: '#DCEBFF',
  mint: '#DAF3E8',
  gold: '#FFF0C7',
  pink: '#FFE1E7',
  lavender: '#ECE9FE',
};

interface FaqItem {
  q: string;
  a: string;
  art: React.FC<{ size?: number }>;
  tone: TokenTone;
}

export default function HelpScreen() {
  const router = useRouter();
  const { language } = useApp();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const faqs: FaqItem[] = [
    {
      art: Art.BackpackArt,
      tone: 'sky',
      q: language === 'gu' ? 'ક્લાસ કેવી રીતે બદલવો?' : language === 'hi' ? 'कक्षा कैसे बदलें?' : 'How do I change my child’s class?',
      a: language === 'gu' ? 'નીચેના નેવિગેશનમાં "ક્લાસ" પર ટેપ કરો અને પ્રી-સ્કૂલ, ક્લાસ ૧-૨ અથવા ક્લાસ ૩-૫ માંથી પસંદ કરો.' : language === 'hi' ? 'नीचे नेविगेशन में "कक्षाएं" पर टैप करें और प्री-स्कूल, कक्षा १-२ या कक्षा ३-५ में से चुनें।' : 'Tap "Classes" on the bottom bar, then select Pre-School Nursery, Class 1-2, or Class 3-5.',
    },
    {
      art: Art.MegaphoneArt,
      tone: 'mint',
      q: language === 'gu' ? 'પાઠનો અવાજ કેવી રીતે સાંભળવો?' : language === 'hi' ? 'पाठ की आवाज़ कैसे सुनें?' : 'How do I play audio pronunciation?',
      a: language === 'gu' ? 'દરેક પાઠમાં દેખાતા સ્પીકર આઇકોન પર ટેપ કરો. એપ ઉચ્ચાર બોલી સંભળાવશે.' : language === 'hi' ? 'प्रत्येक पाठ में स्पीकर आइकन पर टैप करें। ऐप सही उच्चारण बोलेगा।' : 'Tap the speaker button on any lesson card. The app speaks authentic pronunciations in your chosen language.',
    },
    {
      art: Art.ScrollArt,
      tone: 'gold',
      q: language === 'gu' ? 'વર્કશીટ્સ કેવી રીતે પ્રિન્ટ કરવી?' : language === 'hi' ? 'वर्कशीट्स कैसे प्रिंट करें?' : 'Can I print practice worksheets?',
      a: language === 'gu' ? 'મેનુ અથવા વર્કશીટ્સ વિભાગમાં જઈને "પ્રિન્ટ A4" બટન દબાવો.' : language === 'hi' ? 'मेन्यू से वर्कशीट्स खोलें और "प्रिंट" बटन दबाएं।' : 'Yes! Visit Worksheets from the Menu, and tap "Print A4 Worksheet" to print or save as PDF.',
    },
    {
      art: Art.MedalArt,
      tone: 'lavender',
      q: language === 'gu' ? 'પ્રમાણપત્ર ક્યારે મળે છે?' : language === 'hi' ? 'प्रमाण पत्र कब मिलता है?' : 'When does a child earn certificates?',
      a: language === 'gu' ? 'અભ્યાસક્રમના મુખ્ય પાઠ અને દૈનિક ચેલેન્જ પૂર્ણ કરવાથી સુંદર ગોલ્ડન પ્રમાણપત્રો અનલોક થાય છે.' : language === 'hi' ? 'पाठ और दैनिक चुनौतियां पूरी करने पर पदक और प्रमाण पत्र अनलॉक होते हैं।' : 'Certificates are unlocked as lessons and quizzes are completed. They can be viewed and printed anytime.',
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="helpBgGrad" />
      <Header
        title={language === 'gu' ? 'મદદ' : language === 'hi' ? 'सहायता' : 'Help'}
        showBack={true}
        backHref="/home"
      />

      <ScrollView
        contentContainerStyle={[styles.container, isMobile && styles.containerMobile]}
        showsVerticalScrollIndicator={false}
      >
        <CloudEntrance>
          <GlassCard tint="peach" radius={32} padding={20} style={styles.heroCard}>
            <CloudFloat style={styles.heroArt}>
              <Image source={SUBJECT_CARD_ART.logic} contentFit="contain" style={styles.heroImg} />
            </CloudFloat>
            <View style={styles.heroText}>
              <CloudText variant="h2" size={21}>
                {language === 'gu' ? 'અમે તમારી મદદ માટે અહીં છીએ' : language === 'hi' ? 'हम आपकी सहायता के लिए तैयार हैं' : 'Parent & Learner Support'}
              </CloudText>
              <CloudText variant="body" color="#7A5A44">
                {language === 'gu' ? 'Clevo Kids નો શ્રેષ્ઠ ઉપયોગ કરવા માટે નીચેના પ્રશ્નો વાંચો.' : language === 'hi' ? 'Clevo Kids का सर्वोत्तम उपयोग करने के लिए नीचे दिए गए प्रश्नों को पढ़ें।' : 'Find quick answers on classes, audio, printing, and child progress.'}
              </CloudText>
            </View>
          </GlassCard>
        </CloudEntrance>

        <CloudText variant="label" style={styles.sectionLabel} accessibilityRole="header">
          {language === 'gu' ? 'સામાન્ય પ્રશ્નોત્તરી' : language === 'hi' ? 'अक्सर पूछे जाने वाले सवाल' : 'Frequently Asked Questions'}
        </CloudText>

        <View style={styles.faqList}>
          {faqs.map((faq, idx) => (
            <CloudEntrance key={idx} index={Math.min(idx + 1, 8)}>
              <GlassCard radius={26} padding={18} shadow="small">
                <View style={styles.faqHeaderRow}>
                  <View style={[styles.faqIcon, { backgroundColor: BUBBLE[faq.tone] }]}>
                    <faq.art size={30} />
                  </View>
                  <CloudText variant="title" size={17} style={styles.faqQuestion}>
                    {faq.q}
                  </CloudText>
                </View>
                <CloudText variant="body" style={styles.faqAnswer}>
                  {faq.a}
                </CloudText>
              </GlassCard>
            </CloudEntrance>
          ))}
        </View>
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
    maxWidth: 680,
    alignSelf: 'center',
    width: '100%',
  },
  containerMobile: {
    paddingHorizontal: 18,
  },
  heroCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroArt: { width: 78, height: 78 },
  heroImg: { width: 78, height: 78 },
  heroText: { flex: 1, gap: 4 },
  sectionLabel: { marginTop: cloudSpace.section, marginBottom: 10, marginLeft: 6 },
  faqList: { gap: 12 },
  faqHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  faqIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.chip,
  },
  faqQuestion: { flex: 1 },
  faqAnswer: { paddingLeft: 58 },
});
