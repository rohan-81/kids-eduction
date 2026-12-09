import React from 'react';
import { View, Text, StyleSheet, ScrollView, useWindowDimensions, TouchableOpacity, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSettings } from '../src/context/AppContext';
import { Header } from '../src/components/Header';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { safeGetApiBaseUrl } from '../src/services/apiConfig';
import { shadows } from '../src/theme/spacing';
import { ShieldIcon } from '../src/components/fun';

// Official support address, set per build (release builds refuse to build without it; see app.config.js).
const SUPPORT_EMAIL = (process.env.EXPO_PUBLIC_SUPPORT_EMAIL || '').trim();

interface PolicySection {
  title: string;
  body: string;
}

export default function PrivacyPolicyScreen() {
  const { language } = useSettings();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const titleText =
    language === 'gu'
      ? 'પ્રાઇવસી પોલિસી'
      : language === 'hi'
      ? 'गोपनीयता नीति'
      : 'Privacy Policy';

  const webOrigin = safeGetApiBaseUrl().replace(/\/api\/?$/, '');
  const privacyWebUrl = `${webOrigin}/privacy-policy/?lang=${language}`;
  const deleteWebUrl = `${webOrigin}/delete-account/?lang=${language}`;

  const badgeText =
    language === 'gu'
      ? 'બાળકો અને પરિવાર માટે સુરક્ષિત (COPPA, GDPR-K & DPDP Aligned)'
      : language === 'hi'
      ? 'परिवार और बच्चों के लिए सुरक्षित (COPPA, GDPR-K & DPDP Aligned)'
      : 'Designed for Families & Kids (COPPA, GDPR-K & DPDP Aligned)';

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
            body: 'પાઠ અને વાર્તાઓ તમારા ફોનના પોતાના અવાજ (ડિવાઇસ TTS) થી અથવા એપમાં રાખેલા રેકોર્ડ કરેલા ઓડિયોથી વાંચવામાં આવે છે. કોઈ પણ લખાણ કે બાળકનું નામ અવાજ બનાવવા માટે અમારા સર્વર કે બીજી કોઈ સેવાને મોકલવામાં આવતું નથી. વેબસાઇટ (કમ્પ્યુટર બ્રાઉઝર) પર બ્રાઉઝરમાં ગુજરાતી કે હિન્દી અવાજ ન હોય, ત્યારે ઓપન-સોર્સ અવાજ મોડેલ Hugging Face પરથી ડાઉનલોડ થઈને બ્રાઉઝરની અંદર જ ચાલે છે; ત્યાં ફક્ત મોડેલ ફાઇલો મંગાવાય છે, કોઈ લખાણ કે બાળકની માહિતી અમારા સર્વર કે Hugging Face ને જતી નથી. મોબાઇલ એપમાં ફક્ત ફોનનો અવાજ અને એપમાં રાખેલો ઓડિયો જ વપરાય છે.',
          },
          {
            title: '૫. પેરેન્ટલ સંમતિ (DPDP Act) અને એકાઉન્ટ ડિલીટ',
            body: 'ભારતના DPDP કાયદા અને પરિવાર સુરક્ષા માટે સેટિંગ્સ તથા એકાઉન્ટ ક્રિયાઓ પેરેન્ટલ ગેટ અને ઓપ્શનલ PIN થી સુરક્ષિત છે. ક્લાઉડ ડેટા Render/PostgreSQL સર્વર પર સુરક્ષિત રીતે રહે છે. માતાપિતા Settings > Data Management અથવા નીચેની વેબ લિંકથી એકાઉન્ટ કાયમી ડિલીટ કરી શકે છે.',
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
            body: 'पाठ और कहानियाँ आपके फ़ोन की अपनी आवाज़ (डिवाइस TTS) या ऐप में रखे रिकॉर्ड किए गए ऑडियो से सुनाई जाती हैं। आवाज़ बनाने के लिए कोई भी टेक्स्ट या बच्चे का नाम हमारे सर्वर या किसी दूसरी सेवा को नहीं भेजा जाता। वेबसाइट (कंप्यूटर ब्राउज़र) पर ब्राउज़र में गुजराती या हिंदी आवाज़ न हो, तो एक ओपन-सोर्स आवाज़ मॉडल Hugging Face से डाउनलोड होकर ब्राउज़र के अंदर ही चलता है; वहाँ सिर्फ़ मॉडल फ़ाइलें मँगाई जाती हैं, कोई टेक्स्ट या बच्चे की जानकारी हमारे सर्वर या Hugging Face को नहीं जाती। मोबाइल ऐप में सिर्फ़ फ़ोन की आवाज़ और ऐप में रखा ऑडियो ही इस्तेमाल होता है।',
          },
          {
            title: '५. पैरेंटल सहमति (DPDP Act) और अकाउंट डिलीट',
            body: 'भारत के DPDP अधिनियम और परिवार सुरक्षा के लिए सेटिंग्स व अकाउंट क्रियाएँ पैरेंटल गेट और वैकल्पिक PIN से सुरक्षित हैं। क्लाउड डेटा Render/PostgreSQL सर्वर पर सुरक्षित रहता है। माता-पिता Settings > Data Management या नीचे दिए गए वेब लिंक से पूरा अकाउंट स्थायी रूप से हटा सकते हैं।',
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
            body: 'Lessons and stories are read aloud by your device’s own text-to-speech voice or by recorded audio included in the app. No text and no child name is sent to our server or any other service to create speech. On the website (a computer browser), if the browser has no Gujarati or Hindi voice, an open-source voice model is downloaded from Hugging Face and runs inside the browser; only the model files are requested, and no text or child data goes to our server or to Hugging Face. The mobile app uses only the phone’s voice and audio included in the app.',
          },
          {
            title: '5. Parental Consent (DPDP Act), Hosting & Account Deletion',
            body: 'Parent controls and cloud actions require passing a Parental Gate (plus optional profile PIN) for adult supervision in line with COPPA, GDPR-K, and India’s DPDP principles (not a substitute for formal legal counsel). Cloud sync runs on Render with a managed PostgreSQL database over HTTPS. Parents can permanently delete their account inside Settings > Data Management or via the public web deletion link below.',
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

          <View style={styles.linksRow}>
            {SUPPORT_EMAIL ? (
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
                accessibilityRole="button"
              >
                <Text style={styles.linkBtnText}>📧 {SUPPORT_EMAIL}</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={styles.linkBtn}
              onPress={() => void Linking.openURL(privacyWebUrl)}
              accessibilityRole="button"
            >
              <Text style={styles.linkBtnText}>
                🌐{' '}
                {language === 'gu'
                  ? 'વેબસાઇટ પર પ્રાઇવસી પોલિસી'
                  : language === 'hi'
                  ? 'वेबसाइट पर गोपनीयता नीति'
                  : 'Privacy Policy on the web'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.linkBtn, styles.deleteLinkBtn]}
              onPress={() => void Linking.openURL(deleteWebUrl)}
              accessibilityRole="button"
            >
              <Text style={[styles.linkBtnText, { color: '#B91C1C' }]}>
                🗑️{' '}
                {language === 'gu'
                  ? 'વેબસાઇટ પરથી એકાઉન્ટ ડિલીટ કરો'
                  : language === 'hi'
                  ? 'वेबसाइट से अकाउंट हटाएं'
                  : 'Delete account on the web'}
              </Text>
            </TouchableOpacity>
          </View>

          {SUPPORT_EMAIL ? (
            <Text style={styles.footerText}>
              {language === 'gu'
                ? `સહાય માટે સંપર્ક: ${SUPPORT_EMAIL}`
                : language === 'hi'
                ? `सहायता संपर्क: ${SUPPORT_EMAIL}`
                : `Support Contact: ${SUPPORT_EMAIL}`}
            </Text>
          ) : null}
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
  linksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  linkBtn: {
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
  },
  deleteLinkBtn: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  linkBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0369A1',
  },
});

