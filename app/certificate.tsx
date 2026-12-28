import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image as ExpoImage } from 'expo-image';
import { useApp } from '../src/context/AppContext';
import { Header } from '../src/components/Header';
import { soundEffects } from '../src/services/soundEffects';
import { GuestLimitationModal } from '../src/components/common/GuestLimitationModal';
import { formatNumberDigits, formatMathExpression } from '../src/utils/languageData';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { ClayBadgeToken, TokenTone, type BadgeArt } from '../src/components/SubjectBadgeIcons';
import * as Art from '../src/components/art3d/Art3D';
import { HOME_CARD_ART, REWARD_ART, SUBJECT_CARD_ART } from '../src/utils/imageHelper';
import { Glyph, PrinterIcon, ShieldIcon, UserIcon, useKidDialog } from '../src/components/fun';
import { formatChildName } from '../src/utils/nameTransliterator';
import { webDomProps } from '../src/utils/webStyle';
import { resolveChildName } from '../src/utils/childName';
import { downloadCertificatePng } from '../src/utils/certificateDownload';
import { buildCertificatePdfHtml, printPdfHtml, shareGeneratedPdf } from '../src/utils/pdfExport';
import {
  CERTIFICATE_MILESTONES,
  evaluateEarnedCertificates,
  type CertificateArtKey,
} from '../src/data/certificatesData';

function ensureCertificateFonts(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const id = 'clevo-cert-google-fonts';
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href =
    'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Great+Vibes&display=swap';
  document.head.appendChild(link);
}

const ART_BY_KEY: Record<CertificateArtKey, { art: BadgeArt; tone: TokenTone }> = {
  explore: { art: SUBJECT_CARD_ART.star, tone: 'gold' },
  gu: { art: HOME_CARD_ART.abc.gu, tone: 'lavender' },
  en: { art: HOME_CARD_ART.abc.en, tone: 'sky' },
  math: { art: HOME_CARD_ART.counting.en, tone: 'peach' },
  games: { art: Art.BoxingGlovesArt, tone: 'pink' },
  'all-round': { art: REWARD_ART.trophy, tone: 'gold' },
};

export default function CertificateScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isNarrow = width < 560;
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { progress, language, isGuest, currentUser, activeProfileId } = useApp();
  const [showGuestLimitModal, setShowGuestLimitModal] = useState(false);
  const { dialog, notify } = useKidDialog();

  const activeServerProfile = useMemo(
    () =>
      currentUser?.child_profiles?.find(
        (p) => String(p.id) === String(activeProfileId)
      ) || null,
    [currentUser?.child_profiles, activeProfileId]
  );

  // Verified child name comes strictly from the child's profile (not editable here).
  const rawAccountChildName = resolveChildName(progress, activeServerProfile?.nickname);

  const verifiedStudentName =
    (rawAccountChildName ? formatChildName(rawAccountChildName, language) : '') ||
    (language === 'gu'
      ? 'બાળમિત્ર'
      : language === 'hi'
      ? 'बालमित्र'
      : 'Little Champion');

  // Official earned certificates stored in the child's account.
  const earnedRecords = useMemo(
    () =>
      evaluateEarnedCertificates(
        progress,
        progress.earnedCertificates || [],
        activeProfileId ?? '01'
      ),
    [progress, activeProfileId]
  );

  const earnedById = useMemo(() => {
    const map = new Map<string, (typeof earnedRecords)[number]>();
    for (const rec of earnedRecords) {
      map.set(rec.id, rec);
    }
    return map;
  }, [earnedRecords]);

  const defaultSelectedId = earnedRecords[0]?.id || CERTIFICATE_MILESTONES[0].id;
  const [selectedCertId, setSelectedCertId] = useState<string>(defaultSelectedId);

  useEffect(() => {
    // If user hasn't picked a different one or earned their first certificate, highlight an earned one.
    if (earnedRecords.length > 0 && !earnedById.has(selectedCertId)) {
      const stillValid = CERTIFICATE_MILESTONES.some((m) => m.id === selectedCertId);
      if (!stillValid) {
        setSelectedCertId(earnedRecords[0].id);
      }
    }
  }, [earnedRecords, earnedById, selectedCertId]);

  // Silence all audio immediately when this screen loses focus
  useFocusEffect(
    useCallback(() => {
      return () => {
        soundEffects.stopAnimalSound();
      };
    }, [])
  );

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      ensureCertificateFonts();
      const styleId = 'certificate-print-exclusive-styles';
      let styleTag = document.getElementById(styleId) as HTMLStyleElement | null;
      if (!styleTag) {
        styleTag = document.createElement('style');
        styleTag.id = styleId;
        document.head.appendChild(styleTag);
      }
      styleTag.innerHTML = `
        @page {
          size: A4 portrait;
          margin: 0;
        }
        @media print {
          html, body, #root, #root > div {
            background: #FFFFFF !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            transform: none !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          header, nav, [role="navigation"], .no-print, [data-print="hide"],
          #no-print-header, #no-print-controls,
          div[style*="position: fixed"] {
            display: none !important;
            visibility: hidden !important;
            height: 0 !important;
            opacity: 0 !important;
          }
          body * {
            visibility: hidden;
          }
          #certificate-print-canvas,
          #certificate-print-canvas * {
            visibility: visible !important;
          }
          #certificate-print-canvas {
            position: absolute !important;
            left: 0 !important;
            right: 0 !important;
            top: 6mm !important;
            margin: 0 auto !important;
            width: 195mm !important;
            max-width: 195mm !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            background: #FFFEF7 !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `;
      return () => {
        document.getElementById(styleId)?.remove();
      };
    }
  }, []);

  const selectedMilestone =
    CERTIFICATE_MILESTONES.find((c) => c.id === selectedCertId) || CERTIFICATE_MILESTONES[0];
  const earnedRecord = earnedById.get(selectedMilestone.id) || null;
  const isSelectedUnlocked = Boolean(earnedRecord);
  const selectedProg = selectedMilestone.getProgress(progress);
  const selectedPct = Math.min(
    100,
    Math.round((selectedProg.current / (selectedProg.total || 1)) * 100)
  );

  const categoryTitle =
    language === 'gu'
      ? selectedMilestone.titleGu
      : language === 'hi'
      ? selectedMilestone.titleHi
      : selectedMilestone.titleEn;

  const categoryBadge =
    language === 'gu'
      ? selectedMilestone.badgeGu
      : language === 'hi'
      ? selectedMilestone.badgeHi
      : selectedMilestone.badgeEn;

  const selectedReqText =
    language === 'gu'
      ? selectedMilestone.reqGu
      : language === 'hi'
      ? selectedMilestone.reqHi
      : selectedMilestone.reqEn;

  const formatIssueDate = (isoDate?: string) => {
    const dt = isoDate ? new Date(isoDate) : new Date();
    const safeDt = Number.isNaN(dt.getTime()) ? new Date() : dt;
    const raw = safeDt.toLocaleDateString(
      language === 'gu' ? 'gu-IN' : language === 'hi' ? 'hi-IN' : 'en-US',
      { year: 'numeric', month: 'long', day: 'numeric' }
    );
    return formatMathExpression(raw, language);
  };

  const issuedDateFormatted = formatIssueDate(earnedRecord?.earnedAt);
  const certificateSerial = earnedRecord?.serialNumber || `KZ-2026-${selectedMilestone.code}-0001`;
  const localizedSerial = formatNumberDigits(certificateSerial, language);
  const academyTitleText =
    language === 'gu'
      ? 'ક્લેવો કિડ્સ શ્રેષ્ઠતા એકેડેમી'
      : language === 'hi'
      ? 'क्लेवो किड्स उत्कृष्टता अकादमी'
      : 'CLEVO KIDS ACADEMY OF EXCELLENCE';
  const directorNameText =
    language === 'gu'
      ? 'ક્લેવો કિડ્સ શૈક્ષણિક બોર્ડ'
      : language === 'hi'
      ? 'क्लेवो किड्स शैक्षणिक बोर्ड'
      : 'Clevo Kids Academic Board';
  const sealTopText = language === 'gu' ? 'સત્તાવાર' : language === 'hi' ? 'आधिकारिक' : 'OFFICIAL';
  const sealBottomText = language === 'gu' ? 'ગોલ્ડ સીલ' : language === 'hi' ? 'गोल्ड सील' : 'GOLD SEAL';

  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const buildCertificateHtml = () =>
    buildCertificatePdfHtml({
      academyTitle: academyTitleText,
      academySubtitle:
        language === 'gu'
          ? 'બાળ શિક્ષણ અને સંસ્કાર કેન્દ્ર • માન્યતા પ્રાપ્ત ફાઉન્ડેશન'
          : language === 'hi'
            ? 'बाल शिक्षा एवं संस्कार केंद्र • मान्यता प्राप्त फ़ाउंडेशन'
            : 'FOUNDATION FOR EARLY CHILDHOOD LEARNING & CHARACTER',
      honorific:
        language === 'gu'
          ? 'વિશિષ્ટ સિદ્ધિ અને ઉત્કૃષ્ટતા'
          : language === 'hi'
            ? 'विशिष्ट उपलब्धि एवं उत्कृष्टता'
            : 'HONOR OF MERIT & DISTINCTION',
      heading:
        language === 'gu'
          ? 'પ્રશંસા અને ગૌરવ પ્રમાણપત્ર'
          : language === 'hi'
            ? 'प्रशंसा एवं गौरव प्रमाण पत्र'
            : 'CERTIFICATE OF EXCELLENCE',
      conferralText:
        language === 'gu'
          ? 'આ સન્માનપૂર્વક પ્રમાણપત્ર ગૌરવ સાથે એનાયત કરવામાં આવે છે'
          : language === 'hi'
            ? 'यह सम्मानपूर्वक प्रमाण पत्र गौरव के साथ प्रदान किया जाता है'
            : 'THIS IS PROUDLY PRESENTED AND CONFERRED UPON',
      studentName: verifiedStudentName,
      citationBody:
        language === 'gu'
          ? 'એમણે ક્લેવો કિડ્સ લર્નિંગ એકેડેમી પર અવિરત ઉત્સાહ, નિયમિત અભ્યાસ અને સખત મહેનત સાથે નીચે દર્શાવેલ સિદ્ધિમાં સંપૂર્ણ શ્રેષ્ઠતા સાબિત કરી છે:'
          : language === 'hi'
            ? 'इन्होंने क्लेवो किड्स लर्निंग अकादमी पर निरंतर लगन, नियमित अभ्यास और निष्ठा के साथ निम्नलिखित उपलब्धि में पूर्ण उत्कृष्टता सिद्ध की है:'
            : 'for demonstrating remarkable enthusiasm, consistent academic dedication, and achieving the official learning milestone in:',
      subjectTitle: categoryTitle,
      subjectBadge: categoryBadge,
      evaluationNote:
        language === 'gu'
          ? 'તમામ પડકારો અને કસોટીઓમાં ઉત્કૃષ્ટ પરિણામ મેળવીને આ સુવર્ણ સન્માન પ્રાપ્ત કર્યું છે.'
          : language === 'hi'
            ? 'सभी चुनौतियों और अभ्यासों में उत्कृष्ट परिणाम प्राप्त कर यह स्वर्ण सम्मान अर्जित किया है।'
            : 'Officially verified and stored in the student account upon completing milestone assessments.',
      dateValue: issuedDateFormatted,
      dateLabel: language === 'gu' ? 'તારીખ' : language === 'hi' ? 'दिनांक' : 'Date Earned',
      serialLabel: language === 'gu' ? 'પ્રમાણપત્ર ક્રમાંક' : language === 'hi' ? 'प्रमाणपत्र क्रमांक' : 'Certificate ID',
      serialValue: localizedSerial,
      directorName: directorNameText,
      directorLabel:
        language === 'gu' ? 'શિક્ષક / એકેડેમી સંચાલક' : language === 'hi' ? 'अकादमी निदेशक' : 'Academy Director',
      parentLabel:
        language === 'gu' ? 'વાલીની સહી' : language === 'hi' ? 'अभिभावक हस्ताक्षर' : 'Parent Signature',
      sealTopText,
      sealBottomText,
    });

  const showCertificateExportError = (status: 'unavailable' | 'permission-denied' | 'failed') => {
    notify({
      emblem: '🏅',
      tone: 'coral',
      title: language === 'gu' ? 'PDF નિકાસ નિષ્ફળ ગઈ' : language === 'hi' ? 'PDF निर्यात विफल रहा' : 'PDF Export Failed',
      message:
        status === 'permission-denied'
          ? language === 'gu'
            ? 'ફાઇલ સાચવવાની મંજૂરી નકારવામાં આવી હતી.'
            : language === 'hi'
              ? 'फ़ाइल सहेजने की अनुमति अस्वीकार की गई थी।'
              : 'File permission was denied while creating the certificate PDF.'
          : status === 'unavailable'
            ? language === 'gu'
              ? 'આ ઉપકરણ પર PDF પ્રિન્ટ અથવા શેર ઉપલબ્ધ નથી.'
              : language === 'hi'
                ? 'इस डिवाइस पर PDF प्रिंट या शेयर उपलब्ध नहीं है।'
                : 'PDF printing or sharing is unavailable on this device.'
            : language === 'gu'
              ? 'પ્રમાણપત્ર PDF બનાવતી વખતે ભૂલ આવી. કૃપા કરીને ફરી પ્રયાસ કરો.'
              : language === 'hi'
                ? 'प्रमाणपत्र PDF बनाते समय त्रुटि हुई। कृपया पुनः प्रयास करें।'
                : 'Could not create the certificate PDF right now. Please try again.',
      okText: language === 'gu' ? 'ઠીક છે' : language === 'hi' ? 'ठीक है' : 'Got It!',
    });
  };

  const handlePrint = async () => {
    soundEffects.playLevelUp();
    if (isGuest) {
      setShowGuestLimitModal(true);
      return;
    }
    if (!isSelectedUnlocked) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.print) {
      window.print();
      return;
    }
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const outcome = await printPdfHtml(buildCertificateHtml(), 'landscape');
      if (!outcome.ok && outcome.status !== 'cancelled') {
        showCertificateExportError(outcome.status);
      }
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleShareNativePdf = async () => {
    soundEffects.playLevelUp();
    if (isGuest) {
      setShowGuestLimitModal(true);
      return;
    }
    if (!isSelectedUnlocked || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const outcome = await shareGeneratedPdf(buildCertificateHtml(), {
        filePrefix: `ClevoKids_Certificate_${selectedMilestone.code}_${language}`,
        dialogTitle:
          language === 'gu'
            ? 'પ્રમાણપત્ર PDF શેર કરો'
            : language === 'hi'
              ? 'प्रमाणपत्र PDF शेयर करें'
              : 'Share Certificate PDF',
        landscape: true,
      });
      if (!outcome.ok && outcome.status !== 'cancelled') {
        showCertificateExportError(outcome.status);
      }
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadPng = () => {
    soundEffects.playLevelUp();
    if (isGuest) {
      setShowGuestLimitModal(true);
      return;
    }
    if (!isSelectedUnlocked) return;
    if (Platform.OS === 'web') {
      const ok = downloadCertificatePng({
        academyTitle: academyTitleText,
        academySubtitle:
          language === 'gu'
            ? 'બાળ શિક્ષણ અને સંસ્કાર કેન્દ્ર • માન્યતા પ્રાપ્ત ફાઉન્ડેશન'
            : language === 'hi'
            ? 'बाल शिक्षा एवं संस्कार केंद्र • मान्यता प्राप्त फ़ाउंडेशन'
            : 'FOUNDATION FOR EARLY CHILDHOOD LEARNING & CHARACTER',
        honorific:
          language === 'gu'
            ? 'વિશિષ્ટ સિદ્ધિ અને ઉત્કૃષ્ટતા'
            : language === 'hi'
            ? 'विशिष्ट उपलब्धि एवं उत्कृष्टता'
            : 'HONOR OF MERIT & DISTINCTION',
        heading:
          language === 'gu'
            ? 'પ્રશંસા અને ગૌરવ પ્રમાણપત્ર'
            : language === 'hi'
            ? 'प्रशंसा एवं गौरव प्रमाण पत्र'
            : 'CERTIFICATE OF EXCELLENCE',
        conferralText:
          language === 'gu'
            ? 'આ સન્માનપૂર્વક પ્રમાણપત્ર ગૌરવ સાથે એનાયત કરવામાં આવે છે'
            : language === 'hi'
            ? 'यह सम्मानपूर्वक प्रमाण पत्र गौरव के साथ प्रदान किया जाता है'
            : 'THIS IS PROUDLY PRESENTED AND CONFERRED UPON',
        studentName: verifiedStudentName,
        citationBody:
          language === 'gu'
            ? 'એમણે ક્લેવો કિડ્સ લર્નિંગ એકેડેમી પર અવિરત ઉત્સાહ, નિયમિત અભ્યાસ અને સખત મહેનત સાથે નીચે દર્શાવેલ વિષયમાં સંપૂર્ણ શ્રેષ્ઠતા સાબિત કરી છે:'
            : language === 'hi'
            ? 'इन्होंने क्लेवो किड्स लर्निंग अकादमी पर निरंतर लगन, नियमित अभ्यास और निष्ठा के साथ निम्नलिखित विषय में पूर्ण उत्कृष्टता सिद्ध की है:'
            : 'for demonstrating remarkable enthusiasm, consistent academic dedication, and mastering the curriculum with highest distinction in:',
        subjectTitle: categoryTitle,
        subjectBadge: categoryBadge,
        evaluationNote:
          language === 'gu'
            ? 'તમામ પડકારો અને કસોટીઓમાં ઉત્કૃષ્ટ પરિણામ મેળવીને આ સુવર્ણ સન્માન પ્રાપ્ત કર્યું છે.'
            : language === 'hi'
            ? 'सभी चुनौतियों और अभ्यासों में उत्कृष्ट परिणाम प्राप्त कर यह स्वर्ण सम्मान अर्जित किया है।'
            : 'Having successfully mastered all curriculum milestones and educational assessments.',
        dateValue: issuedDateFormatted,
        dateLabel: language === 'gu' ? 'તારીખ' : language === 'hi' ? 'दिनांक' : 'Date of Issue',
        registrationText: `${
          language === 'gu' ? 'પ્રમાણપત્ર ક્રમાંક' : language === 'hi' ? 'प्रमाणपत्र क्रमांक' : 'Certificate ID'
        }: ${localizedSerial}`,
        directorName: directorNameText,
        directorLabel:
          language === 'gu' ? 'શિક્ષક / એકેડેમી સંચાલક' : language === 'hi' ? 'अकादमी निदेशक' : 'Academy Director',
        parentLabel:
          language === 'gu' ? 'વાલીની સહી' : language === 'hi' ? 'अभिभावक हस्ताक्षर' : 'Parent Signature',
        sealTopText,
        sealBottomText,
        isEnglish: language === 'en',
      });
      if (ok) return;
    }
    void handleShareNativePdf();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="certBgGrad" />
      <View
        nativeID="no-print-header"
        {...webDomProps({ id: 'no-print-header', 'data-print': 'hide' })}
        style={styles.noPrintArea}
      >
        <Header
          title={language === 'gu' ? 'પ્રમાણપત્ર' : language === 'hi' ? 'प्रमाणपत्र' : 'Certificates'}
          showBack={true}
          backHref={from === 'parents' ? '/parents' : '/rewards'}
        />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} nestedScrollEnabled={true}>
        <View style={styles.container}>
          {/* TOP ACCOUNT CERTIFICATE VAULT CONTROLS (Hidden during printing) */}
          <View
            nativeID="no-print-controls"
            {...webDomProps({ id: 'no-print-controls', 'data-print': 'hide' })}
            style={[styles.controlsCard, styles.noPrintArea]}
          >
            {/* Verified Account Student Profile Banner (Read-Only, tamper-proof) */}
            <View style={styles.verifiedProfileBox}>
              <View style={styles.verifiedProfileLeft}>
                <View style={styles.verifiedAvatarCircle}>
                  <UserIcon size={20} color="#0369A1" strokeWidth={2.4} />
                </View>
                <View style={styles.verifiedProfileTextCol}>
                  <View style={styles.verifiedBadgeRow}>
                    <ShieldIcon size={14} color="#047857" strokeWidth={2.5} />
                    <Text style={styles.verifiedBadgeLabel}>
                      {isGuest
                        ? language === 'gu'
                          ? 'ગેસ્ટ પ્રોફાઇલ (એકાઉન્ટમાં લોગિન કરો)'
                          : language === 'hi'
                          ? 'गेस्ट प्रोफाइल (अकाउंट में लॉगिन करें)'
                          : 'Guest Profile (Sign in to save in account)'
                        : language === 'gu'
                        ? 'વેરિફાઇડ એકાઉન્ટ • બાળકના નામે પ્રમાણપત્ર'
                        : language === 'hi'
                        ? 'वेरिफाइड अकाउंट • बच्चे के नाम प्रमाणपत्र'
                        : 'Verified Account • Official Student Record'}
                    </Text>
                  </View>
                  <Text style={styles.verifiedStudentNameText} numberOfLines={1}>
                    {verifiedStudentName}
                  </Text>
                </View>
              </View>

              <View style={styles.earnedSummaryPill}>
                <Text style={styles.earnedSummaryText}>
                  {formatNumberDigits(earnedRecords.length, language)} /{' '}
                  {formatNumberDigits(CERTIFICATE_MILESTONES.length, language)}{' '}
                  {language === 'gu' ? 'મેળવ્યા' : language === 'hi' ? 'प्राप्त' : 'Earned'}
                </Text>
              </View>
            </View>

            {/* Milestone Certificates Selector (Earned + Locked Progress) */}
            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <ClayBadgeToken art={Art.TrophyArt} tone="gold" size={24} />
                <Text style={styles.controlLabel}>
                  {language === 'gu'
                    ? 'તમારા એકાઉન્ટના પ્રમાણપત્રો (અભ્યાસ મુજબ અનલોક થાય છે):'
                    : language === 'hi'
                    ? 'आपके अकाउंट के प्रमाणपत्र (प्रगति के अनुसार अनलॉक):'
                    : 'Account Certificates (Earned by Progress):'}
                </Text>
              </View>

              <View style={styles.chipsGrid}>
                {CERTIFICATE_MILESTONES.map((milestone) => {
                  const rec = earnedById.get(milestone.id);
                  const unlocked = Boolean(rec);
                  const isActive = selectedCertId === milestone.id;
                  const visual = ART_BY_KEY[milestone.artKey];
                  const prog = milestone.getProgress(progress);
                  const title =
                    language === 'gu'
                      ? milestone.titleGu
                      : language === 'hi'
                      ? milestone.titleHi
                      : milestone.titleEn;

                  return (
                    <TouchableOpacity
                      key={milestone.id}
                      style={[
                        styles.milestoneCard,
                        unlocked ? styles.milestoneCardUnlocked : styles.milestoneCardLocked,
                        isActive && (unlocked ? styles.milestoneCardActive : styles.milestoneCardLockedActive),
                      ]}
                      onPress={() => {
                        soundEffects.playBubblePop();
                        setSelectedCertId(milestone.id);
                      }}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                    >
                      <View style={styles.milestoneCardTop}>
                        <View style={!unlocked && { opacity: 0.55 }}>
                          <ClayBadgeToken art={visual.art} tone={visual.tone} size={28} />
                        </View>
                        <View
                          style={[
                            styles.statusTag,
                            unlocked ? styles.statusTagUnlocked : styles.statusTagLocked,
                          ]}
                        >
                          {unlocked ? (
                            <Glyph name="check" size={12} color="#047857" strokeWidth={3} />
                          ) : (
                            <Glyph name="lock" size={12} color="#5F5A8E" strokeWidth={2.5} />
                          )}
                          <Text
                            style={[
                              styles.statusTagText,
                              unlocked ? styles.statusTagTextUnlocked : styles.statusTagTextLocked,
                            ]}
                          >
                            {unlocked
                              ? language === 'gu'
                                ? 'મેળવ્યું'
                                : language === 'hi'
                                ? 'प्राप्त'
                                : 'Earned'
                              : `${formatNumberDigits(prog.current, language)}/${formatNumberDigits(prog.total, language)}`}
                          </Text>
                        </View>
                      </View>
                      <Text
                        style={[
                          styles.milestoneTitle,
                          !unlocked && styles.milestoneTitleLocked,
                          isActive && unlocked && styles.milestoneTitleActive,
                        ]}
                        numberOfLines={2}
                      >
                        {title}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Download PNG & Print A4 Buttons on Web; Print/Save PDF & Share PDF on Native */}
            {isSelectedUnlocked ? (
              Platform.OS === 'web' ? (
                <View style={styles.actionButtonsRow}>
                  <TouchableOpacity
                    style={[styles.actionBtnBase, styles.downloadActionBtn]}
                    onPress={handleDownloadPng}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                  >
                    <Glyph name="download" size={18} color="#FFFFFF" strokeWidth={2.6} />
                    <Text style={styles.actionBtnText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
                      {language === 'gu'
                        ? 'ઇમેજ ડાઉનલોડ (PNG)'
                        : language === 'hi'
                        ? 'इमेज डाउनलोड (PNG)'
                        : 'Download PNG'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtnBase, styles.printActionBtn]}
                    onPress={handlePrint}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                  >
                    <PrinterIcon size={18} color="#FFFFFF" strokeWidth={2.6} />
                    <Text style={styles.actionBtnText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
                      {language === 'gu'
                        ? 'પ્રિન્ટ / PDF (A4)'
                        : language === 'hi'
                        ? 'प्रिंट / PDF (A4)'
                        : 'Print / Save A4 PDF'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.actionButtonsRow}>
                  <TouchableOpacity
                    style={[styles.actionBtnBase, styles.printActionBtn]}
                    onPress={handlePrint}
                    disabled={isExportingPdf}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                  >
                    <PrinterIcon size={18} color="#FFFFFF" strokeWidth={2.6} />
                    <Text style={styles.actionBtnText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
                      {language === 'gu'
                        ? 'પ્રિન્ટ / PDF સેવ'
                        : language === 'hi'
                        ? 'प्रिंट / PDF सेव'
                        : 'Print / Save A4 PDF'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtnBase, styles.downloadActionBtn]}
                    onPress={handleShareNativePdf}
                    disabled={isExportingPdf}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                  >
                    <Glyph name="download" size={18} color="#FFFFFF" strokeWidth={2.6} />
                    <Text style={styles.actionBtnText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
                      {language === 'gu'
                        ? 'PDF શેર કરો'
                        : language === 'hi'
                        ? 'PDF शेयर करें'
                        : 'Share PDF'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )
            ) : (
              <View style={styles.lockedHintBanner}>
                <Glyph name="lock" size={18} color="#B45309" strokeWidth={2.4} />
                <Text style={styles.lockedHintBannerText}>
                  {language === 'gu'
                    ? `આ સર્ટિફિકેટ અનલોક કરવા માટે: ${selectedReqText}`
                    : language === 'hi'
                    ? `यह सर्टिफिकेट अनलॉक करने के लिए: ${selectedReqText}`
                    : `Complete milestone to unlock & download: ${selectedReqText}`}
                </Text>
              </View>
            )}
          </View>

          {/* ============================================================== */}
          {/* CERTIFICATE CANVAS (If Unlocked) OR LOCKED MILESTONE CARD       */}
          {/* ============================================================== */}
          {isSelectedUnlocked ? (
            <View
              nativeID="certificate-print-canvas"
              {...webDomProps({ id: 'certificate-print-canvas' })}
              style={[styles.certificateCanvas, styles.printableArea]}
            >
              {/* Outer Regal Antique Border */}
              <View style={styles.outerRegalBorder}>
                {/* Gap between double borders */}
                <View style={styles.middleBorderGap}>
                  {/* Inner Ornate Gold Border */}
                  <View style={[styles.innerOrnateBorder, isNarrow && styles.innerOrnateBorderNarrow]}>
                    {/* 4 Classic Baroque Corner Flourishes */}
                    <View style={[styles.cornerFlourish, styles.flourishTL]}>
                      <Glyph name="sparkle" size={18} color="#D97706" />
                    </View>
                    <View style={[styles.cornerFlourish, styles.flourishTR]}>
                      <Glyph name="sparkle" size={18} color="#D97706" />
                    </View>
                    <View style={[styles.cornerFlourish, styles.flourishBL]}>
                      <Glyph name="sparkle" size={18} color="#D97706" />
                    </View>
                    <View style={[styles.cornerFlourish, styles.flourishBR]}>
                      <Glyph name="sparkle" size={18} color="#D97706" />
                    </View>

                    {/* Corner Filigree Brackets */}
                    <View style={[styles.cornerBracket, styles.bracketTL]} />
                    <View style={[styles.cornerBracket, styles.bracketTR]} />
                    <View style={[styles.cornerBracket, styles.bracketBL]} />
                    <View style={[styles.cornerBracket, styles.bracketBR]} />

                    {/* Top Academy Coat of Arms / Crest */}
                    <View style={styles.topCrestContainer}>
                      <ExpoImage
                        source={require('../assets/images/brand/clevo_wordmark.webp')}
                        style={styles.certLogo}
                        contentFit="contain"
                        accessibilityLabel="Clevo Kids"
                      />
                      <View style={styles.crestShield}>
                        <Art.TempleArt size={40} />
                      </View>
                      <Text style={styles.academyMainTitle}>
                        {academyTitleText}
                      </Text>
                      <Text style={styles.academySubtitle}>
                        {language === 'gu'
                          ? 'બાળ શિક્ષણ અને સંસ્કાર કેન્દ્ર • માન્યતા પ્રાપ્ત ફાઉન્ડેશન'
                          : language === 'hi'
                          ? 'बाल शिक्षा एवं संस्कार केंद्र • मान्यता प्राप्त फ़ाउंडेशन'
                          : 'FOUNDATION FOR EARLY CHILDHOOD LEARNING & CHARACTER'}
                      </Text>
                      <View style={styles.ornateDivider}>
                        <View style={styles.dividerLine} />
                        <Text style={styles.dividerDiamond}>❖ ✦ ❖</Text>
                        <View style={styles.dividerLine} />
                      </View>
                    </View>

                    {/* Formal Certificate Main Heading */}
                    <View style={styles.headingBlock}>
                      <Text style={[styles.classicHonorific, language === 'en' && styles.fontSerif]}>
                        {language === 'gu'
                          ? 'વિશિષ્ટ સિદ્ધિ અને ઉત્કૃષ્ટતા'
                          : language === 'hi'
                          ? 'विशिष्ट उपलब्धि एवं उत्कृष्टता'
                          : 'HONOR OF MERIT & DISTINCTION'}
                      </Text>
                      <Text
                        style={[
                          styles.certificateBigHeading,
                          isNarrow && styles.certificateBigHeadingNarrow,
                          language === 'en' && styles.fontSerif,
                        ]}
                      >
                        {language === 'gu'
                          ? 'પ્રશંસા અને ગૌરવ પ્રમાણપત્ર'
                          : language === 'hi'
                          ? 'प्रशंसा एवं गौरव प्रमाण पत्र'
                          : 'CERTIFICATE OF EXCELLENCE'}
                      </Text>
                    </View>

                    {/* Formal Conferral Pre-Text */}
                    <Text style={[styles.conferralText, language === 'en' && styles.fontSerif]}>
                      {language === 'gu'
                        ? 'આ સન્માનપૂર્વક પ્રમાણપત્ર ગૌરવ સાથે એનાયત કરવામાં આવે છે'
                        : language === 'hi'
                        ? 'यह सम्मानपूर्वक प्रमाण पत्र गौरव के साथ प्रदान किया जाता है'
                        : 'THIS IS PROUDLY PRESENTED AND CONFERRED UPON'}
                    </Text>

                    {/* Verified Student Full Name */}
                    <View style={styles.studentNameBlock}>
                      <Text
                        style={[
                          styles.studentFullName,
                          isNarrow && styles.studentFullNameNarrow,
                          language === 'en' && styles.fontSerif,
                        ]}
                      >
                        {verifiedStudentName}
                      </Text>
                      <View style={styles.nameFlourishLine}>
                        <View style={styles.flourishUnderline} />
                        <Text style={styles.flourishStar}>★ ✦ ★</Text>
                        <View style={styles.flourishUnderline} />
                      </View>
                    </View>

                    {/* Commendation Citation Text */}
                    <Text style={[styles.citationBody, language === 'en' && styles.fontSerif]}>
                      {language === 'gu'
                        ? 'એમણે ક્લેવો કિડ્સ લર્નિંગ એકેડેમી પર અવિરત ઉત્સાહ, નિયમિત અભ્યાસ અને સખત મહેનત સાથે નીચે દર્શાવેલ સિદ્ધિમાં સંપૂર્ણ શ્રેષ્ઠતા સાબિત કરી છે:'
                        : language === 'hi'
                        ? 'इन्होंने क्लेवो किड्स लर्निंग अकादमी पर निरंतर लगन, नियमित अभ्यास और निष्ठा के साथ निम्नलिखित उपलब्धि में पूर्ण उत्कृष्टता सिद्ध की है:'
                        : 'for demonstrating remarkable enthusiasm, consistent academic dedication, and achieving the official learning milestone in:'}
                    </Text>

                    {/* Achievement Title Box */}
                    <View style={styles.achievementDiplomaCard}>
                      <View style={styles.laurelBranch}>
                        <Art.SproutArt size={30} />
                      </View>
                      <View style={styles.achievementTextCol}>
                        <Text style={[styles.achievementSubjectText, language === 'en' && styles.fontSerif]}>
                          {categoryTitle}
                        </Text>
                        <Text style={styles.achievementBadgeSub}>
                          {categoryBadge}
                        </Text>
                      </View>
                      <View style={styles.laurelBranch}>
                        <Art.SproutArt size={30} />
                      </View>
                    </View>

                    {/* Result & Evaluation Note */}
                    <Text style={[styles.evaluationNote, language === 'en' && styles.fontSerif]}>
                      {language === 'gu'
                        ? 'તમામ પડકારો અને કસોટીઓમાં ઉત્કૃષ્ટ પરિણામ મેળવીને આ સુવર્ણ સન્માન પ્રાપ્ત કર્યું છે.'
                        : language === 'hi'
                        ? 'सभी चुनौतियों और अभ्यासों में उत्कृष्ट परिणाम प्राप्त कर यह स्वर्ण सम्मान अर्जित किया है।'
                        : 'Officially verified and stored in the student account upon completing milestone assessments.'}
                    </Text>

                    {/* BOTTOM AUTHENTICATION: DATE | 3D GOLD SEAL | SIGNATURES */}
                    <View style={[styles.authenticationSection, isNarrow && styles.authenticationSectionNarrow]}>
                      {/* Column 1: Earned Date & Official Certificate ID */}
                      <View style={[styles.authColumnLeft, isNarrow && styles.authColumnNarrow]}>
                        <Text style={styles.authDateValue}>{issuedDateFormatted}</Text>
                        <View style={styles.authUnderline} />
                        <Text style={styles.authLabel}>
                          {language === 'gu' ? 'તારીખ' : language === 'hi' ? 'दिनांक' : 'Date Earned'}
                        </Text>
                        <Text style={styles.serialNumber}>
                          {language === 'gu' ? 'પ્રમાણપત્ર ક્રમાંક' : language === 'hi' ? 'प्रमाणपत्र क्रमांक' : 'Certificate ID'}:{' '}
                          {localizedSerial}
                        </Text>
                      </View>

                      {/* Column 2: Official Gold Rosette Seal with Ribbons */}
                      <View style={[styles.authColumnCenter, isNarrow && styles.authColumnCenterNarrow]}>
                        <View style={styles.ribbonsContainer}>
                          <View style={[styles.ribbonTail, styles.ribbonLeft]} />
                          <View style={[styles.ribbonTail, styles.ribbonRight]} />
                        </View>
                        <View style={styles.rosetteMedalCircle}>
                          <View style={styles.rosetteInnerCircle}>
                            <Text style={styles.rosetteStars}>★ ★ ★</Text>
                            <View style={styles.rosetteIcon}>
                              <Art.MedalArt size={22} />
                            </View>
                            <Text style={styles.rosetteTextTop}>{sealTopText}</Text>
                            <Text style={styles.rosetteTextBottom}>{sealBottomText}</Text>
                          </View>
                        </View>
                      </View>

                      {/* Column 3: Authorized Signatures */}
                      <View style={[styles.authColumnRight, isNarrow && styles.authColumnNarrow]}>
                        <View style={styles.sigWrap}>
                          <Text style={styles.cursiveDirectorSignature}>
                            {directorNameText}
                          </Text>
                          <View style={styles.authUnderline} />
                          <Text style={styles.authLabel}>
                            {language === 'gu' ? 'શિક્ષક / એકેડેમી સંચાલક' : language === 'hi' ? 'अकादमी निदेशक' : 'Academy Director'}
                          </Text>
                        </View>

                        <View style={[styles.sigWrap, { marginTop: 12 }]}>
                          <View style={[styles.authUnderline, { borderStyle: 'dashed' }]} />
                          <Text style={styles.authLabel}>
                            {language === 'gu' ? 'વાલીની સહી' : language === 'hi' ? 'अभिभावक हस्ताक्षर' : 'Parent Signature'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.lockedMilestoneCanvas}>
              <View style={styles.lockedMedalCircle}>
                <ClayBadgeToken
                  art={ART_BY_KEY[selectedMilestone.artKey].art}
                  tone={ART_BY_KEY[selectedMilestone.artKey].tone}
                  size={56}
                />
                <View style={styles.lockedOverlayPin}>
                  <Glyph name="lock" size={16} color="#FFFFFF" strokeWidth={2.8} />
                </View>
              </View>

              <Text style={styles.lockedCanvasTitle}>{categoryTitle}</Text>
              <Text style={styles.lockedCanvasDesc}>{selectedReqText}</Text>

              <View style={styles.lockedProgressBox}>
                <View style={styles.lockedProgressBarBg}>
                  <View style={[styles.lockedProgressBarFill, { width: `${selectedPct}%` }]} />
                </View>
                <Text style={styles.lockedProgressText}>
                  {formatNumberDigits(selectedProg.current, language)} /{' '}
                  {formatNumberDigits(selectedProg.total, language)} ({formatNumberDigits(selectedPct, language)}%)
                </Text>
              </View>

              <TouchableOpacity
                style={styles.startLearningBtn}
                onPress={() => {
                  soundEffects.playBubblePop();
                  router.push(
                    selectedMilestone.id === 'cert-games-champion' ? '/games' : '/subjects'
                  );
                }}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Glyph name="next" size={18} color="#1F5A14" strokeWidth={2.8} />
                <Text style={styles.startLearningBtnText}>
                  {selectedMilestone.id === 'cert-games-champion'
                    ? language === 'gu'
                      ? 'રમતો રમવાનું શરૂ કરો'
                      : language === 'hi'
                      ? 'खेल खेलना शुरू करें'
                      : 'Play Games to Unlock'
                    : language === 'gu'
                    ? 'અભ્યાસ શરૂ કરો'
                    : language === 'hi'
                    ? 'सीखना शुरू करें'
                    : 'Start Learning to Unlock'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>

      <GuestLimitationModal
        visible={showGuestLimitModal}
        limitType="certificate"
        language={language}
        onClose={() => setShowGuestLimitModal(false)}
      />
      {dialog}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  noPrintArea: {},
  scrollContent: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 960,
    paddingHorizontal: 12,
  },

  /* CONTROLS CARD */
  controlsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#2B2757',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
    gap: 14,
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  verifiedProfileBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 4,
    borderBottomColor: '#E6DCF2',
  },
  verifiedProfileLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 200,
  },
  verifiedAvatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#E0F2FE',
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedProfileTextCol: {
    flex: 1,
    gap: 2,
  },
  verifiedBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  verifiedBadgeLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#047857',
  },
  verifiedStudentNameText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#2B2757',
  },
  earnedSummaryPill: {
    backgroundColor: '#FEF3C7',
    borderWidth: 2,
    borderColor: '#FDE68A',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: 4,
    borderBottomColor: '#FED636',
  },
  earnedSummaryText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#B45309',
  },

  inputGroup: {
    gap: 10,
  },
  controlLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2B2757',
    flex: 1,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  milestoneCard: {
    flexGrow: 1,
    flexBasis: 220,
    minWidth: 155,
    borderRadius: 20,
    borderWidth: 2,
    padding: 12,
    gap: 8,
    borderBottomWidth: 5,
  },
  milestoneCardUnlocked: {
    backgroundColor: '#FFFBEA',
    borderColor: '#FFE28A',
    borderBottomColor: '#EDBE45',
  },
  milestoneCardLocked: {
    backgroundColor: '#FFFFFF',
    borderColor: '#F3EDFA',
    opacity: 1,
    borderBottomColor: '#E6DCF2',
  },
  milestoneCardActive: {
    backgroundColor: '#E8F7FF',
    borderColor: '#8ED7FF',
    borderWidth: 2.5,
    borderBottomColor: '#2D93D6',
  },
  milestoneCardLockedActive: {
    backgroundColor: '#FFF4CF',
    borderColor: '#FFD84A',
    borderWidth: 2.5,
    borderBottomColor: '#D9A000',
  },
  milestoneCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusTagUnlocked: {
    backgroundColor: '#D1FAE5',
    borderColor: '#A7F3D0',
  },
  statusTagLocked: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E3D8F1',
  },
  statusTagText: {
    fontSize: 15,
    fontWeight: '500',
  },
  statusTagTextUnlocked: {
    color: '#047857',
  },
  statusTagTextLocked: {
    color: '#5F5A8E',
  },
  milestoneTitle: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '500',
    color: '#2B2757',
  },
  milestoneTitleLocked: {
    color: '#5F5A8E',
  },
  milestoneTitleActive: {
    color: '#1D4ED8',
  },

  actionButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionBtnBase: {
    flex: 1,
    minWidth: 160,
    minHeight: 52,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  downloadActionBtn: {
    backgroundColor: '#0369A1',
    shadowColor: '#0369A1',
  },
  printActionBtn: {
    backgroundColor: '#047857',
    shadowColor: '#047857',
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontWeight: '500',
    fontSize: 15,
  },
  lockedHintBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF3C7',
    borderWidth: 2,
    borderColor: '#FDE68A',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 4,
    borderBottomColor: '#FED636',
  },
  lockedHintBannerText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
    color: '#92400E',
  },

  /* LOCKED MILESTONE PREVIEW CARD */
  lockedMilestoneCanvas: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    paddingVertical: 32,
    paddingHorizontal: 22,
    alignItems: 'center',
    gap: 12,
    shadowColor: '#784820',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  lockedMedalCircle: {
    position: 'relative',
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  lockedOverlayPin: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#5F5A8E',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedCanvasTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#2B2757',
    textAlign: 'center',
  },
  lockedCanvasDesc: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '700',
    color: '#5F5A8E',
    textAlign: 'center',
    maxWidth: 420,
  },
  lockedProgressBox: {
    width: '100%',
    maxWidth: 340,
    gap: 6,
    marginTop: 4,
  },
  lockedProgressBarBg: {
    height: 12,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    borderBottomWidth: 4,
    borderBottomColor: '#90A7C7',
  },
  lockedProgressBarFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#F59E0B',
    borderBottomWidth: 6,
    borderBottomColor: '#835302',
  },
  lockedProgressText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#B45309',
    textAlign: 'center',
  },
  startLearningBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#7FD86C',
    paddingHorizontal: 24,
    minHeight: 52,
    borderRadius: 999,
    borderBottomWidth: 6,
    borderBottomColor: '#46A835',
    borderTopWidth: 2,
    borderTopColor: '#A5E496',
  },
  startLearningBtnText: {
    color: '#1F5A14',
    fontSize: 15,
    fontWeight: '900',
  },

  /* ============================================================== */
  /* CLASSIC CERTIFICATE CANVAS & ORNATE BORDERS                    */
  /* ============================================================== */
  certificateCanvas: {
    width: '100%',
    backgroundColor: '#FFFDF9',
    borderRadius: 8,
    shadowColor: '#2B2757',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 8,
    overflow: 'hidden',
  },
  printableArea: {},
  outerRegalBorder: {
    borderWidth: 6,
    borderColor: '#854D0E',
    padding: 6,
    backgroundColor: '#FFFDF9',
  },
  middleBorderGap: {
    borderWidth: 1.5,
    borderColor: '#CA8A04',
    padding: 4,
    backgroundColor: '#FFFDF9',
  },
  innerOrnateBorder: {
    borderWidth: 2.5,
    borderColor: '#B45309',
    borderRadius: 4,
    paddingTop: 24,
    paddingBottom: 44,
    paddingHorizontal: 22,
    backgroundColor: '#FFFEFA',
    position: 'relative',
    alignItems: 'center',
  },
  innerOrnateBorderNarrow: {
    paddingTop: 18,
    paddingBottom: 34,
    paddingHorizontal: 12,
  },

  cornerFlourish: {
    position: 'absolute',
    zIndex: 10,
  },
  flourishTL: { top: 8, left: 8 },
  flourishTR: { top: 8, right: 8 },
  flourishBL: { bottom: 8, left: 8 },
  flourishBR: { bottom: 8, right: 8 },

  cornerBracket: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderColor: '#D97706',
  },
  bracketTL: { top: 6, left: 6, borderTopWidth: 2, borderLeftWidth: 2 },
  bracketTR: { top: 6, right: 6, borderTopWidth: 2, borderRightWidth: 2 },
  bracketBL: { bottom: 6, left: 6, borderBottomWidth: 2, borderLeftWidth: 2 },
  bracketBR: { bottom: 6, right: 6, borderBottomWidth: 2, borderRightWidth: 2 },

  certLogo: {
    height: 34,
    aspectRatio: 720 / 159,
    marginBottom: 6,
  },
  topCrestContainer: {
    alignItems: 'center',
    marginBottom: 10,
  },
  crestShield: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FEF3C7',
    borderWidth: 2,
    borderColor: '#D97706',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    shadowColor: '#B45309',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    borderBottomWidth: 6,
    borderBottomColor: '#8C4B00',
  },
  academyMainTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2B2757',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  academySubtitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5F5A8E',
    letterSpacing: 0.5,
    marginTop: 2,
    textAlign: 'center',
  },
  ornateDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    width: 260,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#CBD5E1',
  },
  dividerDiamond: {
    fontSize: 13,
    color: '#D97706',
    fontWeight: '700',
  },

  headingBlock: {
    alignItems: 'center',
    marginVertical: 6,
  },
  classicHonorific: {
    fontSize: 13,
    fontWeight: '700',
    color: '#7C77A8',
    letterSpacing: 2.5,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  certificateBigHeading: {
    fontSize: 26,
    fontWeight: '900',
    color: '#78350F',
    textAlign: 'center',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  certificateBigHeadingNarrow: {
    fontSize: 20,
    letterSpacing: 0.8,
  },

  conferralText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#5F5A8E',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 6,
  },

  studentNameBlock: {
    alignItems: 'center',
    marginVertical: 4,
  },
  studentFullName: {
    fontSize: 30,
    fontWeight: '900',
    color: '#2B2757',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  studentFullNameNarrow: {
    fontSize: 24,
  },
  nameFlourishLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: 220,
    marginTop: 2,
  },
  flourishUnderline: {
    flex: 1,
    height: 1.5,
    backgroundColor: '#B45309',
  },
  flourishStar: {
    fontSize: 13,
    color: '#D97706',
  },

  citationBody: {
    fontSize: 15,
    color: '#5F5A8E',
    textAlign: 'center',
    lineHeight: 21,
    maxWidth: 620,
    marginVertical: 6,
    paddingHorizontal: 12,
  },

  achievementDiplomaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FDE68A',
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginVertical: 6,
    gap: 8,
    maxWidth: 640,
    borderBottomWidth: 4,
    borderBottomColor: '#FED636',
  },
  laurelBranch: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  achievementTextCol: {
    alignItems: 'center',
    flex: 1,
  },
  achievementSubjectText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#92400E',
    textAlign: 'center',
  },
  achievementBadgeSub: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B45309',
    marginTop: 1,
  },

  evaluationNote: {
    fontSize: 13,
    color: '#5F5A8E',
    textAlign: 'center',
    fontStyle: 'italic',
    marginBottom: 16,
    maxWidth: 580,
  },

  authenticationSection: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 16,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3EDFA',
  },
  authenticationSectionNarrow: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: 6,
  },
  authColumnNarrow: {
    flex: 0,
    alignItems: 'center',
    width: '100%',
    paddingLeft: 0,
  },
  authColumnCenterNarrow: {
    marginVertical: 6,
  },

  authColumnLeft: {
    flex: 1,
    alignItems: 'flex-start',
    paddingLeft: 6,
    paddingBottom: 2,
  },
  authDateValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2B2757',
    marginBottom: 4,
  },
  authUnderline: {
    width: '100%',
    maxWidth: 140,
    height: 1.5,
    backgroundColor: '#7C77A8',
    marginBottom: 3,
  },
  authLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5F5A8E',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  serialNumber: {
    fontSize: 13,
    fontWeight: '700',
    color: '#7C77A8',
    marginTop: 4,
  },

  authColumnCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginHorizontal: 10,
  },
  ribbonsContainer: {
    position: 'absolute',
    bottom: -18,
    width: 60,
    height: 36,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    zIndex: 1,
  },
  ribbonTail: {
    width: 14,
    height: 32,
    backgroundColor: '#991B1B',
    borderWidth: 1,
    borderColor: '#D97706',
    borderTopWidth: 0,
  },
  ribbonLeft: {
    transform: [{ rotate: '-14deg' }],
  },
  ribbonRight: {
    transform: [{ rotate: '14deg' }],
  },
  rosetteMedalCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: '#D97706',
    borderWidth: 3,
    borderColor: '#78350F',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#78350F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 6,
    zIndex: 5,
    borderBottomWidth: 6,
    borderBottomColor: '#73310B',
  },
  rosetteInnerCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#FEF3C7',
    borderWidth: 2,
    borderColor: '#B45309',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 6,
    borderBottomColor: '#7C3703',
  },
  rosetteStars: {
    fontSize: 13,
    color: '#B45309',
    fontWeight: '700',
    letterSpacing: 1,
  },
  rosetteIcon: {
    marginVertical: -1,
  },
  rosetteTextTop: {
    fontSize: 13,
    fontWeight: '700',
    color: '#78350F',
    letterSpacing: 0.5,
  },
  rosetteTextBottom: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
    letterSpacing: 0.5,
  },

  authColumnRight: {
    flex: 1,
    alignItems: 'flex-end',
  },
  sigWrap: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 150,
  },
  cursiveDirectorSignature: {
    fontSize: 15,
    fontWeight: '700',
    fontStyle: 'italic',
    color: '#1E3A8A',
    marginBottom: 2,
  },
  fontSerif: {
    fontFamily: Platform.OS === 'web' ? "'Cinzel', 'Playfair Display', Georgia, serif" : undefined,
  },
});
