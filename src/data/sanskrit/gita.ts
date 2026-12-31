/**
 * Bhagavad Gita lessons for children. Teacher check: `chapter`.`verse`, `lines`, `meaning`,
 * the word glosses and `anvaya`. Stories are everyday examples written for the app, not scripture.
 */
import type { SanskritArtKey } from './art';
import type { Tri, Verse } from './types';

export interface GitaWord {
  sa: string;
  meaning: Tri;
}

export interface GitaLesson extends Verse {
  chapter: number;
  verse: number;
  theme: Tri;
  tagline: Tri;
  art: SanskritArtKey;
  storyArt: SanskritArtKey;
  story: Tri;
  actions: readonly [Tri, Tri];
  /** First half of the verse, word by word, in verse order. */
  words: readonly GitaWord[];
  /** Simple word order: every index of `words` exactly once. */
  anvaya: readonly number[];
  anvayaMeaning: Tri;
  quiz: { options: readonly { label: Tri; art: SanskritArtKey }[]; answer: number; why: Tri };
}

const t = (gu: string, hi: string, en: string): Tri => ({ gu, hi, en });
const w = (sa: string, gu: string, hi: string, en: string): GitaWord => ({ sa, meaning: t(gu, hi, en) });

export const GITA_LESSONS: readonly GitaLesson[] = [
  {
    id: 'effort',
    chapter: 2,
    verse: 47,
    theme: t('મહેનત', 'मेहनत', 'Effort'),
    tagline: t('મન દઈને કામ કરો', 'मन लगाकर काम करो', 'Do your best work'),
    art: 'tiny_seed',
    storyArt: 'palette',
    lines: ['कर्मण्येवाधिकारस्ते', 'मा फलेषु कदाचन ।', 'मा कर्मफलहेतुर्भूर्मा', 'ते सङ्गोऽस्त्वकर्मणि ॥'],
    meaning: t(
      'તારું કામ મન દઈને કર. ફળની ચિંતા ન કર, અને કામ કરવાનું છોડી પણ ન દે.',
      'अपना काम मन लगाकर करो। फल की चिंता मत करो, और काम करना छोड़ो भी मत।',
      'Do your work with all your heart. Do not worry about the reward, and do not stop working either.',
    ),
    story: t(
      'રિયા રોજ આનંદથી ચિત્ર દોરતી. ઇનામ ન મળ્યું, પણ તેને દોરવાની ખૂબ મજા આવી!',
      'रिया रोज़ आनंद से चित्र बनाती थी। इनाम नहीं मिला, पर उसे चित्र बनाने में बहुत मज़ा आया!',
      'Riya painted happily every day. She did not win a prize, but she loved every minute of painting!',
    ),
    actions: [t('મન દઈને ભણીશ', 'मन लगाकर पढ़ना', 'Study with care'), t('ઘરમાં મદદ કરીશ', 'घर में मदद करना', 'Help at home')],
    words: [
      w('कर्मणि', 'કર્મમાં', 'कर्म में', 'in work'),
      w('एव', 'જ', 'ही', 'only'),
      w('अधिकारः', 'અધિકાર', 'अधिकार', 'right'),
      w('ते', 'તારો', 'तुम्हारा', 'your'),
      w('मा', 'નહીં', 'नहीं', 'not'),
      w('फलेषु', 'ફળોમાં', 'फलों में', 'in results'),
      w('कदाचन', 'ક્યારેય', 'कभी', 'ever'),
    ],
    anvaya: [3, 2, 0, 1, 5, 6, 4],
    anvayaMeaning: t('તારો અધિકાર કર્મમાં જ છે, ફળોમાં ક્યારેય નહીં.', 'तुम्हारा अधिकार कर्म में ही है, फलों में कभी नहीं।', 'Your right is to the work only, never to its results.'),
    quiz: {
      options: [
        { label: t('મન દઈને ભણે છે', 'मन लगाकर पढ़ता है', 'Studies with care'), art: 'scholar' },
        { label: t('ફક્ત ઇનામનું વિચારે છે', 'केवल इनाम सोचता है', 'Thinks only of prizes'), art: 'trophy' },
        { label: t('કામ અધૂરું છોડે છે', 'काम अधूरा छोड़ता है', 'Leaves work half done'), art: 'spinning_top' },
        { label: t('કામ ન કરે, સૂઈ રહે છે', 'काम न करे, सोता रहे', 'Sleeps, does no work'), art: 'moon' },
      ],
      answer: 0,
      why: t('કામમાં મન રાખીએ, ફળની ચિંતા નહીં.', 'काम में मन लगाएँ, फल की चिंता नहीं।', 'Put your heart in the work, not the prize.'),
    },
  },
  {
    id: 'courage',
    chapter: 2,
    verse: 3,
    theme: t('હિંમત', 'हिम्मत', 'Courage'),
    tagline: t('ડર છોડી ઊભા થાઓ', 'डर छोड़कर उठो', 'Stand up, be brave'),
    art: 'lion',
    storyArt: 'scholar',
    lines: ['क्लैब्यं मा स्म गमः पार्थ', 'नैतत्त्वय्युपपद्यते ।', 'क्षुद्रं हृदयदौर्बल्यं', 'त्यक्त्वोत्तिष्ठ परन्तप ॥'],
    meaning: t(
      'હે અર્જુન, હિંમત ન હાર. તે તને શોભતું નથી. મનની નબળાઈ છોડીને ઊભો થા!',
      'हे अर्जुन, हिम्मत मत हारो। यह तुम्हें शोभा नहीं देता। मन की कमज़ोरी छोड़कर खड़े हो जाओ!',
      'O Arjuna, do not lose courage. It does not suit you. Leave this weakness of heart and stand up!',
    ),
    story: t(
      'આરવને સ્ટેજ પર બોલવાનો ડર લાગતો હતો. તેણે ઊંડો શ્વાસ લીધો, ઊભો થયો અને પોતાની કવિતા બોલી.',
      'आरव को मंच पर बोलने से डर लगता था। उसने गहरी साँस ली, खड़ा हुआ और अपनी कविता बोली।',
      'Aarav was scared to speak on stage. He took a deep breath, stood up and said his poem.',
    ),
    actions: [t('નવું કામ અજમાવીશ', 'नया काम आज़माना', 'Try something new'), t('મારી વાત કહીશ', 'अपनी बात कहना', 'Speak up kindly')],
    words: [
      w('क्लैब्यम्', 'કાયરતા', 'कायरता', 'weakness'),
      w('मा स्म गमः', 'ન પામ', 'मत अपनाओ', 'do not give in to'),
      w('पार्थ', 'હે અર્જુન', 'हे अर्जुन', 'O Arjuna'),
      w('न', 'નથી', 'नहीं', 'not'),
      w('एतत्', 'આ', 'यह', 'this'),
      w('त्वयि', 'તને', 'तुम्हें', 'in you'),
      w('उपपद्यते', 'શોભતું', 'शोभता', 'is fitting'),
    ],
    anvaya: [2, 0, 1, 4, 5, 3, 6],
    anvayaMeaning: t('હે અર્જુન, કાયર ન બન. આ તને શોભતું નથી.', 'हे अर्जुन, कायर मत बनो। यह तुम्हें शोभा नहीं देता।', 'O Arjuna, do not give in to weakness. It does not suit you.'),
    quiz: {
      options: [
        { label: t('ડરીને સંતાઈ જાય છે', 'डरकर छिप जाता है', 'Hides in fear'), art: 'hare' },
        { label: t('ઊભો થઈ પ્રયત્ન કરે છે', 'उठकर कोशिश करता है', 'Stands up and tries'), art: 'lion' },
        { label: t('કામ છોડી સૂઈ જાય છે', 'काम छोड़ सो जाता है', 'Gives up and sleeps'), art: 'moon' },
      ],
      answer: 1,
      why: t('મનની નબળાઈ છોડીને ઊભા થઈએ.', 'मन की कमज़ोरी छोड़कर उठें।', 'Leave the fear behind and stand up.'),
    },
  },
  {
    id: 'focus',
    chapter: 6,
    verse: 26,
    theme: t('ધ્યાન', 'ध्यान', 'Focus'),
    tagline: t('ભટકતા મનને પાછું લાવો', 'भटकते मन को लौटाओ', 'Bring your mind back'),
    art: 'lotus',
    storyArt: 'butterfly',
    lines: ['यतो यतो निश्चरति', 'मनश्चञ्चलमस्थिरम् ।', 'ततस्ततो नियम्यैतदात्मन्येव', 'वशं नयेत् ॥'],
    meaning: t(
      'ચંચળ મન જ્યાં જ્યાં ભટકે, ત્યાં ત્યાંથી તેને પાછું વાળીને પોતાના કાબૂમાં લાવીએ.',
      'चंचल मन जहाँ-जहाँ भटके, वहाँ-वहाँ से उसे लौटाकर अपने वश में लाएँ।',
      'Wherever the restless mind wanders, gently bring it back and keep it under your own control.',
    ),
    story: t(
      'વાંચતાં વાંચતાં મીતનું ધ્યાન પતંગિયા પર ગયું. તે હસ્યો અને ધીમેથી ફરી પુસ્તક વાંચવા લાગ્યો.',
      'पढ़ते-पढ़ते मीत का ध्यान तितली पर गया। वह मुस्कुराया और धीरे से फिर किताब पढ़ने लगा।',
      'While reading, Meet noticed a butterfly. He smiled and gently went back to his book.',
    ),
    actions: [t('એક સમયે એક કામ', 'एक समय में एक काम', 'One thing at a time'), t('5 ઊંડા શ્વાસ લઈશ', '5 गहरी साँसें लेना', 'Take 5 deep breaths')],
    words: [
      w('यतः यतः', 'જ્યાં જ્યાં', 'जहाँ-जहाँ', 'wherever'),
      w('निश्चरति', 'ભટકે છે', 'भटकता है', 'wanders'),
      w('मनः', 'મન', 'मन', 'mind'),
      w('चञ्चलम्', 'ચંચળ', 'चंचल', 'restless'),
      w('अस्थिरम्', 'અસ્થિર', 'अस्थिर', 'unsteady'),
    ],
    anvaya: [3, 4, 2, 0, 1],
    anvayaMeaning: t('ચંચળ, અસ્થિર મન જ્યાં જ્યાં ભટકે છે…', 'चंचल, अस्थिर मन जहाँ-जहाँ भटकता है…', 'Wherever the restless, unsteady mind wanders…'),
    quiz: {
      options: [
        { label: t('ધ્યાન પાછું લાવી વાંચે છે', 'ध्यान लौटाकर पढ़ता है', 'Goes back to reading'), art: 'book' },
        { label: t('પતંગિયા પાછળ દોડે છે', 'तितली के पीछे भागता है', 'Runs after butterflies'), art: 'butterfly' },
        { label: t('ટીવી જોવા જાય છે', 'टीवी देखने जाता है', 'Goes to watch TV'), art: 'tv' },
      ],
      answer: 0,
      why: t('મન ભટકે તો પ્રેમથી પાછું લાવીએ.', 'मन भटके तो प्यार से लौटाएँ।', 'When the mind wanders, bring it back gently.'),
    },
  },
  {
    id: 'anger',
    chapter: 2,
    verse: 63,
    theme: t('ગુસ્સા પર કાબૂ', 'गुस्से पर काबू', 'Calm the anger'),
    tagline: t('શાંત રહીને વિચારો', 'शांत रहकर सोचो', 'Stay calm and think'),
    art: 'water_drop',
    storyArt: 'play_together',
    lines: ['क्रोधाद्भवति सम्मोहः', 'सम्मोहात्स्मृतिविभ्रमः ।', 'स्मृतिभ्रंशाद् बुद्धिनाशो', 'बुद्धिनाशात्प्रणश्यति ॥'],
    meaning: t(
      'ગુસ્સાથી મન મૂંઝાય છે. મૂંઝવણથી સારી વાતો ભુલાય છે. પછી બુદ્ધિ કામ કરતી નથી અને આપણું જ નુકસાન થાય છે.',
      'गुस्से से मन उलझ जाता है। उलझन से अच्छी बातें भूल जाते हैं। फिर बुद्धि काम नहीं करती और हमारा ही नुकसान होता है।',
      'Anger confuses the mind. A confused mind forgets good things. Then we cannot think well, and we only harm ourselves.',
    ),
    story: t(
      'ભાઈએ રમકડું લીધું એટલે નીલને ગુસ્સો આવ્યો. તેણે 10 સુધી ગણ્યું અને કહ્યું, “ચાલ, સાથે રમીએ!”',
      'भाई ने खिलौना लिया तो नील को गुस्सा आया। उसने 10 तक गिना और कहा, “चलो, साथ खेलें!”',
      'Neel felt angry when his brother took his toy. He counted to 10 and said, “Come, let us play together!”',
    ),
    actions: [t('10 સુધી ગણીશ', '10 तक गिनना', 'Count to 10'), t('શાંતિથી વાત કરીશ', 'शांति से बात करना', 'Talk calmly')],
    words: [
      w('क्रोधात्', 'ગુસ્સાથી', 'क्रोध से', 'from anger'),
      w('भवति', 'થાય છે', 'होता है', 'comes'),
      w('सम्मोहः', 'મૂંઝવણ', 'उलझन', 'confusion'),
      w('सम्मोहात्', 'મૂંઝવણથી', 'उलझन से', 'from confusion'),
      w('स्मृतिविभ्रमः', 'યાદ ભુલાવી', 'याद का भ्रम', 'loss of memory'),
    ],
    anvaya: [0, 2, 1, 3, 4],
    anvayaMeaning: t('ગુસ્સાથી મૂંઝવણ થાય છે, મૂંઝવણથી યાદ ભુલાય છે.', 'क्रोध से उलझन होती है, उलझन से याद भटकती है।', 'From anger comes confusion, and from confusion we forget.'),
    quiz: {
      options: [
        { label: t('ચીસો પાડે છે', 'चिल्लाता है', 'Shouts loudly'), art: 'radio' },
        { label: t('રમકડું ફેંકે છે', 'खिलौना फेंकता है', 'Throws the toy'), art: 'spinning_top' },
        { label: t('શાંત થઈ વાત કરે છે', 'शांत होकर बात करता है', 'Calms down and talks'), art: 'play_together' },
      ],
      answer: 2,
      why: t('ગુસ્સામાં સારું વિચારી શકાતું નથી.', 'गुस्से में अच्छा नहीं सोच पाते।', 'We cannot think well when we are angry.'),
    },
  },
  {
    id: 'friendship',
    chapter: 12,
    verse: 13,
    theme: t('મિત્રતા', 'मित्रता', 'Friendship'),
    tagline: t('સૌના મિત્ર બનો', 'सबके मित्र बनो', 'Be a friend to all'),
    art: 'play_together',
    storyArt: 'dog',
    lines: ['अद्वेष्टा सर्वभूतानां', 'मैत्रः करुण एव च ।', 'निर्ममो निरहङ्कारः', 'समदुःखसुखः क्षमी ॥'],
    meaning: t(
      'જે કોઈનો દ્વેષ ન કરે, સૌનો મિત્ર અને દયાળુ હોય, અભિમાન ન કરે, સુખ-દુઃખમાં સરખો રહે અને માફ કરે, તે ભગવાનને વહાલો છે.',
      'जो किसी से द्वेष न करे, सबका मित्र और दयालु हो, घमंड न करे, सुख-दुःख में समान रहे और क्षमा करे, वह भगवान को प्यारा है।',
      'One who hates nobody, who is friendly and kind, not proud, steady in joy and sorrow, and forgiving, is dear to God.',
    ),
    story: t(
      'વરસાદમાં પલળતું ગલૂડિયું જોઈ પરી તેને છાપરા નીચે લઈ આવી અને મમ્મીને બોલાવી.',
      'बारिश में भीगता पिल्ला देखकर परी उसे छत के नीचे ले आई और मम्मी को बुलाया।',
      'Pari saw a puppy getting wet in the rain. She led it under a roof and called her mother.',
    ),
    actions: [t('કોઈને મદદ કરીશ', 'किसी की मदद करना', 'Help someone'), t('માફ કરીશ', 'माफ़ करना', 'Forgive a friend')],
    words: [
      w('अद्वेष्टा', 'દ્વેષ ન કરનાર', 'द्वेष न करने वाला', 'one who hates none'),
      w('सर्वभूतानाम्', 'બધા જીવોનો', 'सब जीवों का', 'of all beings'),
      w('मैत्रः', 'મિત્ર', 'मित्र', 'friendly'),
      w('करुणः', 'દયાળુ', 'दयालु', 'kind'),
      w('एव', 'જ', 'ही', 'indeed'),
      w('च', 'અને', 'और', 'and'),
    ],
    anvaya: [1, 0, 2, 5, 3, 4],
    anvayaMeaning: t('કોઈ જીવનો દ્વેષ ન કરનાર, મિત્ર અને દયાળુ.', 'किसी जीव से द्वेष न करने वाला, मित्र और दयालु।', 'One who hates no being, and is friendly and kind.'),
    quiz: {
      options: [
        { label: t('એકલો બધું રાખે છે', 'अकेला सब रखता है', 'Keeps it all'), art: 'fruit_basket' },
        { label: t('સાથે મળીને રમે છે', 'साथ मिलकर खेलता है', 'Plays together'), art: 'play_together' },
        { label: t('પોતાનાં વખાણ કરે છે', 'अपनी तारीफ़ करता है', 'Shows off'), art: 'trophy' },
      ],
      answer: 1,
      why: t('સૌ સાથે પ્રેમ અને દયા રાખીએ.', 'सबसे प्यार और दया रखें।', 'Be loving and kind to everyone.'),
    },
  },
  {
    id: 'future',
    chapter: 6,
    verse: 5,
    theme: t('સારું ભવિષ્ય', 'अच्छा भविष्य', 'A good future'),
    tagline: t('જાતે આગળ વધો', 'खुद आगे बढ़ो', 'Lift yourself up'),
    art: 'rocket',
    storyArt: 'bicycle',
    lines: ['उद्धरेदात्मनात्मानं', 'नात्मानमवसादयेत् ।', 'आत्मैव ह्यात्मनो', 'बन्धुरात्मैव रिपुरात्मनः ॥'],
    meaning: t(
      'પોતાની મહેનતથી પોતાને આગળ લાવીએ, પોતાને નીચા ન પાડીએ. આપણે જ આપણા મિત્ર છીએ અને આપણે જ આપણા શત્રુ.',
      'अपनी मेहनत से खुद को आगे बढ़ाएँ, खुद को नीचे न गिराएँ। हम ही अपने मित्र हैं और हम ही अपने शत्रु।',
      'Lift yourself up by your own effort and never put yourself down. You can be your own best friend, or your own enemy.',
    ),
    story: t(
      'ધ્રુવી સાઇકલ શીખતાં પડી ગઈ. તેણે કહ્યું, “હું ફરી પ્રયત્ન કરીશ!” થોડા દિવસમાં તે સાઇકલ ચલાવતી થઈ ગઈ.',
      'ध्रुवी साइकिल सीखते हुए गिर गई। उसने कहा, “मैं फिर कोशिश करूँगी!” कुछ दिनों में वह साइकिल चलाने लगी।',
      'Dhruvi fell while learning to cycle. She said, “I will try again!” In a few days she could ride.',
    ),
    actions: [t('ફરી પ્રયત્ન કરીશ', 'फिर कोशिश करना', 'Try once more'), t('રોજ થોડું શીખીશ', 'रोज़ थोड़ा सीखना', 'Learn a bit daily')],
    words: [
      w('उद्धरेत्', 'ઊંચે લાવવું', 'ऊपर उठाए', 'should lift up'),
      w('आत्मना', 'પોતાના વડે', 'अपने द्वारा', 'by oneself'),
      w('आत्मानम्', 'પોતાને', 'अपने को', 'oneself'),
      w('न', 'નહીં', 'नहीं', 'not'),
      w('आत्मानम्', 'પોતાને', 'अपने को', 'oneself'),
      w('अवसादयेत्', 'નીચે પાડવું', 'नीचे गिराए', 'should put down'),
    ],
    anvaya: [1, 2, 0, 4, 3, 5],
    anvayaMeaning: t('પોતાના વડે પોતાને ઊંચે લાવવું, પોતાને નીચે ન પાડવું.', 'अपने द्वारा अपने को ऊपर उठाएँ, नीचे न गिराएँ।', 'Lift yourself by yourself; do not put yourself down.'),
    quiz: {
      options: [
        { label: t('“મને નહીં આવડે” કહે છે', '“मुझसे नहीं होगा” कहता है', 'Says “I can’t”'), art: 'clouds' },
        { label: t('બીજાની રાહ જુએ છે', 'दूसरों की राह देखता है', 'Waits for others'), art: 'clock' },
        { label: t('પડીને ફરી પ્રયત્ન કરે છે', 'गिरकर फिर कोशिश करता है', 'Falls and tries again'), art: 'bicycle' },
      ],
      answer: 2,
      why: t('પોતાની મહેનત જ આપણને આગળ લઈ જાય છે.', 'अपनी मेहनत ही हमें आगे ले जाती है।', 'Our own effort takes us forward.'),
    },
  },
  {
    id: 'learning',
    chapter: 4,
    verse: 39,
    theme: t('જ્ઞાન', 'ज्ञान', 'Learning'),
    tagline: t('વિશ્વાસથી શીખો', 'विश्वास से सीखो', 'Learn with trust'),
    art: 'scholar',
    storyArt: 'telescope',
    lines: ['श्रद्धावाँल्लभते ज्ञानं', 'तत्परः संयतेन्द्रियः ।', 'ज्ञानं लब्ध्वा परां', 'शान्तिमचिरेणाधिगच्छति ॥'],
    meaning: t(
      'જે શ્રદ્ધાથી, મન લગાવીને અને પોતાના પર કાબૂ રાખીને શીખે છે તેને જ્ઞાન મળે છે. જ્ઞાન મળતાં તેને જલદી પરમ શાંતિ મળે છે.',
      'जो श्रद्धा से, मन लगाकर और खुद पर काबू रखकर सीखता है उसे ज्ञान मिलता है। ज्ञान पाकर उसे जल्दी परम शांति मिलती है।',
      'One who learns with faith, full attention and self-control gains knowledge. With knowledge, great peace soon follows.',
    ),
    story: t(
      'તારાને આકાશના તારા વિશે જાણવું હતું. તે રોજ શિક્ષકને એક પ્રશ્ન પૂછતી અને ધ્યાનથી સાંભળતી.',
      'तारा को आकाश के तारों के बारे में जानना था। वह रोज़ शिक्षक से एक प्रश्न पूछती और ध्यान से सुनती।',
      'Tara wanted to know about the stars. Every day she asked her teacher one question and listened carefully.',
    ),
    actions: [t('એક પ્રશ્ન પૂછીશ', 'एक प्रश्न पूछना', 'Ask one question'), t('ધ્યાનથી સાંભળીશ', 'ध्यान से सुनना', 'Listen carefully')],
    words: [
      w('श्रद्धावान्', 'શ્રદ્ધાવાળો', 'श्रद्धा वाला', 'one with faith'),
      w('लभते', 'મેળવે છે', 'पाता है', 'gains'),
      w('ज्ञानम्', 'જ્ઞાન', 'ज्ञान', 'knowledge'),
      w('तत्परः', 'મન લગાવનાર', 'मन लगाने वाला', 'devoted to it'),
      w('संयतेन्द्रियः', 'કાબૂ રાખનાર', 'संयम रखने वाला', 'self-controlled'),
    ],
    anvaya: [0, 3, 4, 2, 1],
    anvayaMeaning: t('શ્રદ્ધાવાળો, મન લગાવનાર અને કાબૂ રાખનાર જ્ઞાન મેળવે છે.', 'श्रद्धा वाला, मन लगाने वाला और संयमी ज्ञान पाता है।', 'One with faith, attention and self-control gains knowledge.'),
    quiz: {
      options: [
        { label: t('ધ્યાનથી સાંભળી પૂછે છે', 'ध्यान से सुनकर पूछता है', 'Listens and asks'), art: 'scholar' },
        { label: t('વાત સાંભળતો નથી', 'बात नहीं सुनता', 'Does not listen'), art: 'radio' },
        { label: t('“મને બધું આવડે છે” કહે છે', '“मुझे सब आता है” कहता है', 'Says “I know it all”'), art: 'crown' },
      ],
      answer: 0,
      why: t('શ્રદ્ધા અને ધ્યાનથી શીખીએ તો જ્ઞાન મળે.', 'श्रद्धा और ध्यान से सीखें तो ज्ञान मिलता है।', 'Trust and attention bring knowledge.'),
    },
  },
];

export const gitaRef = (l: Pick<GitaLesson, 'chapter' | 'verse'>): string => `${l.chapter}.${l.verse}`;
