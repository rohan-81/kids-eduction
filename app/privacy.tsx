import React from 'react';
import { View, StyleSheet, ScrollView, useWindowDimensions, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSettings } from '../src/context/AppContext';
import { Header } from '../src/components/Header';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { safeGetApiBaseUrl } from '../src/services/apiConfig';
import { CloudEntrance, CloudIcon, CloudText, GlassCard, ListGroup, ListRow } from '../src/components/cloud';
import { cloudColors, cloudSpace } from '../src/theme/cloudTheme';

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
      ? 'બાળકો અને પરિવારો માટે'
      : language === 'hi'
      ? 'परिवारों और बच्चों के लिए'
      : 'Designed for Families & Kids';

  const contact = SUPPORT_EMAIL || (language === 'gu' ? 'અમારા સપોર્ટ ઈમેલ' : language === 'hi' ? 'हमारे सपोर्ट ईमेल' : 'our support email');

  const sections: PolicySection[] =
    language === 'gu'
      ? [
          {
            title: '૧. અમારી મુખ્ય પ્રતિબદ્ધતા',
            body: 'Clevo Kids માં કોઈ પણ પ્રકારની થર્ડ-પાર્ટી જાહેરાતો (Ads) કે બિહેવિયરલ ટ્રેકિંગ નથી. અમે બાળકોનો વ્યક્તિગત ડેટા વેચતા નથી.',
          },
          {
            title: '૨. કયો ડેટા સંગ્રહિત થાય છે?',
            body: 'બાળકનું નિકનેમ, ઉંમર જૂથ, અવતાર અને શીખવાની પ્રગતિ (સ્ટાર્સ, કોઈન્સ, પાઠ). ગેસ્ટ મોડમાં ડેટા ફક્ત ફોનમાં રહે છે; પેરેન્ટ એકાઉન્ટમાં ઈમેલ અને એન્ક્રિપ્ટેડ પાસવર્ડ ક્લાઉડ સિંક અને પાસવર્ડ રીસેટ માટે વપરાય છે.',
          },
          {
            title: '૩. માઇક્રોફોન અને કેમેરા પરવાનગી',
            body: 'Clevo Kids માઇક્રોફોન કે ઓડિયો રેકોર્ડિંગની પરવાનગી માંગતું નથી કે ઉપયોગ કરતું નથી.',
          },
          {
            title: '૪. વોઇસ અને ટેક્સ્ટ-ટુ-સ્પીચ (TTS)',
            body: 'પાઠ અને વાર્તાઓ તમારા ફોનના પોતાના અવાજ (ડિવાઇસ TTS) થી અથવા એપમાં રાખેલા રેકોર્ડ કરેલા ઓડિયોથી વાંચવામાં આવે છે. કોઈ પણ લખાણ કે બાળકનું નામ અવાજ બનાવવા માટે અમારા સર્વર કે બીજી કોઈ સેવાને મોકલવામાં આવતું નથી. વેબસાઇટ (કમ્પ્યુટર બ્રાઉઝર) પર બ્રાઉઝરમાં ગુજરાતી કે હિન્દી અવાજ ન હોય, ત્યારે ઓપન-સોર્સ અવાજ મોડેલ Hugging Face પરથી ડાઉનલોડ થઈને બ્રાઉઝરની અંદર જ ચાલે છે; ત્યાં ફક્ત મોડેલ ફાઇલો મંગાવાય છે, કોઈ લખાણ કે બાળકની માહિતી અમારા સર્વર કે Hugging Face ને જતી નથી. મોબાઇલ એપમાં ફક્ત ફોનનો અવાજ અને એપમાં રાખેલો ઓડિયો જ વપરાય છે.',
          },
          {
            title: '૫. વાલીની સેટિંગ્સ અને ખાતું કાઢવું',
            body: 'વાલી માટેની કેટલીક સેટિંગ્સમાં પેરેન્ટલ ગેટ અથવા વૈકલ્પિક પ્રોફાઇલ PIN વપરાય છે. ક્લાઉડ ડેટા Render/PostgreSQL સર્વર પર સુરક્ષિત રીતે રહે છે. માતાપિતા Settings > Data Management અથવા નીચેની વેબ લિંકથી એકાઉન્ટ કાયમી ડિલીટ કરી શકે છે.',
          },
          {
            title: '૬. મંજૂરી અને તમારા હક',
            body: `ખાતું બનાવતી વખતે માતા-પિતા કે વાલી (૧૮+) ની મંજૂરી લેવાય છે અને તેનો રેકોર્ડ રખાય છે. તમે તમારી અને બાળકની માહિતી જોઈ, સુધારાવી કે કઢાવી શકો છો. એકાઉન્ટ ડિલીટ કરીને ગમે ત્યારે મંજૂરી પાછી ખેંચી શકો છો. લીડરબોર્ડની મંજૂરી Settings માંથી બંધ થાય છે.`,
          },
          {
            title: '૭. માહિતી ક્યાં સુધી રખાય અને ફરિયાદ',
            body: `ખાતું ચાલુ હોય ત્યાં સુધી માહિતી રખાય છે; ખાતું ડિલીટ કરો એટલે તે કાઢી નાખવામાં આવે છે. સવાલ કે ફરિયાદ માટે ${contact} પર લખો; અમે ૯૦ દિવસમાં જવાબ આપીશું. સંતોષ ન થાય તો તમે Data Protection Board of India માં ફરિયાદ કરી શકો છો.`,
          },
        ]
      : language === 'hi'
      ? [
          {
            title: '१. हमारी मुख्य प्रतिबद्धता',
            body: 'Clevo Kids में कोई भी थर्ड-पार्टी विज्ञापन (Ads) या बिहेवियरल ट्रैकिंग नहीं है। हम बच्चों का व्यक्तिगत डेटा कभी नहीं बेचते।',
          },
          {
            title: '२. कौन सा डेटा संग्रहीत होता है?',
            body: 'बच्चे का निकनेम, आयु वर्ग, अवतार और सीखने की प्रगति (सितारे, सिक्के, पाठ)। गेस्ट मोड में डेटा केवल फ़ोन में रहता है; पैरेंट अकाउंट में ईमेल और एन्क्रिप्टेड पासवर्ड क्लाउड सिंक और पासवर्ड रीसेट के लिए उपयोग होता है।',
          },
          {
            title: '३. माइक्रोफ़ोन और ऑडियो रिकॉर्डिंग',
            body: 'Clevo Kids माइक्रोफ़ोन अनुमति का अनुरोध नहीं करता है और कोई भी आवाज़ रिकॉर्ड नहीं करता है।',
          },
          {
            title: '४. आवाज़ और टेक्स्ट-टू-स्पीच (TTS)',
            body: 'पाठ और कहानियाँ आपके फ़ोन की अपनी आवाज़ (डिवाइस TTS) या ऐप में रखे रिकॉर्ड किए गए ऑडियो से सुनाई जाती हैं। आवाज़ बनाने के लिए कोई भी टेक्स्ट या बच्चे का नाम हमारे सर्वर या किसी दूसरी सेवा को नहीं भेजा जाता। वेबसाइट (कंप्यूटर ब्राउज़र) पर ब्राउज़र में गुजराती या हिंदी आवाज़ न हो, तो एक ओपन-सोर्स आवाज़ मॉडल Hugging Face से डाउनलोड होकर ब्राउज़र के अंदर ही चलता है; वहाँ सिर्फ़ मॉडल फ़ाइलें मँगाई जाती हैं, कोई टेक्स्ट या बच्चे की जानकारी हमारे सर्वर या Hugging Face को नहीं जाती। मोबाइल ऐप में सिर्फ़ फ़ोन की आवाज़ और ऐप में रखा ऑडियो ही इस्तेमाल होता है।',
          },
          {
            title: '५. अभिभावक सेटिंग्स और खाता हटाना',
            body: 'अभिभावकों की कुछ सेटिंग्स के लिए पैरेंटल गेट या वैकल्पिक प्रोफ़ाइल PIN का उपयोग होता है। क्लाउड डेटा Render/PostgreSQL सर्वर पर सुरक्षित रहता है। माता-पिता Settings > Data Management या नीचे दिए गए वेब लिंक से पूरा अकाउंट स्थायी रूप से हटा सकते हैं।',
          },
          {
            title: '६. सहमति और आपके अधिकार',
            body: `खाता बनाते समय माता-पिता या अभिभावक (18+) की सहमति ली जाती है और उसका रिकॉर्ड रखा जाता है। आप अपनी और बच्चे की जानकारी देख, सुधरवा या हटवा सकते हैं। अकाउंट डिलीट करके कभी भी सहमति वापस ले सकते हैं। लीडरबोर्ड की सहमति Settings से बंद होती है।`,
          },
          {
            title: '७. जानकारी कब तक रहती है और शिकायत',
            body: `खाता चालू रहने तक जानकारी रखी जाती है; खाता डिलीट करने पर वह हटा दी जाती है। सवाल या शिकायत के लिए ${contact} पर लिखें; हम 90 दिनों के भीतर जवाब देंगे। संतुष्ट न हों तो आप Data Protection Board of India में शिकायत कर सकते हैं।`,
          },
        ]
      : [
          {
            title: '1. Core Commitment',
            body: 'Clevo Kids contains zero third-party advertisements and zero behavioral tracking. We never sell personal data or collect unnecessary personal information from children.',
          },
          {
            title: '2. Information We Collect',
            body: 'Child nicknames, age group, cartoon avatar, and learning progress (lessons, stars, coins). Guest mode keeps data locally on your device; Parent accounts store an email and hashed password for multi-device cloud sync and password recovery.',
          },
          {
            title: '3. Microphone & Permissions',
            body: 'Clevo Kids does not request microphone access and never records or uploads voice audio from your device.',
          },
          {
            title: '4. Voice & Text-to-Speech (TTS)',
            body: 'Lessons and stories are read aloud by your device’s own text-to-speech voice or by recorded audio included in the app. No text and no child name is sent to our server or any other service to create speech. On the website (a computer browser), if the browser has no Gujarati or Hindi voice, an open-source voice model is downloaded from Hugging Face and runs inside the browser; only the model files are requested, and no text or child data goes to our server or to Hugging Face. The mobile app uses only the phone’s voice and audio included in the app.',
          },
          {
            title: '5. Parent Controls, Hosting & Account Deletion',
            body: 'Some parent settings use a Parental Gate or an optional profile PIN. Cloud sync runs on Render with a managed PostgreSQL database over HTTPS. Parents can permanently delete their account inside Settings > Data Management or via the public web deletion link below.',
          },
          {
            title: '6. Consent & Your Rights',
            body: `A parent or guardian (18+) gives consent when an account is created, and we keep a record of it. You can ask to see, correct or erase your and your child's data. You can withdraw consent at any time by deleting the account. Leaderboard consent can be switched off in Settings.`,
          },
          {
            title: '7. Retention & Grievances',
            body: `Data is kept while the account exists and is removed when you delete the account. For questions or complaints write to ${contact}; we reply within 90 days. If you are not satisfied, you may complain to the Data Protection Board of India.`,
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
        <View style={styles.badge}>
          <CloudIcon name="shield" size={18} color="#1E7A50" />
          <CloudText variant="buttonSm" color="#1E7A50" style={styles.badgeText}>
            {badgeText}
          </CloudText>
        </View>

        {sections.map((section, idx) => (
          <CloudEntrance key={section.title} index={Math.min(idx, 8)}>
            <GlassCard radius={26} padding={18} shadow="small" style={styles.section}>
              <CloudText variant="title" size={17} accessibilityRole="header">
                {section.title}
              </CloudText>
              <CloudText variant="body">{section.body}</CloudText>
            </GlassCard>
          </CloudEntrance>
        ))}

        <ListGroup style={styles.linksGroup}>
          {SUPPORT_EMAIL ? (
            <ListRow
              icon="help"
              iconTint="lav"
              title={SUPPORT_EMAIL}
              onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
            />
          ) : null}
          <ListRow
            icon="globe"
            iconTint="blue"
            title={
              language === 'gu'
                ? 'વેબસાઇટ પર પ્રાઇવસી પોલિસી'
                : language === 'hi'
                ? 'वेबसाइट पर गोपनीयता नीति'
                : 'Privacy Policy on the web'
            }
            onPress={() => void Linking.openURL(privacyWebUrl)}
          />
          <ListRow
            icon="trash"
            danger
            title={
              language === 'gu'
                ? 'વેબસાઇટ પરથી એકાઉન્ટ ડિલીટ કરો'
                : language === 'hi'
                ? 'वेबसाइट से अकाउंट हटाएं'
                : 'Delete account on the web'
            }
            onPress={() => void Linking.openURL(deleteWebUrl)}
          />
        </ListGroup>

        {SUPPORT_EMAIL ? (
          <CloudText variant="body" align="center" color={cloudColors.hint} style={styles.footerText}>
            {language === 'gu'
              ? `સહાય માટે સંપર્ક: ${SUPPORT_EMAIL}`
              : language === 'hi'
              ? `सहायता संपर्क: ${SUPPORT_EMAIL}`
              : `Support Contact: ${SUPPORT_EMAIL}`}
          </CloudText>
        ) : null}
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
    paddingHorizontal: cloudSpace.screen,
    paddingTop: 8,
    paddingBottom: 60,
    gap: 12,
    maxWidth: 680,
    alignSelf: 'center',
    width: '100%',
  },
  containerMobile: {
    paddingHorizontal: 18,
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: cloudColors.successTint,
    marginBottom: 4,
  },
  badgeText: { flexShrink: 1 },
  section: { gap: 6 },
  linksGroup: { marginTop: 8 },
  footerText: { marginTop: 4 },
});
