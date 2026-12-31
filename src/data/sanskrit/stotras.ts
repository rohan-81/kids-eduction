/** Stotras, verse by verse. Teacher check: `lines`, `meaning` and the word glosses. */
import type { SanskritArtKey } from './art';
import type { Tri, Verse } from './types';

export interface StotraVerse extends Verse {
  words: readonly { sa: string; meaning: Tri }[];
}

export interface Stotra {
  id: string;
  name: string;
  title: Tri;
  art: SanskritArtKey;
  /** Which part of the full stotra is included. */
  part: Tri;
  verses: readonly StotraVerse[];
}

const w = (sa: string, gu: string, hi: string, en: string) => ({ sa, meaning: { gu, hi, en } });
const REFRAIN = 'मधुराधिपतेरखिलं मधुरम् ॥';

export const STOTRAS: readonly Stotra[] = [
  {
    id: 'madhurashtakam',
    name: 'मधुराष्टकम्',
    title: { gu: 'શ્રીકૃષ્ણનું સ્તોત્ર', hi: 'श्रीकृष्ण का स्तोत्र', en: 'Hymn to Shri Krishna' },
    art: 'flute',
    part: { gu: 'પહેલાં 4 પદ', hi: 'पहले 4 पद', en: 'First 4 verses' },
    verses: [
      {
        id: 'm1',
        lines: ['अधरं मधुरं वदनं मधुरं', 'नयनं मधुरं हसितं मधुरम् ।', 'हृदयं मधुरं गमनं मधुरं', REFRAIN],
        words: [w('वदनम्', 'મુખ', 'मुख', 'face'), w('नयनम्', 'આંખ', 'आँख', 'eyes'), w('हसितम्', 'હાસ્ય', 'हँसी', 'smile')],
        meaning: {
          gu: 'તેમના હોઠ, મુખ, આંખો, હાસ્ય, હૃદય અને ચાલ મધુર છે. મધુરતાના સ્વામી શ્રીકૃષ્ણનું બધું જ મધુર છે!',
          hi: 'उनके होंठ, मुख, आँखें, हँसी, हृदय और चाल मधुर हैं। मधुरता के स्वामी श्रीकृष्ण का सब कुछ मधुर है!',
          en: 'His lips, face, eyes, smile, heart and walk are sweet. Everything about Krishna, the lord of sweetness, is sweet!',
        },
      },
      {
        id: 'm2',
        lines: ['वचनं मधुरं चरितं मधुरं', 'वसनं मधुरं वलितं मधुरम् ।', 'चलितं मधुरं भ्रमितं मधुरं', REFRAIN],
        words: [w('वचनम्', 'વાણી', 'वाणी', 'speech'), w('चरितम्', 'ચરિત્ર', 'चरित्र', 'deeds'), w('वसनम्', 'વસ્ત્ર', 'वस्त्र', 'clothes')],
        meaning: {
          gu: 'તેમની વાણી, ચરિત્ર, વસ્ત્ર, વળાંક, ચાલ અને ફરવું મધુર છે. શ્રીકૃષ્ણનું બધું જ મધુર છે!',
          hi: 'उनकी वाणी, चरित्र, वस्त्र, मुड़ना, चलना और घूमना मधुर है। श्रीकृष्ण का सब कुछ मधुर है!',
          en: 'His words, deeds, clothes, graceful pose, steps and wandering are sweet. Everything about Krishna is sweet!',
        },
      },
      {
        id: 'm3',
        lines: ['वेणुर्मधुरो रेणुर्मधुरः', 'पाणिर्मधुरः पादौ मधुरौ ।', 'नृत्यं मधुरं सख्यं मधुरं', REFRAIN],
        words: [w('वेणुः', 'વાંસળી', 'बाँसुरी', 'flute'), w('नृत्यम्', 'નૃત્ય', 'नृत्य', 'dance'), w('सख्यम्', 'મિત્રતા', 'मित्रता', 'friendship')],
        meaning: {
          gu: 'તેમની વાંસળી, ચરણની રજ, હાથ, પગ, નૃત્ય અને મિત્રતા મધુર છે. શ્રીકૃષ્ણનું બધું જ મધુર છે!',
          hi: 'उनकी बाँसुरी, चरणों की धूल, हाथ, पैर, नृत्य और मित्रता मधुर है। श्रीकृष्ण का सब कुछ मधुर है!',
          en: 'His flute, the dust of his feet, his hands, feet, dance and friendship are sweet. Everything about Krishna is sweet!',
        },
      },
      {
        id: 'm4',
        lines: ['गीतं मधुरं पीतं मधुरं', 'भुक्तं मधुरं सुप्तं मधुरम् ।', 'रूपं मधुरं तिलकं मधुरं', REFRAIN],
        words: [w('गीतम्', 'ગીત', 'गीत', 'song'), w('रूपम्', 'રૂપ', 'रूप', 'form'), w('तिलकम्', 'તિલક', 'तिलक', 'tilak')],
        meaning: {
          gu: 'તેમનું ગાવું, પીવું, જમવું, સૂવું, રૂપ અને તિલક મધુર છે. શ્રીકૃષ્ણનું બધું જ મધુર છે!',
          hi: 'उनका गाना, पीना, खाना, सोना, रूप और तिलक मधुर है। श्रीकृष्ण का सब कुछ मधुर है!',
          en: 'His singing, drinking, eating, sleeping, beauty and tilak are sweet. Everything about Krishna is sweet!',
        },
      },
    ],
  },
  {
    id: 'ganesha',
    name: 'सङ्कटनाशनगणेशस्तोत्रम्',
    title: { gu: 'ગણેશજીનાં 12 નામ', hi: 'गणेश जी के 12 नाम', en: 'The 12 names of Ganesha' },
    art: 'modak',
    part: { gu: 'પહેલાં 4 પદ', hi: 'पहले 4 पद', en: 'First 4 verses' },
    verses: [
      {
        id: 'g1',
        lines: ['प्रणम्य शिरसा देवं', 'गौरीपुत्रं विनायकम् ।', 'भक्तावासं स्मरेन्नित्यम्', 'आयुःकामार्थसिद्धये ॥'],
        words: [w('प्रणम्य', 'પ્રણામ કરીને', 'प्रणाम करके', 'bowing'), w('शिरसा', 'માથું નમાવી', 'सिर झुकाकर', 'with the head'), w('नित्यम्', 'રોજ', 'रोज़', 'every day')],
        meaning: {
          gu: 'ગૌરીપુત્ર, ભક્તોના હૃદયમાં વસતા ગણેશજીને માથું નમાવી રોજ યાદ કરીએ, જેથી લાંબું જીવન મળે અને સારાં કામ સિદ્ધ થાય.',
          hi: 'गौरीपुत्र, भक्तों के हृदय में बसने वाले गणेश जी को सिर झुकाकर रोज़ याद करें, जिससे लंबी आयु मिले और अच्छे काम सिद्ध हों।',
          en: 'Bow your head and remember Ganesha, son of Gauri, who lives in the hearts of devotees, every day for a long life and good work done well.',
        },
      },
      {
        id: 'g2',
        lines: ['प्रथमं वक्रतुण्डं च', 'एकदन्तं द्वितीयकम् ।', 'तृतीयं कृष्णपिङ्गाक्षं', 'गजवक्त्रं चतुर्थकम् ॥'],
        words: [w('वक्रतुण्डः', 'વાંકી સૂંઢવાળા', 'टेढ़ी सूँड़ वाले', 'curved trunk'), w('एकदन्तः', 'એક દાંતવાળા', 'एक दाँत वाले', 'one tusk'), w('गजवक्त्रः', 'હાથીમુખવાળા', 'हाथी मुख वाले', 'elephant face')],
        meaning: {
          gu: 'પહેલું નામ વક્રતુંડ, બીજું એકદંત, ત્રીજું કૃષ્ણપિંગાક્ષ અને ચોથું ગજવક્ત્ર.',
          hi: 'पहला नाम वक्रतुण्ड, दूसरा एकदन्त, तीसरा कृष्णपिंगाक्ष और चौथा गजवक्त्र।',
          en: 'The first name is Vakratunda, the second Ekadanta, the third Krishnapingaksha and the fourth Gajavaktra.',
        },
      },
      {
        id: 'g3',
        lines: ['लम्बोदरं पञ्चमं च', 'षष्ठं विकटमेव च ।', 'सप्तमं विघ्नराजं च', 'धूम्रवर्णं तथाष्टमम् ॥'],
        words: [w('लम्बोदरः', 'મોટા પેટવાળા', 'बड़े पेट वाले', 'big belly'), w('विघ्नराजः', 'વિઘ્નોના સ્વામી', 'विघ्नों के स्वामी', 'lord of obstacles'), w('धूम्रवर्णः', 'ધુમાડા જેવા રંગના', 'धुएँ जैसे रंग के', 'smoke coloured')],
        meaning: {
          gu: 'પાંચમું નામ લંબોદર, છઠ્ઠું વિકટ, સાતમું વિઘ્નરાજ અને આઠમું ધૂમ્રવર્ણ.',
          hi: 'पाँचवाँ नाम लम्बोदर, छठा विकट, सातवाँ विघ्नराज और आठवाँ धूम्रवर्ण।',
          en: 'The fifth name is Lambodara, the sixth Vikata, the seventh Vighnaraja and the eighth Dhumravarna.',
        },
      },
      {
        id: 'g4',
        lines: ['नवमं भालचन्द्रं च', 'दशमं तु विनायकम् ।', 'एकादशं गणपतिं', 'द्वादशं तु गजाननम् ॥'],
        words: [w('भालचन्द्रः', 'કપાળે ચંદ્રવાળા', 'माथे पर चंद्र वाले', 'moon on forehead'), w('गणपतिः', 'ગણોના સ્વામી', 'गणों के स्वामी', 'lord of ganas'), w('गजाननः', 'હાથીમુખવાળા', 'हाथी मुख वाले', 'elephant face')],
        meaning: {
          gu: 'નવમું નામ ભાલચંદ્ર, દસમું વિનાયક, અગિયારમું ગણપતિ અને બારમું ગજાનન.',
          hi: 'नौवाँ नाम भालचन्द्र, दसवाँ विनायक, ग्यारहवाँ गणपति और बारहवाँ गजानन।',
          en: 'The ninth name is Bhalachandra, the tenth Vinayaka, the eleventh Ganapati and the twelfth Gajanana.',
        },
      },
    ],
  },
];
