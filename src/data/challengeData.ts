import { stripRedundantAlias } from '../utils/labelCleanup';

export interface TestQuestion {
  id: string;
  ageGroup?: '2-4' | '4-6' | '6-8' | 'all';
  subjectGu: string;
  subjectHi: string;
  subjectEn: string;
  promptGu: string;
  promptHi: string;
  promptEn: string;
  /**
   * English line shown under the Gujarati/Hindi question. Needed only when the English-mode
   * question asks about a different word (letter questions), so the helper line always
   * translates the question the child is actually answering.
   */
  promptEnSubtitle?: string;
  optionsGu: string[];
  optionsHi: string[];
  optionsEn: string[];
  correctAnswerGu: string;
  correctAnswerHi: string;
  correctAnswerEn: string;
}

export const TEST_QUESTIONS: TestQuestion[] = [
  {
    id: 't-1',
    ageGroup: '2-4',
    subjectGu: 'કક્કો (Alphabet)',
    subjectHi: 'वर्णमाला (Alphabet)',
    subjectEn: 'Alphabet (Letters)',
    promptGu: '"કમળ" નો પ્રથમ અક્ષર કયો છે?',
    promptHi: '"कमल" का पहला अक्षर कौन सा है?',
    promptEn: 'What is the first letter of "Apple"?',
    promptEnSubtitle: 'What is the first letter of "Kamal" (lotus)?',
    optionsGu: ['ક', 'ખ', 'ગ', 'ઘ'],
    optionsHi: ['क', 'ख', 'ग', 'घ'],
    optionsEn: ['A', 'B', 'C', 'D'],
    correctAnswerGu: 'ક',
    correctAnswerHi: 'क',
    correctAnswerEn: 'A',
  },
  {
    id: 't-2',
    ageGroup: '4-6',
    subjectGu: 'અંક ગણતરી (Numbers)',
    subjectHi: 'संख्या गिनती (Numbers)',
    subjectEn: 'Numbers & Counting',
    promptGu: 'અંક "૧૯" પછી કયો અંક આવે?',
    promptHi: 'संख्या "१९" के बाद कौन सी संख्या आती है?',
    promptEn: 'Which number comes right after 19?',
    optionsGu: ['૨૦ (વીસ)', '૨૧ (એકવીસ)', '૧૮ (અઢાર)', '૨૫ (પચીસ)'],
    optionsHi: ['२० (बीस)', '२१ (इक्कीस)', '१८ (अठारह)', '२५ (पच्चीस)'],
    optionsEn: ['20 (Twenty)', '21 (Twenty One)', '18 (Eighteen)', '25 (Twenty Five)'],
    correctAnswerGu: '૨૦ (વીસ)',
    correctAnswerHi: '२० (बीस)',
    correctAnswerEn: '20 (Twenty)',
  },
  {
    id: 't-3',
    ageGroup: '6-8',
    subjectGu: 'ઘડિયા (Tables)',
    subjectHi: 'पहाड़े (Tables)',
    subjectEn: 'Math Multiplication',
    promptGu: 'બે તરી કેટલા થાય? (૨ × ૩ = ?)',
    promptHi: 'दो तीया कितना होता है? (२ × ३ = ?)',
    promptEn: 'What is 2 multiplied by 3? (2 × 3 = ?)',
    optionsGu: ['૬ (છ)', '૪ (ચાર)', '૮ (આઠ)', '૧૦ (દસ)'],
    optionsHi: ['६ (छह)', '४ (चार)', '८ (आठ)', '१० (दस)'],
    optionsEn: ['6 (Six)', '4 (Four)', '8 (Eight)', '10 (Ten)'],
    correctAnswerGu: '૬ (છ)',
    correctAnswerHi: '६ (छह)',
    correctAnswerEn: '6 (Six)',
  },
  {
    id: 't-4',
    ageGroup: '4-6',
    subjectGu: 'ગણિત (Math)',
    subjectHi: 'गणित (Math)',
    subjectEn: 'Addition (Math)',
    promptGu: '૫ + ૫ બરાબર કેટલા થાય?',
    promptHi: '५ + ५ बराबर कितना होता है?',
    promptEn: 'What is 5 + 5?',
    optionsGu: ['૧૦ (દસ)', '૧૨ (બાર)', '૮ (આઠ)', '૧૫ (પંદર)'],
    optionsHi: ['१० (दस)', '१२ (बारह)', '८ (आठ)', '१५ (पंद्रह)'],
    optionsEn: ['10 (Ten)', '12 (Twelve)', '8 (Eight)', '15 (Fifteen)'],
    correctAnswerGu: '૧૦ (દસ)',
    correctAnswerHi: '१० (दस)',
    correctAnswerEn: '10 (Ten)',
  },
  {
    id: 't-5',
    ageGroup: '4-6',
    subjectGu: 'સામાન્ય જ્ઞાન (GK)',
    subjectHi: 'सामान्य ज्ञान (GK)',
    subjectEn: 'General Knowledge (GK)',
    promptGu: 'આપણું રાષ્ટ્રીય પ્રાણી કયું છે?',
    promptHi: 'हमारा राष्ट्रीय पशु कौन सा है?',
    promptEn: 'Which is our National Animal of India?',
    optionsGu: ['વાઘ (Tiger)', 'સિંહ (Lion)', 'હાથી (Elephant)', 'હરણ (Deer)'],
    optionsHi: ['बाघ (Tiger)', 'शेर (Lion)', 'हाथी (Elephant)', 'हिरण (Deer)'],
    optionsEn: ['Tiger 🐅', 'Lion 🦁', 'Elephant 🐘', 'Deer 🦌'],
    correctAnswerGu: 'વાઘ (Tiger)',
    correctAnswerHi: 'बाघ (Tiger)',
    correctAnswerEn: 'Tiger 🐅',
  },
  {
    id: 't-6',
    ageGroup: '2-4',
    subjectGu: 'આકારો (Shapes)',
    subjectHi: 'आकृतियाँ (Shapes)',
    subjectEn: 'Shapes & Geometry',
    promptGu: 'ત્રિકોણને કેટલી બાજુઓ (ખૂણા) હોય છે?',
    promptHi: 'त्रिकोण की कितनी भुजाएं (कोने) होती हैं?',
    promptEn: 'How many sides does a triangle have?',
    optionsGu: ['૩ (ત્રણ)', '૪ (ચાર)', '૫ (પાંચ)', '૨ (બે)'],
    optionsHi: ['३ (तीन)', '४ (चार)', '५ (पांच)', '२ (दो)'],
    optionsEn: ['3 (Three)', '4 (Four)', '5 (Five)', '2 (Two)'],
    correctAnswerGu: '૩ (ત્રણ)',
    correctAnswerHi: '३ (तीन)',
    correctAnswerEn: '3 (Three)',
  },
  {
    id: 't-7',
    ageGroup: '2-4',
    subjectGu: 'રંગો (Colors)',
    subjectHi: 'रंग (Colors)',
    subjectEn: 'Colors & Senses',
    promptGu: 'પાકેલા કેળાનો રંગ કેવો હોય છે?',
    promptHi: 'पके हुए केले का रंग कैसा होता है?',
    promptEn: 'What color is a ripe banana?',
    optionsGu: ['પીળો (Yellow)', 'લાલ (Red)', 'વાદળી (Blue)', 'લીલો (Green)'],
    optionsHi: ['पीला (Yellow)', 'लाल (Red)', 'नीला (Blue)', 'हरा (Green)'],
    optionsEn: ['Yellow 🍌', 'Red 🍎', 'Blue 🔵', 'Green 🍏'],
    correctAnswerGu: 'પીળો (Yellow)',
    correctAnswerHi: 'पीला (Yellow)',
    correctAnswerEn: 'Yellow 🍌',
  },
  {
    id: 't-8',
    ageGroup: '4-6',
    subjectGu: 'બાદબાકી (Subtraction)',
    subjectHi: 'घटाव (Subtraction)',
    subjectEn: 'Math Subtraction',
    promptGu: '૧૦ - ૪ બરાબર કેટલા થાય?',
    promptHi: '१० - ४ बराबर कितना होता है?',
    promptEn: 'What is 10 - 4?',
    optionsGu: ['૬ (છ)', '૫ (પાંચ)', '૪ (ચાર)', '૭ (સાત)'],
    optionsHi: ['६ (छह)', '५ (पांच)', '४ (चार)', '७ (सात)'],
    optionsEn: ['6 (Six)', '5 (Five)', '4 (Four)', '7 (Seven)'],
    correctAnswerGu: '૬ (છ)',
    correctAnswerHi: '६ (छह)',
    correctAnswerEn: '6 (Six)',
  },
  {
    id: 't-9',
    ageGroup: '6-8',
    subjectGu: 'સૂર્યમંડળ (Solar System)',
    subjectHi: 'सौरमंडल (Solar System)',
    subjectEn: 'Solar System & Science',
    promptGu: 'આપણે કયા ગ્રહ પર રહીએ છીએ?',
    promptHi: 'हम किस ग्रह पर रहते हैं?',
    promptEn: 'Which planet do we live on?',
    optionsGu: ['પૃથ્વી (Earth)', 'મંગળ (Mars)', 'ગુરુ (Jupiter)', 'શુક્ર (Venus)'],
    optionsHi: ['पृथ्वी (Earth)', 'मंगल (Mars)', 'बृहस्पति (Jupiter)', 'शुक्र (Venus)'],
    optionsEn: ['Earth 🌍', 'Mars 🔴', 'Jupiter 🪐', 'Venus ⭐'],
    correctAnswerGu: 'પૃથ્વી (Earth)',
    correctAnswerHi: 'पृथ्वी (Earth)',
    correctAnswerEn: 'Earth 🌍',
  },
  {
    id: 't-10',
    ageGroup: '2-4',
    subjectGu: 'પક્ષીઓ (Birds)',
    subjectHi: 'पक्षी (Birds)',
    subjectEn: 'Birds & Nature',
    promptGu: 'કયું પક્ષી પાણીમાં તરી શકે છે અને "ક્વેક-ક્વેક" કરે છે?',
    promptHi: 'कौन सा पक्षी पानी में तैर सकता है और "क्वेक-क्वेक" करता है?',
    promptEn: 'Which bird swims in water and says "quack-quack"?',
    optionsGu: ['બતક (Duck)', 'કાગડો (Crow)', 'પોપટ (Parrot)', 'મોર (Peacock)'],
    optionsHi: ['बत्तख (Duck)', 'कौआ (Crow)', 'तोता (Parrot)', 'मोर (Peacock)'],
    optionsEn: ['Duck 🦆', 'Crow 🐦‍⬛', 'Parrot 🦜', 'Peacock 🦚'],
    correctAnswerGu: 'બતક (Duck)',
    correctAnswerHi: 'बत्तख (Duck)',
    correctAnswerEn: 'Duck 🦆',
  },
  {
    id: 't-11',
    ageGroup: '4-6',
    subjectGu: 'સમય (Time & Days)',
    subjectHi: 'समय (Time & Days)',
    subjectEn: 'Calendar & Days',
    promptGu: 'એક અઠવાડિયામાં કેટલા દિવસો હોય છે?',
    promptHi: 'एक सप्ताह में कितने दिन होते हैं?',
    promptEn: 'How many days are there in a week?',
    optionsGu: ['૭ (સાત)', '૫ (પાંચ)', '૬ (છ)', '૮ (આઠ)'],
    optionsHi: ['७ (सात)', '५ (पांच)', '६ (छह)', '८ (आठ)'],
    optionsEn: ['7 (Seven)', '5 (Five)', '6 (Six)', '8 (Eight)'],
    correctAnswerGu: '૭ (સાત)',
    correctAnswerHi: '७ (सात)',
    correctAnswerEn: '7 (Seven)',
  },
  {
    id: 't-12',
    ageGroup: '6-8',
    subjectGu: 'ઘડિયા (Tables)',
    subjectHi: 'पहाड़े (Tables)',
    subjectEn: 'Math Multiplication',
    promptGu: 'ત્રણ તરી કેટલા થાય? (૩ × ૩ = ?)',
    promptHi: 'तीन तीया कितना होता है? (३ × ३ = ?)',
    promptEn: 'What is 3 multiplied by 3? (3 × 3 = ?)',
    optionsGu: ['૯ (નવ)', '૬ (છ)', '૧૨ (બાર)', '૧૫ (પંદર)'],
    optionsHi: ['९ (नौ)', '६ (छह)', '१२ (बारह)', '१५ (पंद्रह)'],
    optionsEn: ['9 (Nine)', '6 (Six)', '12 (Twelve)', '15 (Fifteen)'],
    correctAnswerGu: '૯ (નવ)',
    correctAnswerHi: '९ (नौ)',
    correctAnswerEn: '9 (Nine)',
  },
  {
    id: 't-13',
    ageGroup: '2-4',
    subjectGu: 'કક્કો (Alphabet)',
    subjectHi: 'वर्णमाला (Alphabet)',
    subjectEn: 'Alphabet (Letters)',
    promptGu: 'અંગ્રેજી એબીસીડી (A-Z) નો છેલ્લો અક્ષર કયો છે?',
    promptHi: 'अंग्रेजी एबीसीडी (A-Z) का अंतिम अक्षर कौन सा है?',
    promptEn: 'Which is the last letter of the English alphabet?',
    optionsGu: ['Z', 'Y', 'X', 'W'],
    optionsHi: ['Z', 'Y', 'X', 'W'],
    optionsEn: ['Z', 'Y', 'X', 'W'],
    correctAnswerGu: 'Z',
    correctAnswerHi: 'Z',
    correctAnswerEn: 'Z',
  },
  {
    id: 't-14',
    ageGroup: '2-4',
    subjectGu: 'પ્રાણીઓ (Animals)',
    subjectHi: 'जानवर (Animals)',
    subjectEn: 'Wild Animals',
    promptGu: 'જંગલનો રાજા કોણ કહેવાય છે?',
    promptHi: 'जंगल का राजा किसे कहा जाता है?',
    promptEn: 'Who is known as the King of the Jungle?',
    optionsGu: ['સિંહ (Lion)', 'હાથી (Elephant)', 'શિયાળ (Fox)', 'રીંછ (Bear)'],
    optionsHi: ['शेर (Lion)', 'हाथी (Elephant)', 'लोमड़ी (Fox)', 'भालू (Bear)'],
    optionsEn: ['Lion 🦁', 'Elephant 🐘', 'Fox 🦊', 'Bear 🐻'],
    correctAnswerGu: 'સિંહ (Lion)',
    correctAnswerHi: 'शेर (Lion)',
    correctAnswerEn: 'Lion 🦁',
  },
  {
    id: 't-15',
    ageGroup: '4-6',
    subjectGu: 'સારી ટેવો (Good Habits)',
    subjectHi: 'अच्छी आदतें (Good Habits)',
    subjectEn: 'Health & Hygiene',
    promptGu: 'આપણે દાંત ક્યારે સાફ (બ્રશ) કરવા જોઈએ?',
    promptHi: 'हमें दांत कब ब्रश करने चाहिए?',
    promptEn: 'How often should we brush our teeth?',
    optionsGu: ['દિવસમાં બે વાર (Twice a day)', 'અઠવાડિયામાં એક વાર', 'ક્યારેય નહીં', 'માત્ર રવિવારે'],
    optionsHi: ['दिन में दो बार (Twice a day)', 'हफ्ते में एक बार', 'कभी नहीं', 'केवल रविवार को'],
    optionsEn: ['Twice a day (Morning & Night)', 'Once a week', 'Never', 'Only on Sunday'],
    correctAnswerGu: 'દિવસમાં બે વાર (Twice a day)',
    correctAnswerHi: 'दिन में दो बार (Twice a day)',
    correctAnswerEn: 'Twice a day (Morning & Night)',
  },
  {
    id: 't-16',
    ageGroup: '4-6',
    subjectGu: 'અંક ગણતરી (Numbers)',
    subjectHi: 'संख्या गिनती (Numbers)',
    subjectEn: 'Numbers & Counting',
    promptGu: 'અંક "૧૫" પહેલાં કયો અંક આવે?',
    promptHi: 'संख्या "१५" से पहले कौन सी संख्या आती है?',
    promptEn: 'Which number comes right before 15?',
    optionsGu: ['૧૪ (ચૌદ)', '૧૩ (તેર)', '૧૬ (સોળ)', '૧૨ (બાર)'],
    optionsHi: ['१४ (चौदह)', '१३ (तेरह)', '१६ (सोलह)', '१२ (बारह)'],
    optionsEn: ['14 (Fourteen)', '13 (Thirteen)', '16 (Sixteen)', '12 (Twelve)'],
    correctAnswerGu: '૧૪ (ચૌદ)',
    correctAnswerHi: '१४ (चौदह)',
    correctAnswerEn: '14 (Fourteen)',
  },
  {
    id: 't-17',
    ageGroup: '2-4',
    subjectGu: 'ફળો (Fruits)',
    subjectHi: 'फल (Fruits)',
    subjectEn: 'Fruits & Nutrition',
    promptGu: 'ફળોનો રાજા કયું ફળ કહેવાય છે?',
    promptHi: 'फलों का राजा किस फल को कहा जाता है?',
    promptEn: 'Which fruit is known as the "King of Fruits"?',
    optionsGu: ['કેરી (Mango)', 'કેળું (Banana)', 'નારંગી (Orange)', 'સફરજન (Apple)'],
    optionsHi: ['आम (Mango)', 'केला (Banana)', 'संतरा (Orange)', 'सेब (Apple)'],
    optionsEn: ['Mango 🥭', 'Banana 🍌', 'Orange 🍊', 'Apple 🍎'],
    correctAnswerGu: 'કેરી (Mango)',
    correctAnswerHi: 'आम (Mango)',
    correctAnswerEn: 'Mango 🥭',
  },
  {
    id: 't-18',
    ageGroup: '4-6',
    subjectGu: 'સરવાળા (Addition)',
    subjectHi: 'जोड़ (Addition)',
    subjectEn: 'Math Addition',
    promptGu: '૭ + ૮ બરાબર કેટલા થાય?',
    promptHi: '७ + ८ बराबर कितना होता है?',
    promptEn: 'What is 7 + 8?',
    optionsGu: ['૧૫ (પંદર)', '૧૪ (ચૌદ)', '૧૬ (સોળ)', '૧૩ (તેર)'],
    optionsHi: ['१५ (पंद्रह)', '१४ (चौदह)', '१६ (सोलह)', '१३ (तेरह)'],
    optionsEn: ['15 (Fifteen)', '14 (Fourteen)', '16 (Sixteen)', '13 (Thirteen)'],
    correctAnswerGu: '૧૫ (પંદર)',
    correctAnswerHi: '१५ (पंद्रह)',
    correctAnswerEn: '15 (Fifteen)',
  },
  {
    id: 't-19',
    ageGroup: '6-8',
    subjectGu: 'કુદરત (Nature)',
    subjectHi: 'प्रकृति (Nature)',
    subjectEn: 'Sun & Nature',
    promptGu: 'દિવસ દરમિયાન આપણને પ્રકાશ અને ગરમી કોણ આપે છે?',
    promptHi: 'दिन के समय हमें रोशनी और गर्मी कौन देता है?',
    promptEn: 'What provides us light and warmth during daytime?',
    optionsGu: ['સૂર્ય (Sun)', 'ચંદ્ર (Moon)', 'તારા (Stars)', 'વાદળ (Clouds)'],
    optionsHi: ['सूरज (Sun)', 'चाँद (Moon)', 'तारे (Stars)', 'बादल (Clouds)'],
    optionsEn: ['Sun ☀️', 'Moon 🌙', 'Stars ⭐', 'Clouds ☁️'],
    correctAnswerGu: 'સૂર્ય (Sun)',
    correctAnswerHi: 'सूरज (Sun)',
    correctAnswerEn: 'Sun ☀️',
  },
  {
    id: 't-20',
    ageGroup: '2-4',
    subjectGu: 'આકારો (Shapes)',
    subjectHi: 'आकृतियाँ (Shapes)',
    subjectEn: 'Shapes & Corners',
    promptGu: 'ગોળ (સર્કલ) ને કેટલા ખૂણા હોય છે?',
    promptHi: 'गोलाकार (सर्कल) के कितने कोने होते हैं?',
    promptEn: 'How many corners does a circle have?',
    optionsGu: ['૦ (શૂન્ય)', '૧ (એક)', '૨ (બે)', '૪ (ચાર)'],
    optionsHi: ['० (शून्य)', '१ (एक)', '२ (दो)', '४ (चार)'],
    optionsEn: ['0 (Zero)', '1 (One)', '2 (Two)', '4 (Four)'],
    correctAnswerGu: '૦ (શૂન્ય)',
    correctAnswerHi: '० (शून्य)',
    correctAnswerEn: '0 (Zero)',
  },
  {
    id: 't-21',
    ageGroup: '4-6',
    subjectGu: 'રાષ્ટ્રીય પ્રતીકો (Symbols)',
    subjectHi: 'राष्ट्रीय प्रतीक (Symbols)',
    subjectEn: 'National Symbols',
    promptGu: 'આપણું રાષ્ટ્રીય પક્ષી કયું છે?',
    promptHi: 'हमारा राष्ट्रीय पक्षी कौन सा है?',
    promptEn: 'Which is the National Bird of India?',
    optionsGu: ['મોર (Peacock)', 'ચકલી (Sparrow)', 'કબૂતર (Pigeon)', 'ગરુડ (Eagle)'],
    optionsHi: ['मोर (Peacock)', 'गौरैया (Sparrow)', 'कबूतर (Pigeon)', 'चील (Eagle)'],
    optionsEn: ['Peacock 🦚', 'Sparrow 🐦', 'Pigeon 🕊️', 'Eagle 🦅'],
    correctAnswerGu: 'મોર (Peacock)',
    correctAnswerHi: 'मोर (Peacock)',
    correctAnswerEn: 'Peacock 🦚',
  },
  {
    id: 't-22',
    ageGroup: '6-8',
    subjectGu: 'બાદબાકી (Subtraction)',
    subjectHi: 'घटाव (Subtraction)',
    subjectEn: 'Math Subtraction',
    promptGu: '૨૦ - ૫ બરાબર કેટલા થાય?',
    promptHi: '२० - ५ बराबर कितना होता है?',
    promptEn: 'What is 20 - 5?',
    optionsGu: ['૧૫ (પંદર)', '૧૦ (દસ)', '૧૨ (બાર)', '૧૮ (અઢાર)'],
    optionsHi: ['१५ (पंद्रह)', '१० (दस)', '१२ (बारह)', '१८ (अठारह)'],
    optionsEn: ['15 (Fifteen)', '10 (Ten)', '12 (Twelve)', '18 (Eighteen)'],
    correctAnswerGu: '૧૫ (પંદર)',
    correctAnswerHi: '१५ (पंद्रह)',
    correctAnswerEn: '15 (Fifteen)',
  },
  {
    id: 't-23',
    ageGroup: '2-4',
    subjectGu: 'રંગો (Colors)',
    subjectHi: 'रंग (Colors)',
    subjectEn: 'Colors & Nature',
    promptGu: 'લીલા ઘાસ અને ઝાડના પાંદડાનો રંગ કેવો હોય છે?',
    promptHi: 'घास और पेड़ के पत्तों का रंग कैसा होता है?',
    promptEn: 'What color is the grass and plant leaves?',
    optionsGu: ['લીલો (Green)', 'વાદળી (Blue)', 'લાલ (Red)', 'પીળો (Yellow)'],
    optionsHi: ['हरा (Green)', 'नीला (Blue)', 'लाल (Red)', 'पीला (Yellow)'],
    optionsEn: ['Green 🌿', 'Blue 💧', 'Red 🔴', 'Yellow ☀️'],
    correctAnswerGu: 'લીલો (Green)',
    correctAnswerHi: 'हरा (Green)',
    correctAnswerEn: 'Green 🌿',
  },
  {
    id: 't-24',
    ageGroup: '4-6',
    subjectGu: 'કક્કો (Alphabet)',
    subjectHi: 'वर्णमाला (Alphabet)',
    subjectEn: 'Alphabet (Phonics)',
    promptGu: '"હાથી" શબ્દનો પ્રથમ અક્ષર કયો છે?',
    promptHi: '"हाथी" शब्द का पहला अक्षर कौन सा है?',
    promptEn: 'What is the first letter of "Elephant"?',
    promptEnSubtitle: 'What is the first letter of "Haathi" (elephant)?',
    optionsGu: ['હ', 'થ', 'ર', 'ક'],
    optionsHi: ['ह', 'थ', 'र', 'क'],
    optionsEn: ['E', 'F', 'A', 'L'],
    correctAnswerGu: 'હ',
    correctAnswerHi: 'ह',
    correctAnswerEn: 'E',
  },
  {
    id: 't-25',
    ageGroup: '6-8',
    subjectGu: 'ઘડિયા (Tables)',
    subjectHi: 'पहाड़े (Tables)',
    subjectEn: 'Math Multiplication',
    promptGu: 'પાંચ ચોક કેટલા થાય? (૫ × ૪ = ?)',
    promptHi: 'पांच चौके कितना होता है? (५ × ४ = ?)',
    promptEn: 'What is 5 multiplied by 4? (5 × 4 = ?)',
    optionsGu: ['૨૦ (વીસ)', '૧૫ (પંદર)', '૨૫ (પચીસ)', '૧૦ (દસ)'],
    optionsHi: ['२० (बीस)', '१५ (पंद्रह)', '२५ (पच्चीस)', '१० (दस)'],
    optionsEn: ['20 (Twenty)', '15 (Fifteen)', '25 (Twenty Five)', '10 (Ten)'],
    correctAnswerGu: '૨૦ (વીસ)',
    correctAnswerHi: '२० (बीस)',
    correctAnswerEn: '20 (Twenty)',
  },
];

/**
 * Shuffles an array using Fisher-Yates algorithm
 */
function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Returns a randomized subset of test questions, with shuffled options.
 * Ensures the options across Gujarati, Hindi, and English stay synchronized in order.
 */
export function getRandomChallengeQuestions(
  count: number = 5,
  ageGroup: string = 'all'
): TestQuestion[] {
  let pool = TEST_QUESTIONS;
  if (ageGroup === '2-4') {
    const easy = TEST_QUESTIONS.filter((q) => q.ageGroup === '2-4' || q.ageGroup === 'all');
    if (easy.length >= count) pool = easy;
  } else if (ageGroup === '4-6') {
    const mid = TEST_QUESTIONS.filter((q) => q.ageGroup === '4-6' || q.ageGroup === '2-4' || q.ageGroup === 'all');
    if (mid.length >= count) pool = mid;
  } else if (ageGroup === '6-8') {
    const adv = TEST_QUESTIONS.filter((q) => q.ageGroup === '6-8' || q.ageGroup === '4-6');
    if (adv.length >= count) pool = adv;
  }

  // Shuffle selected questions pool
  const shuffledQuestions = shuffleArray(pool);
  const selected = shuffledQuestions.slice(0, Math.min(count, shuffledQuestions.length));

  // Shuffle options synchronously for each question so answers are randomized in position
  return selected.map((q) => {
    const optIndices = shuffleArray(q.optionsEn.map((_, idx) => idx));

    return {
      ...q,
      subjectGu: stripRedundantAlias(q.subjectGu),
      subjectHi: stripRedundantAlias(q.subjectHi),
      subjectEn: stripRedundantAlias(q.subjectEn),
      optionsGu: optIndices.map((i) => stripRedundantAlias(q.optionsGu[i])),
      optionsHi: optIndices.map((i) => stripRedundantAlias(q.optionsHi[i])),
      optionsEn: optIndices.map((i) => stripRedundantAlias(q.optionsEn[i])),
      correctAnswerGu: stripRedundantAlias(q.correctAnswerGu),
      correctAnswerHi: stripRedundantAlias(q.correctAnswerHi),
      correctAnswerEn: stripRedundantAlias(q.correctAnswerEn),
    };
  });
}
