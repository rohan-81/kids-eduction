/**
 * Daily shlokas. Teacher check: `lines` (Devanagari), `source` and `meaning`.
 * Pronunciation lines are generated from the Devanagari (src/utils/sanskritText.ts).
 */
import type { SanskritArtKey } from './art';
import type { Tri, Verse } from './types';

export type ShlokGroup = 'morning' | 'study' | 'evening' | 'prayer';

export interface Shlok extends Verse {
  /** Short Devanagari name shown in lists. */
  name: string;
  title: Tri;
  group: ShlokGroup;
  art: SanskritArtKey;
}

export const SHLOK_GROUPS: readonly { key: ShlokGroup; label: Tri }[] = [
  { key: 'morning', label: { gu: 'સવાર', hi: 'सुबह', en: 'Morning' } },
  { key: 'study', label: { gu: 'ભણતર', hi: 'पढ़ाई', en: 'Study' } },
  { key: 'evening', label: { gu: 'સાંજ', hi: 'शाम', en: 'Evening' } },
  { key: 'prayer', label: { gu: 'પ્રાર્થના', hi: 'प्रार्थना', en: 'Prayer' } },
];

export const SHLOKAS: readonly Shlok[] = [
  {
    id: 'vakratunda',
    name: 'वक्रतुण्ड महाकाय',
    title: { gu: 'ગણેશજીનો શ્લોક', hi: 'गणेश जी का श्लोक', en: 'Shlok of Ganesha' },
    group: 'prayer',
    art: 'modak',
    lines: ['वक्रतुण्ड महाकाय', 'सूर्यकोटिसमप्रभ ।', 'निर्विघ्नं कुरु मे देव', 'सर्वकार्येषु सर्वदा ॥'],
    meaning: {
      gu: 'હે વાંકી સૂંઢ અને વિશાળ શરીરવાળા, કરોડો સૂર્ય જેવા તેજસ્વી ગણેશજી! મારાં બધાં કામ હંમેશાં વિઘ્ન વગર પૂરાં કરજો.',
      hi: 'हे टेढ़ी सूँड़ और विशाल शरीर वाले, करोड़ों सूर्य जैसे तेजस्वी गणेश जी! मेरे सब काम हमेशा बिना रुकावट पूरे करना।',
      en: 'O Ganesha with the curved trunk and mighty body, bright as millions of suns! Please keep all my work free from obstacles, always.',
    },
  },
  {
    id: 'karagre',
    name: 'कराग्रे वसते लक्ष्मीः',
    title: { gu: 'સવારે ઊઠીને', hi: 'सुबह उठकर', en: 'When you wake up' },
    group: 'morning',
    art: 'rise',
    lines: ['कराग्रे वसते लक्ष्मीः', 'करमध्ये सरस्वती ।', 'करमूले तु गोविन्दः', 'प्रभाते करदर्शनम् ॥'],
    meaning: {
      gu: 'હાથના આગળના ભાગમાં લક્ષ્મીજી, વચ્ચે સરસ્વતીજી અને મૂળમાં ગોવિંદ વસે છે. તેથી સવારે પોતાના હાથનાં દર્શન કરીએ.',
      hi: 'हाथ के अगले भाग में लक्ष्मी जी, बीच में सरस्वती जी और मूल में गोविन्द बसते हैं। इसलिए सुबह अपने हाथों के दर्शन करें।',
      en: 'Lakshmi lives at the fingertips, Saraswati in the palm and Govinda at the base of the hand. So we look at our hands each morning.',
    },
  },
  {
    id: 'guru',
    name: 'गुरुर्ब्रह्मा गुरुर्विष्णुः',
    title: { gu: 'ગુરુ વંદના', hi: 'गुरु वंदना', en: 'Prayer to the teacher' },
    group: 'study',
    art: 'vyas',
    lines: ['गुरुर्ब्रह्मा गुरुर्विष्णुः', 'गुरुर्देवो महेश्वरः ।', 'गुरुः साक्षात् परं ब्रह्म', 'तस्मै श्रीगुरवे नमः ॥'],
    meaning: {
      gu: 'ગુરુ બ્રહ્મા, વિષ્ણુ અને મહેશ્વર સમાન છે. ગુરુ સાક્ષાત્ પરમ બ્રહ્મ છે. તે ગુરુને મારાં વંદન.',
      hi: 'गुरु ब्रह्मा, विष्णु और महेश्वर के समान हैं। गुरु साक्षात् परम ब्रह्म हैं। उन गुरु को मेरा नमस्कार।',
      en: 'The teacher is like Brahma, Vishnu and Maheshwara. The teacher is the highest truth itself. I bow to my teacher.',
    },
  },
  {
    id: 'saraswati',
    name: 'सरस्वति नमस्तुभ्यम्',
    title: { gu: 'ભણતાં પહેલાં', hi: 'पढ़ने से पहले', en: 'Before you study' },
    group: 'study',
    art: 'symlotus',
    lines: ['सरस्वति नमस्तुभ्यं', 'वरदे कामरूपिणि ।', 'विद्यारम्भं करिष्यामि', 'सिद्धिर्भवतु मे सदा ॥'],
    meaning: {
      gu: 'હે વરદાન આપનારાં સરસ્વતી માતા, તમને નમસ્કાર. હું ભણવાનું શરૂ કરું છું. મને હંમેશાં સફળતા મળે.',
      hi: 'हे वरदान देने वाली सरस्वती माता, आपको नमस्कार। मेरी पढ़ाई शुरू हो रही है। मुझे सदा सफलता मिले।',
      en: 'O Mother Saraswati, giver of blessings, I bow to you. I am starting to learn. May I always do well.',
    },
  },
  {
    id: 'sahanavavatu',
    name: 'ॐ सह नाववतु',
    title: { gu: 'સાથે મળીને ભણીએ', hi: 'साथ मिलकर पढ़ें', en: 'Learning together' },
    group: 'study',
    art: 'leaf',
    lines: ['ॐ सह नाववतु ।', 'सह नौ भुनक्तु ।', 'सह वीर्यं करवावहै ।', 'तेजस्वि नावधीतमस्तु', 'मा विद्विषावहै ॥'],
    meaning: {
      gu: 'ઈશ્વર ગુરુ અને શિષ્ય બંનેનું રક્ષણ અને પાલન કરે. અમે સાથે મળીને મહેનત કરીએ. અમારું ભણતર તેજસ્વી બને અને અમે કદી એકબીજાનો દ્વેષ ન કરીએ.',
      hi: 'ईश्वर गुरु और शिष्य दोनों की रक्षा और पालन करें। हम साथ मिलकर मेहनत करें। हमारी पढ़ाई तेजस्वी हो और हम कभी एक-दूसरे से द्वेष न करें।',
      en: 'May God protect and care for both teacher and student. May we work hard together. May our learning shine, and may we never dislike each other.',
    },
  },
  {
    id: 'shubham',
    name: 'शुभं करोति कल्याणम्',
    title: { gu: 'સાંજે દીવો કરતી વખતે', hi: 'शाम को दीया जलाते समय', en: 'Lighting the evening lamp' },
    group: 'evening',
    art: 'diya',
    lines: ['शुभं करोति कल्याणम्', 'आरोग्यं धनसम्पदा ।', 'शत्रुबुद्धिविनाशाय', 'दीपज्योतिर्नमोऽस्तु ते ॥'],
    meaning: {
      gu: 'દીવાની જ્યોત શુભ, કલ્યાણ, આરોગ્ય અને સમૃદ્ધિ આપે છે. વેરભાવ દૂર કરનારી હે દીપજ્યોતિ, તને નમસ્કાર.',
      hi: 'दीये की ज्योति शुभ, कल्याण, आरोग्य और समृद्धि देती है। बैर-भाव दूर करने वाली हे दीपज्योति, तुम्हें नमस्कार।',
      en: 'The light of the lamp brings goodness, health and plenty. O flame that takes away unfriendly thoughts, I bow to you.',
    },
  },
  {
    id: 'asatoma',
    name: 'असतो मा सद्गमय',
    title: { gu: 'પ્રકાશ તરફ', hi: 'प्रकाश की ओर', en: 'Towards the light' },
    group: 'prayer',
    art: 'symsun',
    lines: ['असतो मा सद्गमय ।', 'तमसो मा ज्योतिर्गमय ।', 'मृत्योर्मा अमृतं गमय ॥', 'ॐ शान्तिः शान्तिः शान्तिः ॥'],
    meaning: {
      gu: 'હે પ્રભુ, મને અસત્યમાંથી સત્ય તરફ, અંધારામાંથી પ્રકાશ તરફ અને મૃત્યુમાંથી અમરત્વ તરફ લઈ જાઓ. સર્વત્ર શાંતિ થાઓ.',
      hi: 'हे प्रभु, मुझे असत्य से सत्य की ओर, अँधेरे से प्रकाश की ओर और मृत्यु से अमरता की ओर ले चलो। सब जगह शांति हो।',
      en: 'O Lord, lead me from untruth to truth, from darkness to light, from death to that which never dies. Let there be peace.',
    },
  },
  {
    id: 'sarvebhavantu',
    name: 'सर्वे भवन्तु सुखिनः',
    title: { gu: 'સૌ સુખી રહે', hi: 'सब सुखी रहें', en: 'May all be happy' },
    group: 'prayer',
    art: 'earth',
    lines: ['सर्वे भवन्तु सुखिनः', 'सर्वे सन्तु निरामयाः ।', 'सर्वे भद्राणि पश्यन्तु', 'मा कश्चिद्दुःखभाग्भवेत् ॥'],
    meaning: {
      gu: 'બધાં સુખી થાઓ, બધાં નીરોગી રહો, બધાં સારું જ જુઓ અને કોઈને દુઃખ ન મળો.',
      hi: 'सब सुखी हों, सब नीरोग रहें, सब अच्छा ही देखें और किसी को दुःख न मिले।',
      en: 'May everyone be happy, may everyone be healthy, may everyone see good things, and may no one be sad.',
    },
  },
  {
    id: 'tvameva',
    name: 'त्वमेव माता च पिता त्वमेव',
    title: { gu: 'તમે જ માતા, તમે જ પિતા', hi: 'तुम ही माता, तुम ही पिता', en: 'You are my mother and father' },
    group: 'evening',
    art: 'namaste',
    lines: ['त्वमेव माता च पिता त्वमेव', 'त्वमेव बन्धुश्च सखा त्वमेव ।', 'त्वमेव विद्या द्रविणं त्वमेव', 'त्वमेव सर्वं मम देवदेव ॥'],
    meaning: {
      gu: 'હે પ્રભુ, તમે જ મારાં માતા, પિતા, ભાઈ અને મિત્ર છો. તમે જ વિદ્યા અને ધન છો. તમે જ મારું સર્વસ્વ છો.',
      hi: 'हे प्रभु, तुम ही मेरी माता, पिता, भाई और मित्र हो। तुम ही विद्या और धन हो। तुम ही मेरे सब कुछ हो।',
      en: 'O Lord, you are my mother and father, my family and my friend. You are my learning and my wealth. You are everything to me.',
    },
  },
];
