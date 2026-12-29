import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Circle, Polygon } from 'react-native-svg';
import { colors } from '../src/theme/colors';
import { spacing, radii } from '../src/theme/spacing';
import { Header } from '../src/components/Header';
import { BottomNav } from '../src/components/BottomNav';
import { soundEffects } from '../src/services/soundEffects';
import { useApp } from '../src/context/AppContext';
import { GuestLimitationModal } from '../src/components/common/GuestLimitationModal';
import { toHiDigits, toGujDigits, formatNumberDigits } from '../src/utils/languageData';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { useKidDialog } from '../src/components/fun';
import * as Art from '../src/components/art3d/Art3D';
import { CloudEntrance } from '../src/components/cloud/primitives';
import { buildWorksheetPdfHtml, printPdfHtml, shareGeneratedPdf } from '../src/utils/pdfExport';
import { Text as CloudBaseText, StyleSheet as CloudSheet, type TextProps as CloudTextBaseProps } from 'react-native';
import { scriptOf as cloudScriptOf } from '../src/components/cloud/CloudText';
import { cloudFont, cloudColors, cloudShadow, cloudTints, cloudGradients, type CloudWeight } from '../src/theme/cloudTheme';

// Cloud Glass type: maps each style's fontWeight onto the bundled Montserrat / Anek Gujarati face
// (Hindi keeps the system face), so text never gets a fake-bold weight on top of a Cloud font.
const CLOUD_WEIGHT: Record<string, CloudWeight> = {
  '100': 'medium', '200': 'medium', '300': 'medium', '400': 'medium', normal: 'medium', '500': 'medium',
  '600': 'semibold', '700': 'bold', bold: 'bold', '800': 'extrabold', '900': 'extrabold',
};
const CText: React.FC<CloudTextBaseProps> = ({ style, children, ...rest }) => {
  const flat = CloudSheet.flatten(style) || {};
  const lang = cloudScriptOf(children);
  const face = cloudFont(CLOUD_WEIGHT[String(flat.fontWeight ?? '600')] ?? 'semibold', lang);
  return (
    <CloudBaseText {...rest} style={[style, face, lang !== 'hi' && cloudNoWeight]}>
      {children}
    </CloudBaseText>
  );
};
const cloudNoWeight = { fontWeight: 'normal' as const };

type WorksheetType = 'kakko' | 'numbers' | 'ghadiya' | 'coloring';

/* Black & White Clean Outline Illustrations for Kids Coloring Worksheet */
function AppleOutline({ size = 96 }: { size?: number }) {
  return (
    <Svg viewBox="0 0 120 120" width={size} height={size}>
      {/* Stem */}
      <Path
        d="M60,30 Q62,14 70,10"
        fill="none"
        stroke="#1F2340"
        strokeWidth={4}
        strokeLinecap="round"
      />
      {/* Leaf */}
      <Path
        d="M62,25 Q82,12 90,26 Q76,36 62,25 Z"
        fill="#FFFFFF"
        stroke="#1F2340"
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <Path d="M65,25 Q76,23 84,25" fill="none" stroke="#1F2340" strokeWidth={1.8} strokeLinecap="round" />
      {/* Apple Body */}
      <Path
        d="M60,34 C44,24 18,32 18,62 C18,90 38,108 52,106 C57,105 60,103 60,103 C60,103 63,105 68,106 C82,108 102,90 102,62 C102,32 76,24 60,34 Z"
        fill="#FFFFFF"
        stroke="#1F2340"
        strokeWidth={3.2}
        strokeLinejoin="round"
      />
      {/* Subtle Shine + Friendly Face */}
      <Path d="M30,48 Q26,59 29,71" fill="none" stroke="#1F2340" strokeWidth={2.2} strokeLinecap="round" />
      <Circle cx="46" cy="62" r="3.5" fill="#1F2340" />
      <Circle cx="74" cy="62" r="3.5" fill="#1F2340" />
      <Path d="M50,74 Q60,83 70,74" fill="none" stroke="#1F2340" strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
}

function MangoOutline({ size = 96 }: { size?: number }) {
  return (
    <Svg viewBox="0 0 120 120" width={size} height={size}>
      {/* Mango Stem */}
      <Path
        d="M60,23 Q63,11 71,8"
        fill="none"
        stroke="#1F2340"
        strokeWidth={4}
        strokeLinecap="round"
      />
      {/* Mango Leaf */}
      <Path
        d="M62,20 Q84,10 92,24 Q77,33 62,20 Z"
        fill="#FFFFFF"
        stroke="#1F2340"
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <Path d="M65,20 Q78,19 86,23" fill="none" stroke="#1F2340" strokeWidth={1.8} strokeLinecap="round" />
      {/* Iconic Curved Mango Silhouette */}
      <Path
        d="M60,22 C88,22 98,42 94,66 C90,88 70,102 48,108 C34,111 22,104 26,93 C30,83 34,76 31,62 C27,44 38,22 60,22 Z"
        fill="#FFFFFF"
        stroke="#1F2340"
        strokeWidth={3.2}
        strokeLinejoin="round"
      />
      {/* Subtle Shine + Cute Face */}
      <Path d="M81,42 Q85,56 81,70" fill="none" stroke="#1F2340" strokeWidth={2.2} strokeLinecap="round" />
      <Circle cx="53" cy="56" r="3.5" fill="#1F2340" />
      <Circle cx="73" cy="56" r="3.5" fill="#1F2340" />
      <Path d="M56,67 Q63,74 70,67" fill="none" stroke="#1F2340" strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
}

function LionOutline({ size = 96 }: { size?: number }) {
  return (
    <Svg viewBox="0 0 120 120" width={size} height={size}>
      {/* Symmetrical Scalloped Lion Mane */}
      <Path
        d="M60,14 Q74,10 80,22 Q94,20 96,34 Q108,42 104,56 Q112,70 100,82 Q102,96 86,98 Q76,110 60,106 Q44,110 34,98 Q18,96 20,82 Q8,70 16,56 Q12,42 24,34 Q26,20 40,22 Q46,10 60,14 Z"
        fill="#FFFFFF"
        stroke="#1F2340"
        strokeWidth={3.2}
        strokeLinejoin="round"
      />
      {/* Ears Behind Face */}
      <Circle cx="36" cy="36" r="10" fill="#FFFFFF" stroke="#1F2340" strokeWidth={2.8} />
      <Circle cx="36" cy="36" r="5" fill="#FFFFFF" stroke="#1F2340" strokeWidth={1.8} />
      <Circle cx="84" cy="36" r="10" fill="#FFFFFF" stroke="#1F2340" strokeWidth={2.8} />
      <Circle cx="84" cy="36" r="5" fill="#FFFFFF" stroke="#1F2340" strokeWidth={1.8} />
      {/* Lion Face */}
      <Circle cx="60" cy="64" r="30" fill="#FFFFFF" stroke="#1F2340" strokeWidth={3} />
      {/* Eyes, Nose, Mouth & Whiskers */}
      <Circle cx="49" cy="58" r="3.5" fill="#1F2340" />
      <Circle cx="71" cy="58" r="3.5" fill="#1F2340" />
      <Polygon points="54,66 66,66 60,73" fill="#1F2340" />
      <Path d="M60,73 L60,78 M50,78 Q55,84 60,78 Q65,84 70,78" fill="none" stroke="#1F2340" strokeWidth={2.2} strokeLinecap="round" />
      <Path d="M40,68 L28,65 M40,73 L28,74 M80,68 L92,65 M80,73 L92,74" stroke="#1F2340" strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function ElephantOutline({ size = 96 }: { size?: number }) {
  return (
    <Svg viewBox="0 0 120 120" width={size} height={size}>
      {/* Big Floppy Ears Behind Head */}
      <Path
        d="M42,30 C16,14 8,54 22,72 C32,82 44,74 44,58 Z"
        fill="#FFFFFF"
        stroke="#1F2340"
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <Path
        d="M38,36 C21,25 17,52 26,64 C32,70 39,65 39,55 Z"
        fill="#FFFFFF"
        stroke="#1F2340"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path
        d="M78,30 C104,14 112,54 98,72 C88,82 76,74 76,58 Z"
        fill="#FFFFFF"
        stroke="#1F2340"
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <Path
        d="M82,36 C99,25 103,52 94,64 C88,70 81,65 81,55 Z"
        fill="#FFFFFF"
        stroke="#1F2340"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {/* Sitting Body */}
      <Path
        d="M36,64 C28,74 28,98 36,108 L84,108 C92,98 92,74 84,64 Z"
        fill="#FFFFFF"
        stroke="#1F2340"
        strokeWidth={3}
        strokeLinejoin="round"
      />
      {/* Front Legs */}
      <Path
        d="M33,86 C31,97 34,110 46,110 C56,110 58,97 56,86 Z"
        fill="#FFFFFF"
        stroke="#1F2340"
        strokeWidth={2.8}
        strokeLinejoin="round"
      />
      <Path
        d="M64,86 C62,97 64,110 74,110 C86,110 89,97 87,86 Z"
        fill="#FFFFFF"
        stroke="#1F2340"
        strokeWidth={2.8}
        strokeLinejoin="round"
      />
      <Circle cx="39" cy="106" r="1.8" fill="#1F2340" />
      <Circle cx="45" cy="106" r="1.8" fill="#1F2340" />
      <Circle cx="51" cy="106" r="1.8" fill="#1F2340" />
      <Circle cx="69" cy="106" r="1.8" fill="#1F2340" />
      <Circle cx="75" cy="106" r="1.8" fill="#1F2340" />
      <Circle cx="81" cy="106" r="1.8" fill="#1F2340" />
      {/* Head */}
      <Circle cx="60" cy="48" r="25" fill="#FFFFFF" stroke="#1F2340" strokeWidth={3.2} />
      {/* Eyes with Shine */}
      <Circle cx="48" cy="43" r="3.8" fill="#1F2340" />
      <Circle cx="49" cy="42" r="1.3" fill="#FFFFFF" />
      <Circle cx="72" cy="43" r="3.8" fill="#1F2340" />
      <Circle cx="73" cy="42" r="1.3" fill="#FFFFFF" />
      {/* Seamless Open-Top Curled Trunk */}
      <Path
        d="M53,54 C52,70 50,86 62,88 C74,89 75,78 70,74 C67,72 65,77 62,77 C58,77 63,66 64,54 Z"
        fill="#FFFFFF"
        stroke="none"
      />
      <Path
        d="M53,54 C52,70 50,86 62,88 C74,89 75,78 70,74 C67,72 65,77 62,77 C58,77 63,66 64,54"
        fill="none"
        stroke="#1F2340"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M55,63 Q59,65 62,63" fill="none" stroke="#1F2340" strokeWidth={2} strokeLinecap="round" />
      <Path d="M54,71 Q58,73 61,71" fill="none" stroke="#1F2340" strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

/** Clay colour + 3D art of each worksheet tab (visual only). */
const SHEET_TAB_LOOK: Record<string, { art: React.FC<{ size?: number }>; c: string; hi: string; d: string; ink: string; tint: string }> = {
  kakko: { art: Art.WordTilesArt, c: '#FFB547', hi: '#FFCE85', d: '#D98318', ink: '#6B3300', tint: '#FFF0D9' },
  numbers: { art: Art.MathJellyArt, c: '#5CC6FF', hi: '#8ED7FF', d: '#2D93D6', ink: '#0B4A75', tint: '#E3F5FF' },
  ghadiya: { art: Art.StarArt, c: '#7FD86C', hi: '#A5E496', d: '#46A835', ink: '#1F5A14', tint: '#E8F8E3' },
  coloring: { art: Art.PaletteArt, c: '#FF8DB0', hi: '#FFB1C9', d: '#D95C86', ink: '#7A1840', tint: '#FFE8EF' },
};

export default function WorksheetsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isCompactPhone = width < 380;
  const letterBoxWidth: `${number}%` = width >= 900 ? '18.5%' : width > 600 ? '23%' : '47.5%';
  const ghadiyaColWidth: `${number}%` = width > 760 ? '18.6%' : width > 480 ? '31.2%' : '48%';
  const coloringCardWidth: `${number}%` = width >= 340 ? '48%' : '100%';
  const coloringArtSize = isCompactPhone ? 84 : 104;
  const { language, ageGroup, isGuest } = useApp();
  const { dialog, notify } = useKidDialog();
  const [showGuestLimitModal, setShowGuestLimitModal] = useState(false);
  const [selectedSheet, setSelectedSheet] = useState<WorksheetType>(
    ageGroup === '6-8' ? 'ghadiya' : ageGroup === '4-6' ? 'numbers' : 'kakko'
  );
  const [ghadiyaMode, setGhadiyaMode] = useState<'blank' | 'filled'>('blank');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const buildWorksheetHtml = () => {
    const title =
      selectedSheet === 'kakko'
        ? language === 'gu'
          ? 'ગુજરાતી મૂળાક્ષરો (કક્કો) ઘૂંટો અને લખો'
          : language === 'hi'
            ? 'वर्णमाला अक्षर अभ्यास करें और लिखें'
            : 'English Alphabet (A to Z) - Trace & Write'
        : selectedSheet === 'numbers'
          ? language === 'gu'
            ? 'ગુજરાતી અંકો ૧ થી ૨૦ ઘૂંટો અને ગણો'
            : language === 'hi'
              ? 'संख्याएँ १ से २० लिखें और गिनें'
              : 'Numbers 1 to 20 - Trace, Count & Write'
          : selectedSheet === 'ghadiya'
            ? ghadiyaMode === 'blank'
              ? language === 'gu'
                ? 'ઘડિયા પ્રેક્ટિસ વર્કશીટ (૧ થી ૧૦ ના ઘડિયા)'
                : language === 'hi'
                  ? 'पहाड़े अभ्यास वर्कशीट (१ से १०)'
                  : 'Multiplication Practice Worksheet (1 to 10)'
              : language === 'gu'
                ? 'ઘડિયા સંદર્ભ ચાર્ટ (૧ થી ૧૦ ના ઘડિયા)'
                : language === 'hi'
                  ? 'पहाड़े संदर्भ चार्ट (१ से १०)'
                  : 'Multiplication Reference Chart (1 to 10)'
            : language === 'gu'
              ? 'સુંદર ચિત્રોમાં મનગમતા રંગો પૂરો'
              : language === 'hi'
                ? 'सुंदर चित्रों में मनपसंद रंग भरें'
                : 'Color the Fun Pictures with Beautiful Colors';

    return buildWorksheetPdfHtml({
      kind: selectedSheet,
      language,
      ageGroup,
      ghadiyaMode,
      brandLine:
        language === 'gu'
          ? 'Clevo Kids • ગુજરાતી બાળશિક્ષણ'
          : language === 'hi'
            ? 'Clevo Kids • बाल शिक्षण'
            : 'Clevo Kids • Early Learning Academy',
      title,
      nameLabel: language === 'gu' ? 'નામ: ____________________' : language === 'hi' ? 'नाम: ____________________' : 'Name: ____________________',
      dateLabel: language === 'gu' ? 'તારીખ: __________________' : language === 'hi' ? 'दिनांक: __________________' : 'Date: ____________________',
      instructionText:
        selectedSheet === 'ghadiya' && ghadiyaMode === 'blank'
          ? language === 'gu'
            ? 'સૂચના: દરેક દાખલો ગણો અને ખાલી બોક્સ [  ] માં સાચો જવાબ લખો.'
            : language === 'hi'
              ? 'निर्देश: प्रत्येक सवाल हल करें और खाली बॉक्स [  ] में सही उत्तर लिखें।'
              : 'Instructions: Solve each problem and write the answer inside the box [  ].'
          : undefined,
      footerPraise:
        language === 'gu'
          ? 'સરસ પ્રયત્ન!'
          : language === 'hi'
            ? 'बहुत अच्छा प्रयास!'
            : 'Great Job! (Good Effort!)',
      footerSignature:
        language === 'gu'
          ? 'શિક્ષક / વાલીની સહી: _________________'
          : language === 'hi'
            ? 'शिक्षक / अभिभावक के हस्ताक्षर: _________________'
            : 'Teacher / Parent Signature: _________________',
      alphabetLetters,
      numbersList,
      formatDigits: (v) => formatNumberDigits(v, language),
      getTableHeading: (tNum) =>
        language === 'gu'
          ? `${toGujDigits(tNum)} નો ઘડિયો`
          : language === 'hi'
            ? `${toHiDigits(tNum)} का पहाड़ा`
            : `Table of ${tNum}`,
      coloringItems: [
        {
          key: 'apple',
          label: language === 'gu' ? 'સફરજન' : language === 'hi' ? 'सेब' : 'Apple',
          hint: language === 'gu' ? 'લાલ રંગ પૂરો' : language === 'hi' ? 'लाल रंग भरें' : 'Color with Red',
        },
        {
          key: 'mango',
          label: language === 'gu' ? 'કેરી' : language === 'hi' ? 'आम' : 'Mango',
          hint: language === 'gu' ? 'પીળો રંગ પૂરો' : language === 'hi' ? 'पीला रंग भरें' : 'Color with Yellow',
        },
        {
          key: 'lion',
          label: language === 'gu' ? 'સિંહ' : language === 'hi' ? 'शेर' : 'Lion',
          hint: language === 'gu' ? 'કેસરી રંગ પૂરો' : language === 'hi' ? 'केसरिया रंग भरें' : 'Color with Orange',
        },
        {
          key: 'elephant',
          label: language === 'gu' ? 'હાથી' : language === 'hi' ? 'हाथी' : 'Elephant',
          hint: language === 'gu' ? 'રાખોડી રંગ પૂરો' : language === 'hi' ? 'स्लेटी रंग भरें' : 'Color with Gray',
        },
      ],
    });
  };

  const showPdfError = (status: 'unavailable' | 'permission-denied' | 'failed') => {
    notify({
      emblem: '📄',
      tone: 'coral',
      title: language === 'gu' ? 'PDF બની શકી નહીં' : language === 'hi' ? 'PDF तैयार नहीं हो सकी' : 'Could Not Export PDF',
      message:
        status === 'permission-denied'
          ? language === 'gu'
            ? 'ફાઇલ સાચવવા માટે ઉપકરણની મંજૂરી નકારવામાં આવી છે. કૃપા કરીને ફરી પ્રયાસ કરો.'
            : language === 'hi'
              ? 'फ़ाइल सहेजने की अनुमति अस्वीकार की गई है। कृपया पुनः प्रयास करें।'
              : 'Permission was denied while saving the PDF file. Please try again.'
          : status === 'unavailable'
            ? language === 'gu'
              ? 'આ ઉપકરણ પર PDF પ્રિન્ટ/શેર ઉપલબ્ધ નથી.'
              : language === 'hi'
                ? 'इस डिवाइस पर PDF प्रिंट/शेयर उपलब्ध नहीं है।'
                : 'PDF printing or sharing is not available on this device.'
            : language === 'gu'
              ? 'વર્કશીટ PDF બનાવતી વખતે ભૂલ આવી. કૃપા કરીને ફરી પ્રયાસ કરો.'
              : language === 'hi'
                ? 'वर्कशीट PDF बनाते समय त्रुटि हुई। कृपया पुनः प्रयास करें।'
                : 'Could not generate the worksheet PDF right now. Please try again.',
      okText: language === 'gu' ? 'ઠીક છે' : language === 'hi' ? 'ठीक है' : 'Got It!',
    });
  };

  const handlePrint = async () => {
    soundEffects.playTadaaa();
    if (isGuest) {
      setShowGuestLimitModal(true);
      return;
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
      return;
    }
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const html = buildWorksheetHtml();
      const outcome = await printPdfHtml(html, 'portrait');
      if (!outcome.ok && outcome.status !== 'cancelled') {
        showPdfError(outcome.status);
      }
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleSharePdf = async () => {
    soundEffects.playTadaaa();
    if (isGuest) {
      setShowGuestLimitModal(true);
      return;
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
      return;
    }
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const html = buildWorksheetHtml();
      const outcome = await shareGeneratedPdf(html, {
        filePrefix: `ClevoKids_Worksheet_${selectedSheet}_${language}`,
        dialogTitle:
          language === 'gu'
            ? 'ક્લેવો કિડ્સ વર્કશીટ PDF'
            : language === 'hi'
              ? 'क्लेवो किड्स वर्कशीट PDF'
              : 'Clevo Kids Worksheet PDF',
        landscape: false,
      });
      if (!outcome.ok && outcome.status !== 'cancelled') {
        showPdfError(outcome.status);
      }
    } finally {
      setIsExportingPdf(false);
    }
  };

  const alphabetLetters =
    language === 'hi'
      ? [
          'अ', 'आ', 'इ', 'ई', 'उ', 'ऊ', 'ए', 'ऐ', 'ओ', 'औ',
          'क', 'ख', 'ग', 'घ', 'च', 'छ', 'ज', 'झ', 'ट', 'ठ',
          'ड', 'ढ', 'ण', 'त', 'थ', 'द', 'ध', 'न', 'प', 'फ',
          'ब', 'भ', 'म', 'य', 'र', 'ल', 'व', 'श', 'ष', 'स', 'ह'
        ]
      : language === 'en'
      ? [
          'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J',
          'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T',
          'U', 'V', 'W', 'X', 'Y', 'Z'
        ]
      : [
          'ક', 'ખ', 'ગ', 'ઘ', 'ચ', 'છ', 'જ', 'ઝ',
          'ટ', 'ઠ', 'ડ', 'ઢ', 'ણ', 'ત', 'થ', 'દ',
          'ધ', 'ન', 'પ', 'ફ', 'બ', 'ભ', 'મ', 'ય',
          'ર', 'લ', 'વ', 'શ', 'ષ', 'સ', 'હ', 'ળ', 'ક્ષ', 'જ્ઞ'
        ];

  const numbersList =
    language === 'hi'
      ? ['१', '२', '३', '४', '५', '६', '७', '८', '९', '१०', '११', '१२', '१३', '१४', '१५', '१६', '१७', '१८', '१९', '२०']
      : language === 'en'
      ? ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20']
      : ['૧', '૨', '૩', '૪', '૫', '૬', '૭', '૮', '૯', '૧૦', '૧૧', '૧૨', '૧૩', '૧૪', '૧૫', '૧૬', '૧૭', '૧૮', '૧૯', '૨૦'];

  const screenTitle =
    language === 'gu'
      ? 'વર્કશીટ્સ'
      : language === 'hi'
      ? 'वर्कशीट्स'
      : 'Worksheets';

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="worksheetsBgGrad" />
      <Header title={screenTitle} showBack={true} backHref="/home" />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Top Description & Action Bar */}
        <View style={styles.headerBanner}>
          <View style={styles.bannerTopRow}>
          <View style={styles.bannerArtBubble}>
            <Art.PencilArt size={58} />
          </View>
          <View style={styles.headerBannerTextCol}>
            <CText style={styles.headerBannerTitle}>
              {language === 'gu'
                ? 'ઘરે પેન્સિલથી પ્રેક્ટિસ માટે વર્કશીટ'
                : language === 'hi'
                ? 'घर पर पेंसिल अभ्यास के लिए वर्कशीट'
                : 'Worksheets for Pencil Practice at Home'}
            </CText>
            <CText style={styles.headerBannerSub}>
              {language === 'gu'
                ? 'વાલીઓ ૧-ક્લિકમાં A4 પેપર પર પ્રિન્ટ કરી શકે છે અથવા PDF તરીકે સેવ અને શેર કરી શકે છે.'
                : language === 'hi'
                  ? 'अभिभावक १-क्लिक में A4 पेपर पर प्रिंट कर सकते हैं या PDF के रूप में सेव और शेयर कर सकते हैं।'
                  : 'Parents can print on A4 paper, save as PDF, or share the worksheet PDF in 1 click.'}
            </CText>
          </View>
          </View>
          <View style={styles.bannerActionsRow}>
            <TouchableOpacity
              style={[styles.printBtn, isExportingPdf && styles.btnBusy]}
              onPress={handlePrint}
              disabled={isExportingPdf}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                <Path d="M7 9V3h10v6M7 17H5a2 2 0 01-2-2v-4a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2h-2M7 14h10v7H7z" stroke="#1F2340" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
              <CText style={styles.printBtnText}>
                {language === 'gu'
                  ? 'પ્રિન્ટ / PDF ડાઉનલોડ'
                  : language === 'hi'
                    ? 'प्रिंट / PDF डाउनलोड'
                    : 'Print / Download PDF'}
              </CText>
            </TouchableOpacity>
            {Platform.OS !== 'web' ? (
              <TouchableOpacity
                style={[styles.sharePdfBtn, isExportingPdf && styles.btnBusy]}
                onPress={handleSharePdf}
                disabled={isExportingPdf}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                  <Path d="M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7M16 6l-4-4-4 4M12 2v13" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
                <CText style={[styles.printBtnText, styles.shareBtnText]}>
                  {language === 'gu'
                    ? 'PDF શેર કરો'
                    : language === 'hi'
                      ? 'PDF शेयर करें'
                      : 'Share PDF'}
                </CText>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* Class Filter & Difficulty Level Indicator */}
        <View style={styles.classInfoBar}>
          <View style={styles.classInfoIcon}>
            <Art.BookArt size={34} />
          </View>
          <View style={styles.classInfoTextCol}>
          <View style={styles.classChipRow}>
            <CText style={styles.classChipLabel}>
              {ageGroup === '2-4'
                ? (language === 'gu' ? 'પ્રી-સ્કૂલ નર્સરી (૨-૪ વર્ષ)' : language === 'hi' ? 'प्री-स्कूल नर्सरी (२-४ वर्ष)' : 'Pre-School Nursery (2-4 yrs)')
                : ageGroup === '4-6'
                ? (language === 'gu' ? 'ધોરણ ૧ - ૨ (૪-૬ વર્ષ)' : language === 'hi' ? 'कक्षा १ - २ (४-६ वर्ष)' : 'Class 1 - 2 (4-6 yrs)')
                : (language === 'gu' ? 'ધોરણ ૩ - ૫ (૬-૮ વર્ષ)' : language === 'hi' ? 'कक्षा ३ - ५ (६-८ वर्ष)' : 'Class 3 - 5 (6-8 yrs)')}
            </CText>
            <View style={styles.difficultyBadge}>
              <CText style={styles.difficultyBadgeText}>
                {ageGroup === '2-4'
                  ? (language === 'gu' ? 'સરળ સ્તર' : language === 'hi' ? 'आसान स्तर' : 'Easy Level')
                  : ageGroup === '4-6'
                  ? (language === 'gu' ? 'મધ્યમ સ્તર' : language === 'hi' ? 'मध्यम स्तर' : 'Medium Level')
                  : (language === 'gu' ? 'ઉન્નત સ્તર' : language === 'hi' ? 'उन्नत स्तर' : 'Advanced Level')}
              </CText>
            </View>
          </View>
          <CText style={styles.completionStatusText}>
            {language === 'gu'
              ? 'સ્થિતિ: પ્રિન્ટેબલ અને પેન્સિલ અભ્યાસ માટે તૈયાર'
              : language === 'hi'
              ? 'स्थिति: प्रिंट करने योग्य और पेंसिल अभ्यास हेतु तैयार'
              : 'Status: Printable & Ready for Pen/Pencil Practice'}
          </CText>
          </View>
        </View>

        {/* Worksheet Selector Tabs */}
        <View style={styles.sheetSelectorRow}>
          {[
            {
              id: 'kakko' as WorksheetType,
              label:
                language === 'gu'
                  ? 'કક્કો ટ્રેસિંગ'
                  : language === 'hi'
                  ? 'वर्णमाला ट्रेसिंग'
                  : 'A-Z Alphabet Tracing',
            },
            {
              id: 'numbers' as WorksheetType,
              label:
                language === 'gu'
                  ? '૧-૨૦ અંકો'
                  : language === 'hi'
                  ? '१-२० संख्याएँ'
                  : '1-20 Numbers',
            },
            {
              id: 'ghadiya' as WorksheetType,
              label:
                language === 'gu'
                  ? '૧-૧૦ ઘડિયા વર્કશીટ'
                  : language === 'hi'
                  ? '१-१० पहाड़े वर्कशीट'
                  : '1-10 Tables Worksheet',
            },
            {
              id: 'coloring' as WorksheetType,
              label:
                language === 'gu'
                  ? 'કલરિંગ પેજ'
                  : language === 'hi'
                  ? 'रंग भरो पेज'
                  : 'Coloring Pages',
            },
          ].map((tab, tabIndex) => {
            const isSelected = selectedSheet === tab.id;
            const look = SHEET_TAB_LOOK[tab.id];
            const TabArt = look.art;
            return (
              <CloudEntrance key={tab.id} index={tabIndex} style={styles.sheetTabWrap}>
              <TouchableOpacity
                style={[
                  styles.sheetTabBtn,
                  isSelected && styles.sheetTabBtnActive,
                ]}
                onPress={() => {
                  soundEffects.playBubblePop();
                  setSelectedSheet(tab.id);
                }}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
              >
                <View style={[styles.sheetTabArt, { backgroundColor: isSelected ? 'rgba(255,255,255,0.14)' : look.tint }]}>
                  <TabArt size={34} />
                </View>
                <CText
                  style={[styles.sheetTabText, isSelected && styles.sheetTabTextActive]}
                  numberOfLines={2}
                >
                  {tab.label}
                </CText>
              </TouchableOpacity>
              </CloudEntrance>
            );
          })}
        </View>

        {/* Ghadiya Mode Toggle: Blank Practice Worksheet vs Answer Key Chart */}
        {selectedSheet === 'ghadiya' && (
          <View style={styles.ghadiyaModeToggleRow}>
            {/* Segmented clay switch: tray with two pills */}
            <TouchableOpacity
              style={[
                styles.ghadiyaModeBtn,
                ghadiyaMode === 'blank' && styles.ghadiyaModeBtnActive,
              ]}
              onPress={() => {
                soundEffects.playBubblePop();
                setGhadiyaMode('blank');
              }}
              activeOpacity={0.8}
            >
              <CText
                style={[
                  styles.ghadiyaModeBtnText,
                  ghadiyaMode === 'blank' && styles.ghadiyaModeBtnTextActive,
                ]}
              >
                {language === 'gu'
                  ? 'પ્રેક્ટિસ વર્કશીટ (જવાબ ખાલી)'
                  : language === 'hi'
                  ? 'अभ्यास वर्कशीट (उत्तर खाली)'
                  : 'Practice Worksheet (Blank Answers)'}
              </CText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.ghadiyaModeBtn,
                ghadiyaMode === 'filled' && styles.ghadiyaModeBtnActive,
              ]}
              onPress={() => {
                soundEffects.playBubblePop();
                setGhadiyaMode('filled');
              }}
              activeOpacity={0.8}
            >
              <CText
                style={[
                  styles.ghadiyaModeBtnText,
                  ghadiyaMode === 'filled' && styles.ghadiyaModeBtnTextActive,
                ]}
              >
                {language === 'gu'
                  ? 'સંપૂર્ણ ઘડિયા (જવાબ સાથે)'
                  : language === 'hi'
                  ? 'पूरे पहाड़े (उत्तर सहित)'
                  : 'Reference Chart (With Answers)'}
              </CText>
            </TouchableOpacity>
          </View>
        )}

        {/* Printable Paper Canvas (Styled as actual A4 sheet) */}
        <View style={[styles.printablePaper, { padding: width < 420 ? 12 : spacing.xl }]}>
          {/* Paper Header */}
          <View style={styles.paperHeader}>
            <View style={styles.paperTitleCol}>
              <CText style={styles.paperBrand}>
                {language === 'gu'
                  ? 'Clevo Kids • ગુજરાતી બાળશિક્ષણ'
                  : language === 'hi'
                  ? 'Clevo Kids • बाल शिक्षण'
                  : 'Clevo Kids • Early Learning Academy'}
              </CText>
              <CText style={styles.paperTitle}>
                {selectedSheet === 'kakko' &&
                  (language === 'gu'
                    ? 'ગુજરાતી મૂળાક્ષરો (કક્કો) ઘૂંટો અને લખો'
                    : language === 'hi'
                    ? 'वर्णमाला अक्षर अभ्यास करें और लिखें'
                    : 'English Alphabet (A to Z) - Trace & Write')}
                {selectedSheet === 'numbers' &&
                  (language === 'gu'
                    ? 'ગુજરાતી અંકો ૧ થી ૨૦ ઘૂંટો અને ગણો'
                    : language === 'hi'
                    ? 'संख्याएँ १ से २० लिखें और गिनें'
                    : 'Numbers 1 to 20 - Trace, Count & Write')}
                {selectedSheet === 'ghadiya' &&
                  (ghadiyaMode === 'blank'
                    ? language === 'gu'
                      ? 'ઘડિયા પ્રેક્ટિસ વર્કશીટ (૧ થી ૧૦ ના ઘડિયા)'
                      : language === 'hi'
                      ? 'पहाड़े अभ्यास वर्कशीट (१ से १०)'
                      : 'Multiplication Practice Worksheet (1 to 10)'
                    : language === 'gu'
                    ? 'ઘડિયા સંદર્ભ ચાર્ટ (૧ થી ૧૦ ના ઘડિયા)'
                    : language === 'hi'
                    ? 'पहाड़े संदर्भ चार्ट (१ से १०)'
                    : 'Multiplication Reference Chart (1 to 10)')}
                {selectedSheet === 'coloring' &&
                  (language === 'gu'
                    ? 'સુંદર ચિત્રોમાં મનગમતા રંગો પૂરો'
                    : language === 'hi'
                    ? 'सुंदर चित्रों में मनपसंद रंग भरें'
                    : 'Color the Fun Pictures with Beautiful Colors')}
              </CText>
            </View>
            <View style={styles.studentInfoBox}>
              <CText style={styles.infoLine}>
                {language === 'gu' ? 'નામ: ____________________' : language === 'hi' ? 'नाम: ____________________' : 'Name: ____________________'}
              </CText>
              <CText style={styles.infoLine}>
                {language === 'gu' ? 'તારીખ: __________________' : language === 'hi' ? 'दिनांक: __________________' : 'Date: ____________________'}
              </CText>
            </View>
          </View>

          {/* Practice Worksheet Instructions for Kids */}
          {selectedSheet === 'ghadiya' && ghadiyaMode === 'blank' && (
            <View style={styles.worksheetInstructionBox}>
              <CText style={styles.worksheetInstructionText}>
                {language === 'gu'
                  ? 'સૂચના: દરેક દાખલો ગણો અને ખાલી બોક્સ [  ] માં સાચો જવાબ લખો.'
                  : language === 'hi'
                  ? 'निर्देश: प्रत्येक सवाल हल करें और खाली बॉक्स [  ] में सही उत्तर लिखें।'
                  : 'Instructions: Solve each problem and write the answer inside the box [  ].'}
              </CText>
            </View>
          )}

          {/* Paper Content: Alphabet / Kakko */}
          {selectedSheet === 'kakko' && (
            <View style={styles.kakkoGrid}>
              {alphabetLetters.map((char) => (
                <View key={char} style={[styles.letterBox, { width: letterBoxWidth }]}>
                  <CText style={styles.letterSolid}>{char}</CText>
                  <View style={styles.traceLines}>
                    <CText style={styles.letterDotted}>{char}</CText>
                    <CText style={styles.letterDotted}>{char}</CText>
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Paper Content: Numbers */}
          {selectedSheet === 'numbers' && (
            <View style={styles.numbersGrid}>
              {numbersList.map((num, i) => (
                <View key={num} style={styles.numberRowBox}>
                  <View style={styles.numCircle}>
                    <CText style={styles.numSolidText}>{num}</CText>
                  </View>
                  <View style={styles.numTraceDots}>
                    <CText style={styles.numDottedText}>{num}</CText>
                    <CText style={styles.numDottedText}>{num}</CText>
                    <CText style={styles.numDottedText}>{num}</CText>
                  </View>
                  <View style={styles.numApplesRow}>
                    {Array.from({ length: Math.min(i + 1, 10) }).map((_, ai) => (
                      <CText key={ai} style={styles.smallApple}>🍎</CText>
                    ))}
                    {i + 1 > 10 && <CText style={styles.moreText}>+{formatNumberDigits(i + 1 - 10, language)}</CText>}
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Paper Content: Ghadiya / Math Tables (Tables 1 to 10) */}
          {selectedSheet === 'ghadiya' && (
            <View style={styles.ghadiyaTableGrid}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((tNum) => (
                <View key={tNum} style={[styles.ghadiyaColBox, { width: ghadiyaColWidth }]}>
                  <CText style={styles.ghadiyaColHeader}>
                    {language === 'gu'
                      ? `${toGujDigits(tNum)} નો ઘડિયો`
                      : language === 'hi'
                      ? `${toHiDigits(tNum)} का पहाड़ा`
                      : `Table of ${tNum}`}
                  </CText>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((step) => (
                    <View key={step} style={styles.ghadiyaRow}>
                      <CText style={styles.ghadiyaFormulaText}>
                        {formatNumberDigits(tNum, language)} × {formatNumberDigits(step, language)} =
                      </CText>
                      <View
                        style={[
                          styles.ghadiyaAnswerBox,
                          ghadiyaMode === 'blank' && styles.ghadiyaAnswerBoxBlank,
                        ]}
                      >
                        {ghadiyaMode === 'filled' ? (
                          <CText style={styles.ghadiyaAnswerFilledText}>{formatNumberDigits(tNum * step, language)}</CText>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          )}

          {/* Paper Content: Coloring Page */}
          {selectedSheet === 'coloring' && (
            <View style={styles.coloringCanvas}>
              <View style={[styles.coloringCard, { width: coloringCardWidth, padding: isCompactPhone ? 12 : 16 }]}>
                <View style={[styles.coloringSvgWrap, { width: coloringArtSize, height: coloringArtSize }]}>
                  <AppleOutline size={coloringArtSize} />
                </View>
                <CText style={styles.coloringLabel}>
                  {language === 'gu' ? 'સફરજન' : language === 'hi' ? 'सेब' : 'Apple'}
                </CText>
                <CText style={styles.coloringDottedChar}>
                  {language === 'gu' ? 'લાલ રંગ પૂરો' : language === 'hi' ? 'लाल रंग भरें' : 'Color with Red'}
                </CText>
              </View>
              <View style={[styles.coloringCard, { width: coloringCardWidth, padding: isCompactPhone ? 12 : 16 }]}>
                <View style={[styles.coloringSvgWrap, { width: coloringArtSize, height: coloringArtSize }]}>
                  <MangoOutline size={coloringArtSize} />
                </View>
                <CText style={styles.coloringLabel}>
                  {language === 'gu' ? 'કેરી' : language === 'hi' ? 'आम' : 'Mango'}
                </CText>
                <CText style={styles.coloringDottedChar}>
                  {language === 'gu' ? 'પીળો રંગ પૂરો' : language === 'hi' ? 'पीला रंग भरें' : 'Color with Yellow'}
                </CText>
              </View>
              <View style={[styles.coloringCard, { width: coloringCardWidth, padding: isCompactPhone ? 12 : 16 }]}>
                <View style={[styles.coloringSvgWrap, { width: coloringArtSize, height: coloringArtSize }]}>
                  <LionOutline size={coloringArtSize} />
                </View>
                <CText style={styles.coloringLabel}>
                  {language === 'gu' ? 'સિંહ' : language === 'hi' ? 'शेर' : 'Lion'}
                </CText>
                <CText style={styles.coloringDottedChar}>
                  {language === 'gu' ? 'કેસરી રંગ પૂરો' : language === 'hi' ? 'केसरिया रंग भरें' : 'Color with Orange'}
                </CText>
              </View>
              <View style={[styles.coloringCard, { width: coloringCardWidth, padding: isCompactPhone ? 12 : 16 }]}>
                <View style={[styles.coloringSvgWrap, { width: coloringArtSize, height: coloringArtSize }]}>
                  <ElephantOutline size={coloringArtSize} />
                </View>
                <CText style={styles.coloringLabel}>
                  {language === 'gu' ? 'હાથી' : language === 'hi' ? 'हाथी' : 'Elephant'}
                </CText>
                <CText style={styles.coloringDottedChar}>
                  {language === 'gu' ? 'રાખોડી રંગ પૂરો' : language === 'hi' ? 'स्लेटी रंग भरें' : 'Color with Gray'}
                </CText>
              </View>
            </View>
          )}

          {/* Paper Footer */}
          <View style={styles.paperFooter}>
            <CText style={styles.footerStar}>
              {language === 'gu'
                ? 'સરસ પ્રયત્ન!'
                : language === 'hi'
                ? 'बहुत अच्छा प्रयास!'
                : 'Great Job! (Good Effort!)'}
            </CText>
            <CText style={styles.footerSignature}>
              {language === 'gu'
                ? 'શિક્ષક / વાલીની સહી: _________________'
                : language === 'hi'
                ? 'शिक्षक / अभिभावक के हस्ताक्षर: _________________'
                : 'Teacher / Parent Signature: _________________'}
            </CText>
          </View>
        </View>
        <View style={{ height: 135 }} />
      </ScrollView>

      <GuestLimitationModal
        visible={showGuestLimitModal}
        limitType="worksheets"
        language={language}
        onClose={() => setShowGuestLimitModal(false)}
      />

      {dialog}

      <BottomNav activeTab="home" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  classInfoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderBottomColor: 'rgba(255,255,255,0.95)',
    ...cloudShadow.card,
  },
  classChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  classChipLabel: {
    fontSize: 16,
    fontWeight: '900',
    color: '#1F2340',
    flexShrink: 1,
  },
  difficultyBadge: {
    backgroundColor: '#FFF0C7',
    paddingVertical: 3,
    paddingHorizontal: 12,
    borderRadius: radii.full,
  },
  difficultyBadgeText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#B86E00',
  },
  completionStatusText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1E7A50',
  },
  container: {
    padding: spacing.md,
    paddingBottom: 110,
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
  },
  headerBanner: {
    backgroundColor: cloudColors.indigo,
    borderRadius: 30,
    padding: spacing.lg,
    ...cloudShadow.banner,
    marginBottom: spacing.md,
    gap: 14,
    overflow: 'hidden',
  },
  headerBannerTextCol: {
    flex: 1,
    minWidth: 0,
  },
  headerBannerTitle: {
    fontSize: 21,
    lineHeight: 29,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerBannerSub: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.88)',
    marginTop: 2,
  },
  printBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexGrow: 1,
    justifyContent: 'center',
    backgroundColor: cloudColors.peach,
    paddingHorizontal: spacing.lg,
    minHeight: 54,
    borderRadius: 27,
    ...cloudShadow.peach,
  },
  bannerActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    alignItems: 'center',
  },
  sharePdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexGrow: 1,
    justifyContent: 'center',
    backgroundColor: cloudColors.navy,
    paddingHorizontal: spacing.lg,
    minHeight: 54,
    borderRadius: 27,
    ...cloudShadow.navy,
  },
  printBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: cloudColors.navy,
  },
  sheetSelectorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: spacing.lg,
  },
  sheetTabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 64,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderBottomColor: 'rgba(255,255,255,0.95)',
    ...cloudShadow.card,
  },
  sheetTabBtnActive: {
    backgroundColor: cloudColors.navy,
    borderColor: cloudColors.navy,
  },
  sheetTabTextActive: {
    color: '#FFFFFF',
  },
  sheetTabText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '900',
    color: '#1F2340',
  },

  /* White A4 Paper Simulation */
  bannerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  bannerArtBubble: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderBottomColor: 'rgba(11,74,117,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerSparkleA: {
    position: 'absolute',
    top: 12,
    right: 16,
  },
  bannerSparkleB: {
    position: 'absolute',
    top: 64,
    right: 44,
  },
  btnBusy: {
    opacity: 0.6,
  },
  shareBtnText: {
    color: '#FFFFFF',
  },
  classInfoIcon: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: '#E6E2FD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  classInfoTextCol: {
    flex: 1,
    minWidth: 0,
  },
  sheetTabWrap: {
    flexGrow: 1,
    flexBasis: '46%',
  },
  sheetTabArt: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  printablePaper: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    padding: spacing.xl,
    minHeight: 650,
    overflow: 'hidden',
    borderBottomColor: 'rgba(255,255,255,0.95)',
  },
  paperHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 2,
    borderBottomColor: '#1F2340',
    paddingBottom: spacing.sm,
    marginBottom: spacing.lg,
    flexWrap: 'wrap',
    gap: spacing.sm,
    maxWidth: '100%',
  },
  paperTitleCol: {
    flex: 1,
    minWidth: 180,
    maxWidth: '100%',
    paddingRight: 6,
  },
  paperBrand: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6B6F8E',
    textTransform: 'uppercase',
  },
  paperTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2340',
    marginTop: 2,
    flexWrap: 'wrap',
  },
  studentInfoBox: {
    gap: 4,
  },
  infoLine: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2340',
  },

  /* Kakko Grid */
  kakkoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  letterBox: {
    width: '47.5%',
    borderWidth: 1.5,
    borderColor: '#9A9CB8',
    borderRadius: 12,
    padding: 8,
    alignItems: 'center',
    gap: 4,
  },
  letterSolid: {
    fontSize: 28,
    fontWeight: '900',
    color: '#1F2340',
  },
  traceLines: {
    flexDirection: 'row',
    gap: 14,
    borderTopWidth: 1,
    borderTopColor: '#FFFFFF',
    paddingTop: 4,
    width: '100%',
    justifyContent: 'center',
  },
  letterDotted: {
    fontSize: 24,
    color: '#9A9CB8',
    fontWeight: '300',
  },

  /* Numbers Grid */
  numbersGrid: {
    gap: 8,
  },
  numberRowBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#9A9CB8',
    borderRadius: 12,
    padding: 6,
    gap: 12,
  },
  numCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F4F2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  numSolidText: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1F2340',
    fontFamily: Platform.OS === 'web' ? '"Baloo 2", "Noto Sans Gujarati", "Noto Sans Devanagari", sans-serif' : undefined,
  },
  numTraceDots: {
    flexDirection: 'row',
    gap: 16,
  },
  numDottedText: {
    fontSize: 20,
    color: '#9A9CB8',
    fontWeight: '400',
    fontFamily: Platform.OS === 'web' ? '"Baloo 2", "Noto Sans Gujarati", "Noto Sans Devanagari", sans-serif' : undefined,
  },
  numApplesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'flex-end',
    gap: 2,
    flexWrap: 'wrap',
  },
  smallApple: {
    fontSize: 16,
  },
  moreText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#6B6F8E',
  },

  /* Ghadiya Mode Toggle Bar */
  ghadiyaModeToggleRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 16,
    padding: 6,
    borderRadius: 26,
    backgroundColor: '#F4F2FF',
    borderTopWidth: 3,
    borderTopColor: 'rgba(43,39,87,0.08)',
    borderBottomWidth: 2,
    borderBottomColor: '#FFFFFF',
  },
  ghadiyaModeBtn: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
  },
  ghadiyaModeBtnActive: {
    backgroundColor: '#4CC38A',
    borderTopWidth: 2,
    borderTopColor: '#4CC38A',
  },
  ghadiyaModeBtnText: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '800',
    color: '#6B6F8E',
    textAlign: 'center',
  },
  ghadiyaModeBtnTextActive: {
    color: '#1E7A50',
    fontWeight: '900',
  },
  worksheetInstructionBox: {
    backgroundColor: '#F4F2FF',
    borderWidth: 1.2,
    borderColor: '#FFFFFF',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  worksheetInstructionText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2340',
  },

  /* Ghadiya Table Grid */
  ghadiyaTableGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  ghadiyaColBox: {
    width: '48%',
    borderWidth: 1.5,
    borderColor: '#1F2340',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    marginBottom: 6,
    backgroundColor: '#FFFFFF',
  },
  ghadiyaColHeader: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2340',
    borderBottomWidth: 1.5,
    borderBottomColor: '#1F2340',
    paddingBottom: 4,
    marginBottom: 6,
    width: '100%',
    textAlign: 'center',
  },
  ghadiyaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 2,
    width: '100%',
  },
  ghadiyaFormulaText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2340',
    textAlign: 'right',
  },
  ghadiyaAnswerBox: {
    width: 28,
    height: 19,
    borderWidth: 1.2,
    borderColor: '#1F2340',
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
    marginLeft: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghadiyaAnswerBoxBlank: {
    backgroundColor: '#FFFFFF',
    borderColor: '#1F2340',
  },
  ghadiyaAnswerFilledText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2340',
  },
  ghadiyaLineText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2340',
    marginVertical: 1.5,
  },

  /* Coloring Canvas */
  coloringCanvas: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  coloringCard: {
    width: '100%',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#FFFFFF',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    padding: 16,
    alignItems: 'center',
    gap: 6,
    borderBottomColor: 'rgba(255,255,255,0.95)',
  },
  coloringBigEmoji: {
    fontSize: 54,
  },
  coloringSvgWrap: {
    width: 104,
    height: 104,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  coloringLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2340',
  },
  coloringDottedChar: {
    fontSize: 15,
    color: '#6B6F8E',
    fontWeight: '700',
  },

  /* Paper Footer */
  paperFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1.5,
    borderTopColor: '#1F2340',
    marginTop: spacing.xl,
    paddingTop: spacing.md,
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  footerStar: {
    fontSize: 15,
    fontWeight: '700',
    color: '#D97706',
  },
  footerSignature: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2340',
  },
});
