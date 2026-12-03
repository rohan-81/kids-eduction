import React from 'react';
import { View, Text, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { Header } from '../src/components/Header';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { shadows } from '../src/theme/spacing';
import { ShieldIcon } from '../src/components/fun';

interface PolicySection {
  title: string;
  body: string;
}

export default function PrivacyPolicyScreen() {
  const { language } = useApp();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const titleText =
    language === 'gu'
      ? 'પ્રાઇવસી પોલિસી'
      : language === 'hi'
      ? 'गोपनीयता नीति'
      : 'Privacy Policy';

  const badgeText =
    language === 'gu'
      ? 'બાળકો અને પરિવાર માટે સુરક્ષિત (COPPA & GDPR-K)'
      : language === 'hi'
      ? 'परिवार और बच्चों के लिए सुरक्षित (COPPA & GDPR-K)'
      : 'Designed for Families & Kids (COPPA & GDPR-K Compliant)';

  const sections: PolicySection[] =
    language === 'gu'
      ? [
          {
            title: '૧. અમારી મુખ્ય પ્રતિબદ્ધતા',
            body: 'KidsZone માં કોઈ પણ પ્રકારની થર્ડ-પાર્ટી જાહેરાતો (Ads) કે બિહેવિયરલ ટ્રેકિંગ નથી. અમે બાળકોનો વ્યક્તિગત ડેટા વેચતા નથી.',
          },
          {
            title: '૨. કયો ડેટા સંગ્રહિત થાય છે?',
            body: 'બાળકનું નિકનેમ, ઉંમર જૂથ, અવતાર અને શીખવાની પ્રગતિ (સ્ટાર્સ, કોઈન્સ, પાઠ). ગેસ્ટ મોડમાં ડેટા ફક્ત ફોનમાં રહે છે; પેરેન્ટ એકાઉન્ટમાં ઈમેલ અને એન્ક્રિપ્ટેડ પાસવર્ડ ક્લાઉડ સિંક અને પાસવર્ડ રીસેટ માટે વપરાય છે.',
          },
          {
            title: '૩. માઇક્રોફોન અને કેમેરા પરવાનગી',
            body: 'KidsZone માઇક્રોફોન કે ઓડિયો રેકોર્ડિંગની પરવાનગી માંગતું નથી કે ઉપયોગ કરતું નથી.',
          },
          {
            title: '૪. વોઇસ અને ટેક્સ્ટ-ટુ-સ્પીચ (TTS)',
            body: 'પાઠ અને વાર્તાઓ વાંચવા માટે ડિવાઇસ TTS અથવા રિમોટ Google TTS નો ઉપયોગ થઈ શકે છે. રિમોટ TTS મોકલતા પહેલા બાળકનું નામ સુરક્ષિત રીતે માસ્ક ("મિત્ર") કરવામાં આવે છે.',
          },
          {
            title: '૫. પેરેન્ટલ કંટ્રોલ અને એકાઉન્ટ ડિલીટ',
            body: 'સેટિંગ્સ અને પેરેન્ટ ઝોન ગણિત આધારિત પેરેન્ટલ ગેટથી સુરક્ષિત છે. માતાપિતા સેટિંગ્સ > ડેટા મેનેજમેન્ટમાંથી ગમે ત્યારે પ્રગતિ રીસેટ કરી શકે છે અથવા સંપૂર્ણ એકાઉન્ટ અને ડેટા કાયમી ડિલીટ કરી શકે છે.',
          },
        ]
      : language === 'hi'
      ? [
          {
            title: '१. हमारी मुख्य प्रतिबद्धता',
            body: 'KidsZone में कोई भी थर्ड-पार्टी विज्ञापन (Ads) या बिहेवियरल ट्रैकिंग नहीं है। हम बच्चों का व्यक्तिगत डेटा कभी नहीं बेचते।',
          },
          {
            title: '२. कौन सा डेटा संग्रहीत होता है?',
            body: 'बच्चे का निकनेम, आयु वर्ग, अवतार और सीखने की प्रगति (सितारे, सिक्के, पाठ)। गेस्ट मोड में डेटा केवल फ़ोन में रहता है; पैरेंट अकाउंट में ईमेल और एन्क्रिप्टेड पासवर्ड क्लाउड सिंक और पासवर्ड रीसेट के लिए उपयोग होता है।',
          },
          {
            title: '३. माइक्रोफ़ोन और ऑडियो रिकॉर्डिंग',
            body: 'KidsZone माइक्रोफ़ोन अनुमति का अनुरोध नहीं करता है और कोई भी आवाज़ रिकॉर्ड नहीं करता है।',
          },
          {
            title: '४. आवाज़ और टेक्स्ट-टू-स्पीच (TTS)',
            body: 'पाठ और कहानियाँ सुनाने के लिए डिवाइस TTS या रिमोट Google TTS का उपयोग हो सकता है। रिमोट TTS भेजने से पहले बच्चे का नाम सुरक्षित रूप से मास्क ("दोस्त") किया जाता है।',
          },
          {
            title: '५. पैरेंटल कंट्रोल और अकाउंट डिलीट',
            body: 'सेटिंग्स और पैरेंट ज़ोन गणित आधारित पैरेंटल गेट से सुरक्षित हैं। माता-पिता सेटिंग्स > डेटा प्रबंधन से कभी भी प्रगति रीसेट कर सकते हैं या पूरा अकाउंट और डेटा स्थायी रूप से हटा सकते हैं।',
          },
        ]
      : [
          {
            title: '1. Core Commitment',
            body: 'KidsZone contains zero third-party advertisements and zero behavioral tracking. We never sell personal data or collect unnecessary personal information from children.',
          },
          {
            title: '2. Information We Collect',
            body: 'Child nicknames, age group, cartoon avatar, and learning progress (lessons, stars, coins). Guest mode keeps data locally on your device; Parent accounts store an email and hashed password for multi-device cloud sync and password recovery.',
          },
          {
            title: '3. Microphone & Permissions',
            body: 'KidsZone does not request microphone access and never records or uploads voice audio from your device.',
          },
          {
            title: '4. Voice & Text-to-Speech (TTS)',
            body: 'Educational narration uses your device TTS engine or our secure Google TTS proxy. Before any phrase is sent to remote TTS, the child’s nickname is masked so personal names are not transmitted.',
          },
          {
            title: '5. Parental Gate & Account Deletion',
            body: 'Parent controls and sensitive actions are protected by a mathematical Parental Gate (plus optional profile PIN support). Parents can reset progress or permanently delete their entire account and all child data directly inside Settings > Data Management.',
          },
        ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground />
      <Header title={titleText} showBack />

      <ScrollView
        contentContainerStyle={[styles.container, isMobile && styles.containerMobile]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.card, shadows.card]}>
          <View style={styles.badge}>
            <ShieldIcon size={16} color="#1D4ED8" />
            <Text style={styles.badgeText}>{badgeText}</Text>
          </View>

          {sections.map((section) => (
            <View key={section.title} style={styles.section}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionBody}>{section.body}</Text>
            </View>
          ))}

          <Text style={styles.footerText}>
            {language === 'gu'
              ? 'સહાય માટે: એપ સ્ટોર લિસ્ટિંગ પર આપેલા સપોર્ટ ઈમેલ દ્વારા સંપર્ક કરો.'
              : language === 'hi'
              ? 'सहायता के लिए: ऐप स्टोर लिस्टिंग पर दिए गए सपोर्ट ईमेल पर संपर्क करें।'
              : 'Support: Contact the developer via the support email listed on the app store page.'}
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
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
    maxWidth: 720,
    alignSelf: 'center',
    width: '100%',
  },
  containerMobile: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    gap: 14,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  badgeText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  section: {
    gap: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
  },
  sectionBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#475569',
    fontWeight: '500',
  },
  footerText: {
    marginTop: 6,
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    fontWeight: '600',
  },
});

