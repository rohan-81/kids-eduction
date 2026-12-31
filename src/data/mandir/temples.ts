/**
 * Temples for Mandir Darshan: the 12 jyotirlingas and 10 well-known temples.
 * Teacher check: places, `why` and the retold stories. `note` says where tradition names more than one place.
 */
import type { Tri } from '../sanskrit/types';
import type { StoryArtKey } from './art';

export type TempleId =
  | 'somnath' | 'mallikarjun' | 'mahakal' | 'omkar' | 'kedar' | 'bhima' | 'kashi' | 'trimbak' | 'vaidya' | 'nagesh' | 'ramesh' | 'grish'
  | 'dwarka' | 'puri' | 'badri' | 'tiru' | 'meenakshi' | 'ayodhya' | 'ambaji' | 'pava' | 'akshar' | 'vaishno';
export type TempleGroup = 'jyotirlinga' | 'famous' | 'chardham' | 'gujarat' | 'mataji' | 'south';
export type StateId = 'gujarat' | 'andhra' | 'mp' | 'uttarakhand' | 'maharashtra' | 'up' | 'jharkhand' | 'tamilnadu' | 'odisha' | 'jk';

export interface Temple {
  id: TempleId;
  groups: readonly TempleGroup[];
  /** Used by the quiz; left out when the temple is in two states or tradition names other places too. */
  state?: StateId;
  /** Map position; only the jyotirlingas are on the map. */
  at?: { lat: number; lon: number };
  name: Tri;
  place: Tri;
  whose: Tri;
  /** One short line for the lists. */
  line: Tri;
  why: Tri;
  storyTitle: Tri;
  story: Tri;
  storyArt: StoryArtKey;
  note?: Tri;
}

const t = (gu: string, hi: string, en: string): Tri => ({ gu, hi, en });

export const STATES: Record<StateId, { name: Tri; lat: number; lon: number }> = {
  gujarat: { name: t('ગુજરાત', 'गुजरात', 'Gujarat'), lat: 22.6, lon: 71.6 },
  andhra: { name: t('આંધ્ર પ્રદેશ', 'आंध्र प्रदेश', 'Andhra Pradesh'), lat: 15.6, lon: 79.4 },
  mp: { name: t('મધ્ય પ્રદેશ', 'मध्य प्रदेश', 'Madhya Pradesh'), lat: 23.4, lon: 78.2 },
  uttarakhand: { name: t('ઉત્તરાખંડ', 'उत्तराखंड', 'Uttarakhand'), lat: 30.2, lon: 79.2 },
  maharashtra: { name: t('મહારાષ્ટ્ર', 'महाराष्ट्र', 'Maharashtra'), lat: 19.4, lon: 75.6 },
  up: { name: t('ઉત્તર પ્રદેશ', 'उत्तर प्रदेश', 'Uttar Pradesh'), lat: 26.9, lon: 80.8 },
  jharkhand: { name: t('ઝારખંડ', 'झारखंड', 'Jharkhand'), lat: 23.6, lon: 85.5 },
  tamilnadu: { name: t('તમિલનાડુ', 'तमिलनाडु', 'Tamil Nadu'), lat: 11, lon: 78.4 },
  odisha: { name: t('ઓડિશા', 'ओडिशा', 'Odisha'), lat: 20.5, lon: 84.4 },
  jk: { name: t('જમ્મુ-કાશ્મીર', 'जम्मू-कश्मीर', 'Jammu and Kashmir'), lat: 33.7, lon: 75.2 },
};

/** The first twelve are in jyotirlinga order (1-12). */
export const TEMPLES: readonly Temple[] = [
  {
    id: 'somnath', groups: ['jyotirlinga', 'gujarat'], state: 'gujarat', at: { lat: 20.888, lon: 70.401 },
    name: t('સોમનાથ', 'सोमनाथ', 'Somnath'),
    place: t('પ્રભાસ પાટણ, ગુજરાત', 'प्रभास पाटन, गुजरात', 'Prabhas Patan, Gujarat'),
    whose: t('ભગવાન શિવ (સોમનાથ મહાદેવ)', 'भगवान शिव (सोमनाथ महादेव)', 'Lord Shiva (Somnath Mahadev)'),
    line: t('દરિયાકિનારે પહેલું જ્યોતિર્લિંગ', 'समुद्र किनारे पहला ज्योतिर्लिंग', 'The first jyotirlinga, by the sea'),
    why: t('12 જ્યોતિર્લિંગમાં સૌથી પહેલું ગણાય છે', '12 ज्योतिर्लिंगों में सबसे पहला माना जाता है', 'Counted as the first of the 12 jyotirlingas'),
    storyTitle: t('ચંદ્રની વાર્તા', 'चंद्रमा की कहानी', 'The story of the Moon'),
    story: t('ચંદ્રનું તેજ ઘટવા લાગ્યું. તેણે અહીં શિવજીની ભક્તિ કરી અને તેજ પાછું મળ્યું. ચંદ્ર એટલે સોમ, તેથી નામ સોમનાથ!',
      'चंद्रमा का तेज घटने लगा। उसने यहाँ शिव जी की भक्ति की और तेज वापस मिला। चंद्रमा यानी सोम, इसलिए नाम सोमनाथ!',
      'The Moon began to lose his light. He prayed to Shiva here and his light came back. The Moon is also called Soma, so the name is Somnath!'),
    storyArt: 'moon',
  },
  {
    id: 'mallikarjun', groups: ['jyotirlinga', 'south'], state: 'andhra', at: { lat: 16.074, lon: 78.868 },
    name: t('મલ્લિકાર્જુન', 'मल्लिकार्जुन', 'Mallikarjuna'),
    place: t('શ્રીશૈલમ, આંધ્ર પ્રદેશ', 'श्रीशैलम, आंध्र प्रदेश', 'Srisailam, Andhra Pradesh'),
    whose: t('ભગવાન શિવ અને માતા પાર્વતી', 'भगवान शिव और माता पार्वती', 'Lord Shiva and Mother Parvati'),
    line: t('કૃષ્ણા નદી પાસે પર્વત પર', 'कृष्णा नदी के पास पर्वत पर', 'On a hill near the Krishna river'),
    why: t('અહીં જ્યોતિર્લિંગ અને શક્તિપીઠ બંને છે', 'यहाँ ज्योतिर्लिंग और शक्तिपीठ दोनों हैं', 'It is both a jyotirlinga and a Shakti Peetha'),
    storyTitle: t('કાર્તિકેયની વાર્તા', 'कार्तिकेय की कहानी', 'The story of Kartikeya'),
    story: t('શિવ-પાર્વતીના પુત્ર કાર્તિકેય રિસાઈને પર્વત પર રહેવા ગયા. માતા-પિતા તેમને મળવા ત્યાં આવ્યાં અને પાસે જ રહ્યાં. મલ્લિકા એટલે પાર્વતી અને અર્જુન એટલે શિવ.',
      'शिव-पार्वती के पुत्र कार्तिकेय रूठकर पर्वत पर रहने चले गए। माता-पिता उनसे मिलने वहाँ आए और पास ही रहे। मल्लिका यानी पार्वती और अर्जुन यानी शिव।',
      'Kartikeya, the son of Shiva and Parvati, was upset and went to live on a mountain. His parents came to meet him and stayed close by. Here Mallika means Parvati and Arjuna means Shiva.'),
    storyArt: 'peacock',
  },
  {
    id: 'mahakal', groups: ['jyotirlinga'], state: 'mp', at: { lat: 23.183, lon: 75.768 },
    name: t('મહાકાલેશ્વર', 'महाकालेश्वर', 'Mahakaleshwar'),
    place: t('ઉજ્જૈન, મધ્ય પ્રદેશ', 'उज्जैन, मध्य प्रदेश', 'Ujjain, Madhya Pradesh'),
    whose: t('ભગવાન શિવ (મહાકાલ)', 'भगवान शिव (महाकाल)', 'Lord Shiva (Mahakal)'),
    line: t('ક્ષિપ્રા નદીની નગરીમાં', 'क्षिप्रा नदी की नगरी में', 'In the city of the Shipra river'),
    why: t('વહેલી સવારની ભસ્મ આરતી માટે જાણીતું', 'सुबह की भस्म आरती के लिए प्रसिद्ध', 'Known for its early morning Bhasma Aarti'),
    storyTitle: t('ઉજ્જૈનના રક્ષક', 'उज्जैन के रक्षक', 'The protector of Ujjain'),
    story: t('દૂષણ નામનો અસુર ઉજ્જૈનના લોકોને હેરાન કરતો હતો. લોકોએ શિવજીને પ્રાર્થના કરી. શિવજી મહાકાલ રૂપે પ્રગટ થયા અને સૌનું રક્ષણ કર્યું.',
      'दूषण नाम का असुर उज्जैन के लोगों को परेशान करता था। लोगों ने शिव जी से प्रार्थना की। शिव जी महाकाल रूप में प्रकट हुए और सबकी रक्षा की।',
      'A demon named Dushana troubled the people of Ujjain. They prayed to Shiva. He appeared as Mahakal and protected everyone.'),
    storyArt: 'trident',
  },
  {
    id: 'omkar', groups: ['jyotirlinga'], state: 'mp', at: { lat: 22.245, lon: 76.151 },
    name: t('ઓમકારેશ્વર', 'ओंकारेश्वर', 'Omkareshwar'),
    place: t('નર્મદા તટ, મધ્ય પ્રદેશ', 'नर्मदा तट, मध्य प्रदेश', 'Narmada river, Madhya Pradesh'),
    whose: t('ભગવાન શિવ', 'भगवान शिव', 'Lord Shiva'),
    line: t('નર્મદા નદીના ટાપુ પર', 'नर्मदा नदी के टापू पर', 'On an island in the Narmada'),
    why: t('કહે છે કે ટાપુનો આકાર ઓમ જેવો છે', 'कहते हैं कि टापू का आकार ओम जैसा है', 'The island is said to be shaped like Om'),
    storyTitle: t('રાજા માંધાતા', 'राजा मांधाता', 'King Mandhata'),
    story: t('રાજા માંધાતાએ નર્મદાના ટાપુ પર શિવજીનું લાંબું તપ કર્યું. શિવજી પ્રસન્ન થયા અને અહીં રહ્યા. આજે પણ આ ટાપુ માંધાતા કહેવાય છે.',
      'राजा मांधाता ने नर्मदा के टापू पर शिव जी का लंबा तप किया। शिव जी प्रसन्न हुए और यहीं रहे। आज भी यह टापू मांधाता कहलाता है।',
      'King Mandhata prayed to Shiva for a long time on this island. Shiva was pleased and stayed here. The island is still called Mandhata.'),
    storyArt: 'boat',
  },
  {
    id: 'kedar', groups: ['jyotirlinga'], state: 'uttarakhand', at: { lat: 30.735, lon: 79.067 },
    name: t('કેદારનાથ', 'केदारनाथ', 'Kedarnath'),
    place: t('હિમાલય, ઉત્તરાખંડ', 'हिमालय, उत्तराखंड', 'Himalaya, Uttarakhand'),
    whose: t('ભગવાન શિવ', 'भगवान शिव', 'Lord Shiva'),
    line: t('બરફના પહાડો વચ્ચે', 'बर्फ़ के पहाड़ों के बीच', 'Among the snowy mountains'),
    why: t('ખૂબ ઊંચાઈ પર છે; શિયાળામાં બરફને લીધે બંધ રહે છે', 'बहुत ऊँचाई पर है; सर्दियों में बर्फ़ के कारण बंद रहता है', 'It stands very high up and closes in winter because of snow'),
    storyTitle: t('પાંડવોની યાત્રા', 'पांडवों की यात्रा', 'The journey of the Pandavas'),
    story: t('મહાભારતના યુદ્ધ પછી પાંડવો શિવજીને શોધતા હિમાલય આવ્યા. લાંબી યાત્રા અને સાચી ભક્તિ પછી તેમને અહીં શિવજીનાં દર્શન થયાં.',
      'महाभारत के युद्ध के बाद पांडव शिव जी को खोजते हुए हिमालय आए। लंबी यात्रा और सच्ची भक्ति के बाद उन्हें यहाँ शिव जी के दर्शन हुए।',
      'After the Mahabharata war, the Pandavas came to the Himalaya looking for Shiva. After a long journey and true devotion, they saw him here.'),
    storyArt: 'everest',
  },
  {
    id: 'bhima', groups: ['jyotirlinga'], at: { lat: 19.072, lon: 73.536 },
    name: t('ભીમાશંકર', 'भीमाशंकर', 'Bhimashankar'),
    place: t('પુણે પાસે, મહારાષ્ટ્ર', 'पुणे के पास, महाराष्ट्र', 'Near Pune, Maharashtra'),
    whose: t('ભગવાન શિવ', 'भगवान शिव', 'Lord Shiva'),
    line: t('સહ્યાદ્રિનાં લીલાં જંગલમાં', 'सह्याद्रि के हरे जंगल में', 'In the green Sahyadri forest'),
    why: t('અહીં પાસેથી ભીમા નદી નીકળે છે', 'यहाँ पास से भीमा नदी निकलती है', 'The Bhima river begins near here'),
    storyTitle: t('સારાની જીત', 'अच्छाई की जीत', 'Good wins'),
    story: t('ભીમ નામનો અસુર ભક્તોને સતાવતો હતો. આ અસુર પાંડવ ભીમ નથી. ભક્તોએ શિવજીને પોકાર્યા અને શિવજીએ આવીને સૌને બચાવ્યા.',
      'भीम नाम का असुर भक्तों को सताता था। यह असुर पांडव भीम नहीं है। भक्तों ने शिव जी को पुकारा और शिव जी ने आकर सबको बचाया।',
      'A demon named Bhima troubled the devotees. He is not the Pandava Bhima. They called out to Shiva, and he came and saved them all.'),
    storyArt: 'forest',
    note: t('કેટલાક લોકો અસમના ભીમાશંકરને આ જ્યોતિર્લિંગ માને છે.', 'कुछ लोग असम के भीमाशंकर को यह ज्योतिर्लिंग मानते हैं।', 'Some people believe this jyotirlinga is the Bhimashankar in Assam.'),
  },
  {
    id: 'kashi', groups: ['jyotirlinga'], state: 'up', at: { lat: 25.311, lon: 83.011 },
    name: t('કાશી વિશ્વનાથ', 'काशी विश्वनाथ', 'Kashi Vishwanath'),
    place: t('વારાણસી, ઉત્તર પ્રદેશ', 'वाराणसी, उत्तर प्रदेश', 'Varanasi, Uttar Pradesh'),
    whose: t('ભગવાન શિવ (વિશ્વનાથ)', 'भगवान शिव (विश्वनाथ)', 'Lord Shiva (Vishwanath)'),
    line: t('ગંગાકિનારે, સોનેરી શિખર', 'गंगा किनारे, सुनहरा शिखर', 'By the Ganga, with golden spires'),
    why: t('ગંગાકિનારે, ભારતની ખૂબ પ્રાચીન નગરીમાં', 'गंगा किनारे, भारत की बहुत प्राचीन नगरी में', 'It is by the Ganga in one of India’s oldest cities'),
    storyTitle: t('શિવજીની વહાલી નગરી', 'शिव जी की प्यारी नगरी', 'Shiva’s dear city'),
    story: t('કહે છે કે કાશી શિવજીને ખૂબ વહાલી છે. તે આ નગરીને પોતાના ત્રિશૂળ પર ધારણ કરે છે. વિશ્વનાથ એટલે આખા વિશ્વના નાથ.',
      'कहते हैं कि काशी शिव जी को बहुत प्यारी है। वे इस नगरी को अपने त्रिशूल पर धारण करते हैं। विश्वनाथ यानी पूरे विश्व के नाथ।',
      'It is said that Kashi is very dear to Shiva and that he holds the city on his trident. Vishwanath means the lord of the whole world.'),
    storyArt: 'trident',
  },
  {
    id: 'trimbak', groups: ['jyotirlinga'], state: 'maharashtra', at: { lat: 19.932, lon: 73.531 },
    name: t('ત્ર્યંબકેશ્વર', 'त्र्यंबकेश्वर', 'Trimbakeshwar'),
    place: t('નાસિક પાસે, મહારાષ્ટ્ર', 'नासिक के पास, महाराष्ट्र', 'Near Nashik, Maharashtra'),
    whose: t('ભગવાન શિવ', 'भगवान शिव', 'Lord Shiva'),
    line: t('બ્રહ્મગિરિ પર્વતની પાસે', 'ब्रह्मगिरि पर्वत के पास', 'Beside Brahmagiri hill'),
    why: t('અહીં પાસેથી ગોદાવરી નદી નીકળે છે', 'यहाँ पास से गोदावरी नदी निकलती है', 'The Godavari river begins near here'),
    storyTitle: t('ગોદાવરીની વાર્તા', 'गोदावरी की कहानी', 'The story of the Godavari'),
    story: t('ઋષિ ગૌતમે અહીં શિવજીની ભક્તિ કરી. શિવજીની કૃપાથી ધરતી પર પવિત્ર નદી વહેવા લાગી. એ નદી એટલે ગોદાવરી.',
      'ऋषि गौतम ने यहाँ शिव जी की भक्ति की। शिव जी की कृपा से धरती पर पवित्र नदी बहने लगी। वही नदी गोदावरी है।',
      'Sage Gautama prayed to Shiva here. By Shiva’s grace a holy river began to flow on the earth. That river is the Godavari.'),
    storyArt: 'water',
  },
  {
    id: 'vaidya', groups: ['jyotirlinga'], at: { lat: 24.493, lon: 86.7 },
    name: t('વૈદ્યનાથ', 'वैद्यनाथ', 'Vaidyanath'),
    place: t('દેવઘર, ઝારખંડ', 'देवघर, झारखंड', 'Deoghar, Jharkhand'),
    whose: t('ભગવાન શિવ (વૈદ્યનાથ)', 'भगवान शिव (वैद्यनाथ)', 'Lord Shiva (Vaidyanath)'),
    line: t('શ્રાવણમાં મોટો મેળો', 'सावन में बड़ा मेला', 'A big fair in the month of Shravan'),
    why: t('શ્રાવણમાં ભક્તો દૂરથી ચાલીને ગંગાજળ લાવે છે', 'सावन में भक्त दूर से पैदल गंगाजल लाते हैं', 'In Shravan, devotees walk a long way carrying Ganga water'),
    storyTitle: t('રાવણ અને શિવલિંગ', 'रावण और शिवलिंग', 'Ravana and the Shivalinga'),
    story: t('રાવણ શિવલિંગ લઈને લંકા જતો હતો. શરત હતી કે રસ્તામાં તેને નીચે ન મૂકવું. પણ શિવલિંગ અહીં નીચે મુકાઈ ગયું અને અહીં જ રહ્યું.',
      'रावण शिवलिंग लेकर लंका जा रहा था। शर्त थी कि रास्ते में उसे नीचे न रखे। पर शिवलिंग यहाँ नीचे रखा गया और यहीं रह गया।',
      'Ravana was carrying a Shivalinga to Lanka. The rule was not to put it down on the way. But it was put down here, and here it stayed.'),
    storyArt: 'water',
    note: t('કેટલાક લોકો મહારાષ્ટ્રના પરળી વૈજનાથને આ જ્યોતિર્લિંગ માને છે.', 'कुछ लोग महाराष्ट्र के परली वैजनाथ को यह ज्योतिर्लिंग मानते हैं।', 'Some people believe this jyotirlinga is Parli Vaijnath in Maharashtra.'),
  },
  {
    id: 'nagesh', groups: ['jyotirlinga', 'gujarat'], at: { lat: 22.336, lon: 69.087 },
    name: t('નાગેશ્વર', 'नागेश्वर', 'Nageshwar'),
    place: t('દ્વારકા પાસે, ગુજરાત', 'द्वारका के पास, गुजरात', 'Near Dwarka, Gujarat'),
    whose: t('ભગવાન શિવ (નાગોના ઈશ્વર)', 'भगवान शिव (नागों के ईश्वर)', 'Lord Shiva (lord of the serpents)'),
    line: t('શિવજીની મોટી પ્રતિમા', 'शिव जी की बड़ी प्रतिमा', 'A very big statue of Shiva'),
    why: t('મંદિર પાસે શિવજીની ખૂબ મોટી પ્રતિમા છે', 'मंदिर के पास शिव जी की बहुत बड़ी प्रतिमा है', 'There is a very big statue of Shiva beside the temple'),
    storyTitle: t('ભક્ત સુપ્રિય', 'भक्त सुप्रिय', 'Supriya the devotee'),
    story: t('દારુક નામના અસુરે શિવભક્ત સુપ્રિયને કેદ કર્યો. સુપ્રિય ડર્યો નહીં અને ઓમ નમઃ શિવાય બોલતો રહ્યો. શિવજી આવ્યા અને ભક્તનું રક્ષણ કર્યું.',
      'दारुक नाम के असुर ने शिवभक्त सुप्रिय को कैद किया। सुप्रिय डरा नहीं और ओम नमः शिवाय बोलता रहा। शिव जी आए और भक्त की रक्षा की।',
      'A demon named Daruka locked up Supriya, a devotee of Shiva. Supriya was not afraid and kept saying Om Namah Shivaya. Shiva came and protected him.'),
    storyArt: 'cobra',
    note: t('કેટલાક લોકો મહારાષ્ટ્રના ઔંઢા નાગનાથ કે ઉત્તરાખંડના જાગેશ્વરને આ જ્યોતિર્લિંગ માને છે.', 'कुछ लोग महाराष्ट्र के औंढा नागनाथ या उत्तराखंड के जागेश्वर को यह ज्योतिर्लिंग मानते हैं।', 'Some people believe this jyotirlinga is Aundha Nagnath in Maharashtra or Jageshwar in Uttarakhand.'),
  },
  {
    id: 'ramesh', groups: ['jyotirlinga', 'chardham', 'south'], state: 'tamilnadu', at: { lat: 9.288, lon: 79.317 },
    name: t('રામેશ્વરમ', 'रामेश्वरम', 'Rameshwaram'),
    place: t('રામનાથપુરમ, તમિલનાડુ', 'रामनाथपुरम, तमिलनाडु', 'Ramanathapuram, Tamil Nadu'),
    whose: t('ભગવાન શિવ (રામનાથસ્વામી)', 'भगवान शिव (रामनाथस्वामी)', 'Lord Shiva (Ramanathaswamy)'),
    line: t('દરિયા વચ્ચે ટાપુ પર', 'समुद्र के बीच टापू पर', 'On an island in the sea'),
    why: t('લાંબી અને સુંદર થાંભલાવાળી પરસાળ માટે જાણીતું', 'लंबे और सुंदर खंभों वाले गलियारे के लिए प्रसिद्ध', 'Known for its long, beautiful halls of pillars'),
    storyTitle: t('શ્રીરામની પૂજા', 'श्रीराम की पूजा', 'Rama’s prayer'),
    story: t('શ્રીરામે અહીં શિવજીની પૂજા કરી. કહે છે કે સીતા માતાએ દરિયાની રેતીથી શિવલિંગ બનાવ્યું. રામના ઈશ્વર, એટલે રામેશ્વર!',
      'श्रीराम ने यहाँ शिव जी की पूजा की। कहते हैं कि सीता माता ने समुद्र की रेत से शिवलिंग बनाया। राम के ईश्वर, यानी रामेश्वर!',
      'Rama worshipped Shiva here. It is said that Mother Sita made the Shivalinga from sea sand. The lord of Rama is Rameshwar!'),
    storyArt: 'ocean',
  },
  {
    id: 'grish', groups: ['jyotirlinga'], state: 'maharashtra', at: { lat: 20.025, lon: 75.17 },
    name: t('ઘૃષ્ણેશ્વર', 'घृष्णेश्वर', 'Grishneshwar'),
    place: t('ઈલોરા પાસે, મહારાષ્ટ્ર', 'एलोरा के पास, महाराष्ट्र', 'Near Ellora, Maharashtra'),
    whose: t('ભગવાન શિવ', 'भगवान शिव', 'Lord Shiva'),
    line: t('લાલ પથ્થરનું સુંદર મંદિર', 'लाल पत्थर का सुंदर मंदिर', 'A lovely red stone temple'),
    why: t('ઈલોરાની પ્રખ્યાત ગુફાઓની પાસે છે', 'एलोरा की प्रसिद्ध गुफाओं के पास है', 'It is close to the famous Ellora caves'),
    storyTitle: t('ભક્ત ઘુશ્મા', 'भक्त घुश्मा', 'Ghushma the devotee'),
    story: t('ઘુશ્મા રોજ માટીનાં શિવલિંગ બનાવી પૂજા કરતાં. દુઃખ આવ્યું ત્યારે પણ તેમણે ભક્તિ ન છોડી. શિવજી પ્રસન્ન થયા અને તેમનો દીકરો પાછો મળ્યો.',
      'घुश्मा रोज़ मिट्टी के शिवलिंग बनाकर पूजा करती थीं। दुख आया तब भी उन्होंने भक्ति नहीं छोड़ी। शिव जी प्रसन्न हुए और उनका बेटा वापस मिला।',
      'Every day Ghushma made Shivalingas from clay and prayed. Even in sad times she did not give up. Shiva was pleased and her son came back to her.'),
    storyArt: 'lotus',
  },
  {
    id: 'dwarka', groups: ['famous', 'chardham', 'gujarat'], state: 'gujarat',
    name: t('દ્વારકાધીશ', 'द्वारकाधीश', 'Dwarkadhish'),
    place: t('દ્વારકા, ગુજરાત', 'द्वारका, गुजरात', 'Dwarka, Gujarat'),
    whose: t('શ્રીકૃષ્ણ', 'श्रीकृष्ण', 'Shri Krishna'),
    line: t('શિખર પર ઊંચે ફરકતી ધજા', 'शिखर पर ऊँची लहराती ध्वजा', 'A flag flying high on the spire'),
    why: t('ચાર ધામમાંનું એક; શિખર પર મોટી ધજા ફરકે છે', 'चार धाम में से एक; शिखर पर बड़ी ध्वजा लहराती है', 'One of the Char Dham, with a big flag on its spire'),
    storyTitle: t('કૃષ્ણની નગરી', 'कृष्ण की नगरी', 'Krishna’s city'),
    story: t('શ્રીકૃષ્ણ લોકોને યુદ્ધથી બચાવવા મથુરાથી દરિયાકિનારે આવ્યા. તેમણે દ્વારકા નગરી વસાવી. દ્વારકાના રાજા, એટલે દ્વારકાધીશ!',
      'श्रीकृष्ण लोगों को युद्ध से बचाने मथुरा से समुद्र किनारे आए। उन्होंने द्वारका नगरी बसाई। द्वारका के राजा, यानी द्वारकाधीश!',
      'To keep his people safe from war, Krishna came from Mathura to the sea. He built the city of Dwarka. The king of Dwarka is Dwarkadhish!'),
    storyArt: 'flag',
  },
  {
    id: 'puri', groups: ['famous', 'chardham'], state: 'odisha',
    name: t('જગન્નાથ પુરી', 'जगन्नाथ पुरी', 'Jagannath Puri'),
    place: t('પુરી, ઓડિશા', 'पुरी, ओडिशा', 'Puri, Odisha'),
    whose: t('શ્રીજગન્નાથ', 'श्रीजगन्नाथ', 'Shri Jagannath'),
    line: t('ભવ્ય રથયાત્રા', 'भव्य रथयात्रा', 'The grand Rath Yatra'),
    why: t('દર વર્ષે મોટા રથની ભવ્ય રથયાત્રા નીકળે છે', 'हर साल बड़े रथों की भव्य रथयात्रा निकलती है', 'Huge chariots go out every year in the Rath Yatra'),
    storyTitle: t('રથની સવારી', 'रथ की सवारी', 'A chariot ride'),
    story: t('રથયાત્રામાં જગન્નાથજી, ભાઈ બલભદ્ર અને બહેન સુભદ્રા ત્રણ મોટા રથમાં બેસીને ગુંડિચા મંદિરે જાય છે. હજારો લોકો સાથે મળીને રથ ખેંચે છે.',
      'रथयात्रा में जगन्नाथ जी, भाई बलभद्र और बहन सुभद्रा तीन बड़े रथों में बैठकर गुंडिचा मंदिर जाते हैं। हज़ारों लोग मिलकर रथ खींचते हैं।',
      'In the Rath Yatra, Jagannath, his brother Balabhadra and his sister Subhadra ride three big chariots to the Gundicha temple. Thousands of people pull them together.'),
    storyArt: 'chariot',
  },
  {
    id: 'badri', groups: ['famous', 'chardham'], state: 'uttarakhand',
    name: t('બદ્રીનાથ', 'बद्रीनाथ', 'Badrinath'),
    place: t('હિમાલય, ઉત્તરાખંડ', 'हिमालय, उत्तराखंड', 'Himalaya, Uttarakhand'),
    whose: t('ભગવાન વિષ્ણુ', 'भगवान विष्णु', 'Lord Vishnu'),
    line: t('અલકનંદા નદીના કિનારે', 'अलकनंदा नदी के किनारे', 'On the bank of the Alaknanda'),
    why: t('ચાર ધામમાંનું એક, હિમાલયની ગોદમાં', 'चार धाम में से एक, हिमालय की गोद में', 'One of the Char Dham, high in the Himalaya'),
    storyTitle: t('બોરડીનો છાંયો', 'बेर के पेड़ की छाया', 'The shade of the berry tree'),
    story: t('ભગવાન વિષ્ણુ અહીં તપ કરતા હતા. ઠંડી અને તાપથી બચાવવા લક્ષ્મીજી બોરડીનું ઝાડ બન્યાં. બોરડીને બદરી કહે છે, તેથી નામ બદ્રીનાથ!',
      'भगवान विष्णु यहाँ तप कर रहे थे। ठंड और धूप से बचाने के लिए लक्ष्मी जी बेर का पेड़ बन गईं। बेर के पेड़ को बदरी कहते हैं, इसलिए नाम बद्रीनाथ!',
      'Vishnu was meditating here. To guard him from cold and sun, Lakshmi became a berry tree. That tree is called badari, so the name is Badrinath!'),
    storyArt: 'tree',
  },
  {
    id: 'tiru', groups: ['famous', 'south'], state: 'andhra',
    name: t('તિરુપતિ બાલાજી', 'तिरुपति बालाजी', 'Tirupati Balaji'),
    place: t('તિરુમલા, આંધ્ર પ્રદેશ', 'तिरुमला, आंध्र प्रदेश', 'Tirumala, Andhra Pradesh'),
    whose: t('વેંકટેશ્વર', 'वेंकटेश्वर', 'Venkateshwara'),
    line: t('સાત ટેકરી અને લાડુ પ્રસાદ', 'सात पहाड़ियाँ और लड्डू प्रसाद', 'Seven hills and laddu prasad'),
    why: t('લાડુના પ્રસાદ માટે આખા દેશમાં જાણીતું', 'लड्डू के प्रसाद के लिए पूरे देश में प्रसिद्ध', 'Known all over India for its laddu prasad'),
    storyTitle: t('સાત ટેકરીની વાર્તા', 'सात पहाड़ियों की कहानी', 'The story of the seven hills'),
    story: t('કહે છે કે તિરુમલાની સાત ટેકરીઓ શેષનાગની સાત ફેણ છે. ભગવાન વિષ્ણુ અહીં વેંકટેશ્વર રૂપે રહે છે. લોકો તેમને વહાલથી બાલાજી કહે છે.',
      'कहते हैं कि तिरुमला की सात पहाड़ियाँ शेषनाग के सात फन हैं। भगवान विष्णु यहाँ वेंकटेश्वर रूप में रहते हैं। लोग उन्हें प्यार से बालाजी कहते हैं।',
      'It is said that the seven hills of Tirumala are the seven hoods of Sheshnag. Vishnu lives here as Venkateshwara. People lovingly call him Balaji.'),
    storyArt: 'mountains',
  },
  {
    id: 'meenakshi', groups: ['famous', 'mataji', 'south'], state: 'tamilnadu',
    name: t('મીનાક્ષી', 'मीनाक्षी', 'Meenakshi'),
    place: t('મદુરાઈ, તમિલનાડુ', 'मदुरै, तमिलनाडु', 'Madurai, Tamil Nadu'),
    whose: t('મીનાક્ષી માતા', 'मीनाक्षी माता', 'Mother Meenakshi'),
    line: t('રંગબેરંગી ઊંચાં ગોપુરમ', 'रंग-बिरंगे ऊँचे गोपुरम', 'Tall, colourful gopurams'),
    why: t('ઊંચાં ગોપુરમ પર હજારો રંગીન મૂર્તિઓ છે', 'ऊँचे गोपुरम पर हज़ारों रंगीन मूर्तियाँ हैं', 'Its tall gopurams are covered with thousands of colourful figures'),
    storyTitle: t('બહાદુર રાજકુમારી', 'बहादुर राजकुमारी', 'The brave princess'),
    story: t('મીનાક્ષી મદુરાઈની બહાદુર રાજકુમારી હતાં અને પાર્વતી માતાનું રૂપ ગણાય છે. તેમનાં લગ્ન સુંદરેશ્વર, એટલે શિવજી સાથે થયાં. એ લગ્નનો ઉત્સવ દર વર્ષે ઊજવાય છે.',
      'मीनाक्षी मदुरै की बहादुर राजकुमारी थीं और पार्वती माता का रूप मानी जाती हैं। उनका विवाह सुंदरेश्वर, यानी शिव जी से हुआ। उस विवाह का उत्सव हर साल मनाया जाता है।',
      'Meenakshi was a brave princess of Madurai, seen as a form of Parvati. She married Sundareshwar, who is Shiva. The wedding is celebrated every year.'),
    storyArt: 'crown',
  },
  {
    id: 'ayodhya', groups: ['famous'], state: 'up',
    name: t('શ્રીરામ મંદિર', 'श्रीराम मंदिर', 'Shri Ram Mandir'),
    place: t('અયોધ્યા, ઉત્તર પ્રદેશ', 'अयोध्या, उत्तर प्रदेश', 'Ayodhya, Uttar Pradesh'),
    whose: t('શ્રીરામ', 'श्रीराम', 'Shri Ram'),
    line: t('શ્રીરામની જન્મભૂમિ', 'श्रीराम की जन्मभूमि', 'The birthplace of Shri Ram'),
    why: t('શ્રીરામની જન્મભૂમિ; અહીં બાળ સ્વરૂપ રામલલ્લા બિરાજે છે', 'श्रीराम की जन्मभूमि; यहाँ बाल रूप रामलला विराजते हैं', 'The birthplace of Shri Ram, who is worshipped here as the child Ram Lalla'),
    storyTitle: t('દીવાની હારમાળા', 'दीपों की पंक्ति', 'Rows of lamps'),
    story: t('ચૌદ વર્ષના વનવાસ પછી રામ, સીતા અને લક્ષ્મણ અયોધ્યા પાછાં આવ્યાં. લોકોએ ખુશીમાં ઘરે ઘરે દીવા કર્યા. આપણે દિવાળી પર પણ દીવા કરીએ છીએ!',
      'चौदह साल के वनवास के बाद राम, सीता और लक्ष्मण अयोध्या लौटे। लोगों ने खुशी में घर-घर दीप जलाए। हम दिवाली पर भी दीप जलाते हैं!',
      'After fourteen years in the forest, Rama, Sita and Lakshmana came back to Ayodhya. Happy people lit lamps in every home. We light lamps on Diwali too!'),
    storyArt: 'diya',
  },
  {
    id: 'ambaji', groups: ['famous', 'gujarat', 'mataji'], state: 'gujarat',
    name: t('અંબાજી', 'अंबाजी', 'Ambaji'),
    place: t('બનાસકાંઠા, ગુજરાત', 'बनासकांठा, गुजरात', 'Banaskantha, Gujarat'),
    whose: t('અંબા માતા', 'अंबा माता', 'Mother Amba'),
    line: t('ભાદરવી પૂનમનો મેળો', 'भादरवी पूनम का मेला', 'The Bhadarvi Poonam fair'),
    why: t('ભાદરવી પૂનમે લાખો લોકો ચાલીને દર્શને આવે છે', 'भादरवी पूनम पर लाखों लोग पैदल दर्शन को आते हैं', 'Lakhs of people walk here for the Bhadarvi Poonam fair'),
    storyTitle: t('ગબ્બરની જ્યોત', 'गब्बर की ज्योति', 'The lamp on Gabbar hill'),
    story: t('મંદિર પાસે ગબ્બર નામનો ડુંગર છે. કહે છે કે માતાજીનું મૂળ સ્થાન ત્યાં છે અને ત્યાં અખંડ જ્યોત છે. મુખ્ય મંદિરમાં મૂર્તિ નહીં, પણ યંત્રની પૂજા થાય છે.',
      'मंदिर के पास गब्बर नाम की पहाड़ी है। कहते हैं कि माता जी का मूल स्थान वहाँ है और वहाँ अखंड ज्योति है। मुख्य मंदिर में मूर्ति नहीं, यंत्र की पूजा होती है।',
      'Near the temple is a hill called Gabbar. It is said to be the Mother’s first home, and a lamp always burns there. In the main temple a yantra is worshipped, not an image.'),
    storyArt: 'diya',
  },
  {
    id: 'pava', groups: ['famous', 'gujarat', 'mataji'], state: 'gujarat',
    name: t('પાવાગઢ', 'पावागढ़', 'Pavagadh'),
    place: t('પંચમહાલ, ગુજરાત', 'पंचमहल, गुजरात', 'Panchmahal, Gujarat'),
    whose: t('મહાકાળી માતા', 'महाकाली माता', 'Mother Mahakali'),
    line: t('ડુંગરની ટોચે મંદિર', 'पहाड़ी की चोटी पर मंदिर', 'A temple on the hilltop'),
    why: t('ડુંગરની ટોચ પર છે; પગથિયાં અને રોપ-વેથી જવાય છે', 'पहाड़ी की चोटी पर है; सीढ़ियों और रोप-वे से जाते हैं', 'It is on a hilltop, reached by steps and a ropeway'),
    storyTitle: t('વિશ્વામિત્રી નદી', 'विश्वामित्री नदी', 'The Vishwamitri river'),
    story: t('કહે છે કે ઋષિ વિશ્વામિત્રે પાવાગઢ પર તપ કર્યું હતું. આ ડુંગરમાંથી નીકળતી નદીનું નામ પણ વિશ્વામિત્રી છે. તે વડોદરા શહેરમાંથી વહે છે.',
      'कहते हैं कि ऋषि विश्वामित्र ने पावागढ़ पर तप किया था। इस पहाड़ी से निकलने वाली नदी का नाम भी विश्वामित्री है। वह वडोदरा शहर से होकर बहती है।',
      'It is said that sage Vishwamitra prayed on Pavagadh. The river that begins on this hill is called Vishwamitri. It flows through the city of Vadodara.'),
    storyArt: 'mountains',
  },
  {
    id: 'akshar', groups: ['famous', 'gujarat'],
    name: t('અક્ષરધામ', 'अक्षरधाम', 'Akshardham'),
    place: t('ગાંધીનગર અને દિલ્હી', 'गांधीनगर और दिल्ली', 'Gandhinagar and Delhi'),
    whose: t('ભગવાન સ્વામિનારાયણ', 'भगवान स्वामीनारायण', 'Bhagwan Swaminarayan'),
    line: t('સુંદર કોતરણી અને બગીચા', 'सुंदर नक्काशी और बगीचे', 'Fine carving and gardens'),
    why: t('પથ્થરની સુંદર કોતરણી, બગીચા અને પ્રદર્શન માટે જાણીતું', 'पत्थर की सुंदर नक्काशी, बगीचों और प्रदर्शनी के लिए प्रसिद्ध', 'Known for its stone carving, gardens and exhibitions'),
    storyTitle: t('ગુરુનું સપનું', 'गुरु का सपना', 'A guru’s dream'),
    story: t('યોગીજી મહારાજની ઇચ્છા હતી કે દિલ્હીમાં યમુનાકિનારે સુંદર મંદિર બને. પ્રમુખસ્વામી મહારાજે એ ઇચ્છા પૂરી કરી. હજારો કારીગરો અને સ્વયંસેવકોએ સાથે મળીને સેવા કરી.',
      'योगीजी महाराज की इच्छा थी कि दिल्ली में यमुना किनारे सुंदर मंदिर बने। प्रमुखस्वामी महाराज ने यह इच्छा पूरी की। हज़ारों कारीगरों और स्वयंसेवकों ने मिलकर सेवा की।',
      'Yogiji Maharaj wished for a beautiful temple by the Yamuna in Delhi. Pramukh Swami Maharaj made that wish come true. Thousands of craftspeople and volunteers worked together.'),
    storyArt: 'lotus',
  },
  {
    id: 'vaishno', groups: ['famous', 'mataji'], state: 'jk',
    name: t('વૈષ્ણોદેવી', 'वैष्णो देवी', 'Vaishno Devi'),
    place: t('કટરા, જમ્મુ-કાશ્મીર', 'कटरा, जम्मू-कश्मीर', 'Katra, Jammu and Kashmir'),
    whose: t('વૈષ્ણોદેવી માતા', 'वैष्णो देवी माता', 'Mother Vaishno Devi'),
    line: t('ત્રિકુટ પર્વતની ગુફા', 'त्रिकुट पर्वत की गुफा', 'A cave in the Trikuta hills'),
    why: t('પર્વતની ગુફામાં છે; ભક્તો લાંબું ચાલીને જાય છે', 'पर्वत की गुफा में है; भक्त लंबी पैदल यात्रा करके जाते हैं', 'It is in a mountain cave, and devotees walk a long way to reach it'),
    storyTitle: t('ભક્ત શ્રીધર', 'भक्त श्रीधर', 'Shridhar the devotee'),
    story: t('શ્રીધર નામના ગરીબ ભક્તે ગામને જમાડવાનું નક્કી કર્યું, પણ ઘરમાં અનાજ ઓછું હતું. માતાજી નાની કન્યા બનીને આવ્યાં અને સૌને પેટ ભરીને જમાડ્યા.',
      'श्रीधर नाम के गरीब भक्त ने गाँव को भोजन कराने का निश्चय किया, पर घर में अनाज कम था। माता जी छोटी कन्या बनकर आईं और सबको पेट भर भोजन कराया।',
      'Shridhar, a poor devotee, wanted to feed his village but had little food at home. The Mother came as a little girl and served everyone until they were full.'),
    storyArt: 'mountains',
  },
];

export const templesIn = (group: TempleGroup): readonly Temple[] => TEMPLES.filter((x) => x.groups.includes(group));
export const JYOTIRLINGAS = templesIn('jyotirlinga');
export const FAMOUS_TEMPLES = templesIn('famous');
export const getTemple = (id: string | undefined): Temple | undefined => TEMPLES.find((x) => x.id === id);

/** "Somnath Temple", but never "Shri Ram Mandir Temple". */
export const templeTitle = ({ name }: Temple): Tri => ({
  gu: name.gu.includes('મંદિર') ? name.gu : `${name.gu} મંદિર`,
  hi: name.hi.includes('मंदिर') ? name.hi : `${name.hi} मंदिर`,
  en: name.en.includes('Mandir') ? name.en : `${name.en} Temple`,
});
