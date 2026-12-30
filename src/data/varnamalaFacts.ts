import type { AppLanguage } from '../types';

export interface VarnamalaFactEntry {
  gu: string;
  hi: string;
  en: string;
}

/**
 * Character-specific, kid-friendly educational facts for every Gujarati Varnamala,
 * Gujarati Barakhadi, and Hindi Varnamala lesson so each letter teaches something
 * meaningful, warm, and memorable instead of generic boilerplate text.
 */
export const VARNAMALA_FACTS_MAP: Record<string, VarnamalaFactEntry> = {
  // =========================================================================
  // GUJARATI SWAR (ગુજરાતી સ્વર) — 13 letters
  // =========================================================================
  'gu-swar-1': {
    gu: 'અ એ ગુજરાતી સ્વરનો પહેલો અક્ષર છે! અ થી અનાનસ — મીઠું અને ખાટું ફળ, જેના માથે પાંદડાનો તાજ હોય છે.',
    hi: 'अ गुजराती स्वर का पहला अक्षर है! अ से अनानस — मीठा और रसीला फल, जिसके सिर पर पत्तों का ताज होता है।',
    en: 'અ (a) is the very first Gujarati vowel! Just like in અનાનસ (pineapple), a sweet juicy fruit with a leafy crown.',
  },
  'gu-swar-2': {
    gu: 'આ બોલતી વખતે મોં મોટું ખૂલે છે! આ થી આગગાડી — છુક-છુક કરતી પાટા પર દોડે અને દૂર-દૂર ફરવા લઈ જાય.',
    hi: 'आ बोलते समय मुँह बड़ा खुलता है! आ से आगगाड़ी (रेलगाड़ी) — छुक-छुक करके पटरी पर चलती है।',
    en: 'આ (aa) is a long open vowel sound! As in આગગાડી (train), which chugs along tracks taking us on fun trips.',
  },
  'gu-swar-3': {
    gu: 'ઇ એ નાનો (હ્રસ્વ) સ્વર છે — ટૂંકો અને હળવો બોલાય! ઇ થી ઇયળ, જે પાંદડા ખાઈને સુંદર પતંગિયું બને છે.',
    hi: 'इ छोटा (ह्रस्व) स्वर है — इसे जल्दी और हल्का बोलते हैं! इ से इयळ (इल्ली), जो आगे चलकर तितली बनती है।',
    en: 'ઇ (i) is a short, crisp vowel sound! Like in ઇયળ (caterpillar), which eats leaves and grows into a butterfly.',
  },
  'gu-swar-4': {
    gu: 'ઈ એ મોટો (દીર્ઘ) સ્વર છે — થોડો લંબાવીને બોલાય! ઈ થી ઈશ્વર, જે સૌને પ્રેમ અને સદબુદ્ધિ આપે છે.',
    hi: 'ई बड़ा (दीर्घ) स्वर है — इसे थोड़ा खींचकर बोलते हैं! ई से ईश्वर, जो सबके साथी और रक्षक हैं।',
    en: 'ઈ (ee) is a long smiling vowel sound! Remember ઈશ્વર (God), or everyday words like ઈંટ (brick).',
  },
  'gu-swar-5': {
    gu: 'ઉ બોલતી વખતે હોઠ નાના ગોળ થાય છે! ઉ થી ઉંદર — નાનકડો અને ચપળ, જેને દોડવું ખૂબ ગમે છે.',
    hi: 'उ बोलते समय होंठ हल्के गोल हो जाते हैं! उ से उंदर (चूहा) — छोटा और फुर्तीला जीव।',
    en: 'ઉ (u) is a short rounded vowel sound! Like in ઉંદર (mouse), tiny, curious, and quick on its feet.',
  },
  'gu-swar-6': {
    gu: 'ઊ એ લાંબો સ્વર છે! ઊ થી ઊંટ — રણનું જહાજ! એ ઘણા દિવસ પાણી વગર રેતીમાં ચાલી શકે છે.',
    hi: 'ऊ लंबा स्वर है! ऊ से ऊँट — रेगिस्तान का जहाज़! यह कई दिन बिना पानी के रेत में चल सकता है।',
    en: 'ઊ (oo) is a long rounded vowel! Think of ઊંટ (camel), called the ship of the desert because it walks miles on sand.',
  },
  'gu-swar-7': {
    gu: 'ઋ નો અવાજ “રિ” જેવો મીઠો આવે છે! ઋ થી ઋષિ — શાંત, જ્ઞાની અને સદા સારી વાતો શીખવનાર.',
    hi: 'ऋ की ध्वनि “रि” जैसी आती है! ऋ से ऋषि — शांत और ज्ञानी, जो हमेशा अच्छी बातें सिखाते हैं।',
    en: 'ઋ (ri) sounds like a gentle “ri”! Think of ઋષિ (sage) or ઋતુ (season), like summer, monsoon, and winter.',
  },
  'gu-swar-8': {
    gu: 'એ બોલતી વખતે હોઠ થોડા પહોળા થાય છે! એ થી એરણ — લુહાર તેના પર લોખંડ રાખીને ઓજારો બનાવે છે.',
    hi: 'ए बोलते समय होंठ हल्के फैलते हैं! ए से एरण (निहाई) — जिस पर लोहार लोहा पीटकर औज़ार बनाता है।',
    en: 'એ (e) sounds like “ay”! Like in એરણ (anvil), the sturdy iron block a blacksmith works on, or એક (one).',
  },
  'gu-swar-9': {
    gu: 'ઐ બોલવામાં “અ” અને “ઈ” નો મીઠો મેળ થાય છે! ઐ થી ઐરાવત — સફેદ રંગનો દિવ્ય હાથી, ઇન્દ્રનું વાહન.',
    hi: 'ऐ में “अ” और “इ” की मिली हुई आवाज़ आती है! ऐ से ऐरावत — सफ़ेद रंग का दिव्य हाथी।',
    en: 'ઐ (ai) blends softly like “ai”! As in ઐરાવત (Airavata), the famous white elephant from Indian stories.',
  },
  'gu-swar-10': {
    gu: 'ઓ બોલતી વખતે હોઠ પૂરેપૂરા ગોળ થાય છે! ઓ થી ઓશીકું — રાતે સૂતી વખતે માથા નીચે મુકીને આરામથી ઊંઘી શકીએ.',
    hi: 'ओ बोलते समय होंठ गोल हो जाते हैं! ओ से ओशीकुं (तकिया) — सोते समय सिर के नीचे रखते हैं।',
    en: 'ઓ (o) makes a neat round mouth shape! As in ઓશીકું (pillow), soft and cozy for a good night’s sleep.',
  },
  'gu-swar-11': {
    gu: 'ઔ બોલતી વખતે ગોળ હોઠમાંથી ઊંડી આવાજ આવે છે! ઔ થી ઔષધ — તુલસી અને આદુ જેવી દવાઓ આપણને સ્વસ્થ રાખે છે.',
    hi: 'औ बोलते समय आवाज़ थोड़ी गहरी और गोल निकलती है! औ से औषध (दवा) — जो हमें जल्दी ठीक करती है।',
    en: 'ઔ (au) sounds rich and round! Like in ઔષધ (medicine), herbs and remedies that help us feel better.',
  },
  'gu-swar-12': {
    gu: 'અં માં ઉપરના ટપકા (અનુસ્વાર) થી નાકમાંથી “મ/ન” નો અવાજ આવે છે! અં થી અંબારી — હાથીની પીઠ પરની સુંદર બેઠક.',
    hi: 'अं में ऊपर लगे बिंदु (अनुस्वार) से नाक से हल्की आवाज़ आती है! अं से अंबारी — हाथी की पीठ पर सजी बैठक।',
    en: 'The dot above અં (am) adds a soft humming “m/n” sound through the nose! As in અંબારી (elephant howdah).',
  },
  'gu-swar-13': {
    gu: 'અઃ ની પાછળ બે ટપકાં (વિસર્ગ) હોય છે, જેનો અવાજ હળવો “હ” જેવો આવે છે! જેમ કે નમઃ એટલે પ્રણામ.',
    hi: 'अः के पीछे दो बिंदु (विसर्ग) होते हैं, जिनसे हल्की “ह” की आवाज़ निकलती है! जैसे नमः मतलब प्रणाम।',
    en: 'The two dots after અઃ (ah) are called visarga and add a soft airy “h” breath — like in નમઃ (namah, greeting).',
  },

  // =========================================================================
  // GUJARATI VYANJAN (ગુજરાતી વ્યંજન / કક્કો) — 34 letters
  // =========================================================================
  'gu-vyan-ka': {
    gu: 'ક થી કમળ! કમળ ભારતનું રાષ્ટ્રીય ફૂલ છે — તે કાદવમાં ઊગીને પણ સુંદર અને સ્વચ્છ ખીલે છે.',
    hi: 'क से कमळ (कमल)! कमल भारत का राष्ट्रीय फूल है — पानी और कीचड़ में भी सुंदर खिलता है।',
    en: 'ક (ka) starts કમળ (lotus), India’s national flower — it blooms clean and bright right on top of pond water.',
  },
  'gu-vyan-kha': {
    gu: 'ખ બોલતી વખતે હવા થોડી જોરથી નીકળે છે! ખ થી ખલ — રસોડામાં આદુ કે મસાલા વાટવા માટે ખલ-દસ્તો વપરાય છે.',
    hi: 'ख बोलते समय मुँह से थोड़ी ज़्यादा हवा निकलती है! ख से खल (खलबट्टा) — रसोई में मसाले कूटने के काम आता है।',
    en: 'ખ (kha) is a breathy sound! Hold your palm near your mouth to feel the puff of air. As in ખલ (mortar).',
  },
  'gu-vyan-ga': {
    gu: 'ગ થી ગણપતિ! સૌથી પહેલા પૂજાતા ગણપતિ બાપ્પાને મોદક ખૂબ ભાવે છે અને તેઓ બુદ્ધિના દેવ છે.',
    hi: 'ग से गणपति! सबसे पहले पूजे जाने वाले गणेश जी को मोदक बहुत पसंद हैं और वे बुद्धि के देवता हैं।',
    en: 'ગ (ga) begins ગણપતિ (Ganpati) — the beloved deity of wisdom who loves sweet modaks! Also ગાય (cow).',
  },
  'gu-vyan-gha': {
    gu: 'ઘ બોલતી વખતે ગળામાંથી ઊંડો અને હવાવાળો અવાજ આવે છે! ઘ થી ઘર — જ્યાં મમ્મી-પપ્પા સાથે આપણે પ્રેમથી રહીએ છીએ.',
    hi: 'घ बोलते समय गले से हवा के साथ भारी आवाज़ आती है! घ से घर — जहाँ परिवार के साथ हम खुश रहते हैं।',
    en: 'ઘ (gha) is a gentle breathy “gh” sound! Like in ઘર (home), our cozy safe place filled with family and love.',
  },
  'gu-vyan-cha': {
    gu: 'ચ થી ચકલી! ચીં-ચીં કરતી નાનકડી ચકલી આપણા આંગણે આવે છે અને તણખલા ભેગા કરી માળો બનાવે છે.',
    hi: 'च से चकली (गौरैया)! चीं-चीं करती नन्ही चिड़िया तिनके जोड़कर अपना प्यारा घोंसला बनाती है।',
    en: 'ચ (cha) starts ચકલી (sparrow) — the cheerful little bird that chirps “chee-chee” and builds cozy twig nests.',
  },
  'gu-vyan-chha': {
    gu: 'છ થી છત્રી! વરસાદમાં ભીંજાતા બચાવે અને તીખા તડકામાં છાંયડો આપે — ચોમાસાની સાથી છત્રી!',
    hi: 'गुजराती “છ” (छ) से छतरी! बारिश में भीगने से बचाती है और तेज धूप में ठंडी छाँव देती है।',
    en: 'છ (chha) is crisp and airy! Just like opening a છત્રી (umbrella) to stay dry in the rain or cool in the sun.',
  },
  'gu-vyan-ja': {
    gu: 'જ થી જમરૂખ! લીલા રંગનું મીઠું-મજાનું ફળ, જેમાં વિટામિન સી ભરપૂર હોય છે અને દાંત મજબૂત બનાવે છે.',
    hi: 'ज से जमरूख (अमरूद)! हरा और मीठा फल, जिसमें विटामिन सी खूब होता है और हमें ताकत देता है।',
    en: 'જ (ja) begins જમરૂખ (guava), a crunchy green fruit packed with Vitamin C that keeps us healthy and strong.',
  },
  'gu-vyan-jha': {
    gu: 'ઝ થી ઝભલું! નાના બાળકો માટેનું સુવાળું અને રંગબેરંગી કપડું — “ઝ” થી ઝાડ અને ઝરણું પણ થાય છે!',
    hi: 'झ से झबलुं (छोटा फ्रॉक/झबला)! छोटे बच्चों का मुलायम और रंग-बिरंगा कपड़ा। “झ” से झंडा और झरना भी बनता है!',
    en: 'ઝ (jha) is a lively humming sound! Like in ઝભલું (baby frock), and also ઝાડ (tree) and ઝરણું (stream).',
  },
  'gu-vyan-ta': {
    gu: 'ટ બોલતી વખતે જીભની ટોચ ઉપરના તાળવાને અડે છે! ટ થી ટમેટું — લાલ-લાલ, રસદાર, શાક અને સલાડમાં મજા આવે.',
    hi: 'ट बोलते समय जीभ की नोक ऊपर तालु को छूती है! ट से टमटुं (टमाटर) — लाल और रसीला, सलाद में स्वादिष्ट।',
    en: 'ટ (ta) curls the tongue tip back to the roof of the mouth! Like in ટમેટું (tomato), juicy and bright red.',
  },
  'gu-vyan-tha': {
    gu: 'ઠ થી ઠળિયો! કેરી ખાધા પછી અંદર જે કઠણ બી નીકળે તે ઠળિયો — તેને વાવીએ તો નવું આંબાનું ઝાડ ઊગે!',
    hi: 'ठ से ठळियो (गुठली)! आम खाने के बाद जो सख़्त बीज निकलता है, उसे बोने पर नया पेड़ उग सकता है।',
    en: 'ઠ (tha) is a retroflex breathy sound! As in ઠળિયો (mango seed) — plant a seed and watch a big tree grow.',
  },
  'gu-vyan-da': {
    gu: 'ડ થી ડમરુ! ડમ-ડમ વાગતું નાનું વાદ્ય, જે ભગવાન શિવના હાથમાં હોય છે અને તાલ આપે છે.',
    hi: 'ड से डमरु! डम-डम बजने वाला प्यारा बाजा, जो भगवान शिव के हाथ में रहता है।',
    en: 'ડ (da) dances like “dum-dum”! Just like a ડમરુ (small pellet drum) that plays happy rhythmic beats.',
  },
  'gu-vyan-dha': {
    gu: 'ઢ થી ઢગલો! રમકડાં કે ફળો એક જગ્યાએ ભેગા મૂકીએ તો તેનો ઢગલો થાય — રમ્યા પછી રમકડાં સરખાં મૂકવાં!',
    hi: 'ढ से ढगलो (ढेर)! जब बहुत सारे फल या खिलौने एक जगह रखे हों, तो वह ढेर बन जाता है।',
    en: 'ઢ (dha) is a deep curled “dh” sound! Like in ઢગલો (pile/heap) of colorful blocks, toys, or sweet mangoes.',
  },
  'gu-vyan-ana': {
    gu: 'ણ ક્યારેય શબ્દની શરૂઆતમાં નથી આવતો — તે વચ્ચે કે છેલ્લે આવે છે! જેમ કે ફેણ (નાગની ફેણ), પાણી અને ચરણ.',
    hi: 'ण कभी शब्द की शुरुआत में नहीं आता — यह बीच या अंत में लगता है! जैसे फेण (फन), पाणी (पानी) और बाण।',
    en: 'ણ (na) is a special curled “n” sound that lives inside words like પાણી (water), મણકો (bead), and ફેણ (hood).',
  },
  'gu-vyan-ta2': {
    gu: 'ત બોલતી વખતે જીભ દાંતની પાછળ અડે છે! ત થી તલવાર — પહેલાના રાજાઓ અને શૂરવીરોનું રક્ષણ માટેનું ઓજાર.',
    hi: 'त बोलते समय जीभ ऊपर के दाँतों के पीछे छूती है! त से तलवार — पुराने समय के वीरों का शस्त्र।',
    en: 'ત (ta) is soft — tap your tongue gently right behind your front teeth! Like in તલવાર (sword) or તારો (star).',
  },
  'gu-vyan-tha2': {
    gu: 'થ થી થડ! ઝાડનું મજબૂત થડ મૂળમાંથી પાણી ખેંચીને બધી ડાળીઓ અને પાંદડા સુધી પહોંચાડે છે.',
    hi: 'थ से थड (पेड़ का तना)! मज़बूत तना जड़ों से पानी खींचकर पत्तों और फूलों तक पहुँचाता है।',
    en: 'થ (tha) is a soft airy “th”! As in થડ (tree trunk), which stands strong and carries water up to every leaf.',
  },
  'gu-vyan-da2': {
    gu: 'દ થી દડો! ગોળ-ગોળ ઉછળતો દડો — મિત્રો સાથે મેદાનમાં દડો રમવાથી શરીર મજબૂત અને ખુશ રહે છે.',
    hi: 'द से दडो (गेंद)! गोल-गोल उछलती गेंद से मैदान में खेलने पर शरीर फुर्तीला और स्वस्थ रहता है।',
    en: 'દ (da) is soft and bouncy! Just like a દડો (ball) that rolls, bounces, and makes outdoor games so fun.',
  },
  'gu-vyan-dha2': {
    gu: 'ધ થી ધજા! મંદિર કે શાળાની ટોચ પર પવન સાથે લહેરાતી ધજા આનંદ અને વિજયની નિશાની છે.',
    hi: 'ध से धजा (झंडा/पताका)! मंदिर या स्कूल के ऊपर हवा में लहराती ध्वजा गर्व और खुशी की निशानी है।',
    en: 'ધ (dha) flows with a soft breath! Like a ધજા (flag/banner) waving proudly high in the breeze.',
  },
  'gu-vyan-na': {
    gu: 'ન થી નળ! નળમાંથી આપણને સ્વચ્છ પાણી મળે છે — પાણી બચાવવું જોઈએ અને ઉપયોગ પછી નળ બંધ રાખવો જોઈએ.',
    hi: 'न से नळ (नल)! नल से साफ पानी आता है — पानी बहुत कीमती है, काम के बाद नल ज़रूर बंद करें।',
    en: 'ન (na) is smooth and humming! Like in નળ (tap) — always remember to close the tap and save every drop of water.',
  },
  'gu-vyan-pa': {
    gu: 'પ બોલતી વખતે બંને હોઠ ભેગા થઈને ખુલે છે! પ થી પતંગ — ઉત્તરાયણમાં આકાશમાં રંગબેરંગી પતંગ ઊડે છે.',
    hi: 'प बोलते समय दोनों होंठ मिलकर खुलते हैं! प से पतंग — आसमान में हवा के साथ ऊँची उड़ती है।',
    en: 'પ (pa) pops gently off both lips! Like in પતંગ (kite) soaring high in the sky during Uttarayan festival.',
  },
  'gu-vyan-pha': {
    gu: 'ફ થી ફળ! કેરી, સફરજન, કેળું — રોજ તાજાં ફળ ખાવાથી શરીરમાં શક્તિ અને ચહેરા પર ચમક આવે છે.',
    hi: 'फ से फळ (फल)! आम, सेब और केले जैसे ताज़े फल रोज़ खाने से शरीर तंदुरुस्त रहता है।',
    en: 'ફ (pha) blows a tiny puff of air between the lips! As in ફળ (fruit) — colorful, sweet, and full of vitamins.',
  },
  'gu-vyan-ba': {
    gu: 'બ થી બતક! પાણીમાં તરતી સફેદ બતક — તેના પગ ચપ્પુ જેવા હોય છે એટલે તે સહેલાઈથી તરે છે.',
    hi: 'ब से बतक (बत्तख)! पानी में मज़े से तैरती है क्योंकि उसके पैर झिल्लीदार होते हैं।',
    en: 'બ (ba) bounces off both lips! As in બતક (duck), which swims happily using its webbed feet like little paddles.',
  },
  'gu-vyan-bha': {
    gu: 'ભ થી ભમરડો! દોરી વીંટીને ફેરવીએ તો ભમરડો ગોળ-ગોળ નાચે છે — આપણા દેશનું જૂનું મજાનું રમકડું!',
    hi: 'भ से भमरडो (लट्टू)! डोरी लपेटकर चलाने पर यह गोल-गोल घूमता है — बहुत मज़ेदार खिलौना।',
    en: 'ભ (bha) is a rich breathy “bh”! Like a ભમરડો (spinning top) that twirls round and round with a flick of string.',
  },
  'gu-vyan-ma': {
    gu: 'મ બોલતી વખતે હોઠ બંધ રાખી “મ્મ…” અવાજ આવે છે! મ થી મરચું — લીલું કે લાલ, તીખું પણ વિટામિનથી ભરપૂર.',
    hi: 'म बोलते समय होंठ बंद रखकर हल्की गूँज निकलती है! म से मरचुं (मिर्च) — स्वाद में तीखी, खाने को चटपटा बनाती है।',
    en: 'મ (ma) hums warmly with closed lips — just like “મમ્મી” (mom) and મરચું (chili) that adds spice to food.',
  },
  'gu-vyan-ya': {
    gu: 'ય થી યજ્ઞ! પ્રાચીન સમયમાં વાતાવરણ શુદ્ધ કરવા અને શાંતિ માટે યજ્ઞ કરવામાં આવતો હતો.',
    hi: 'य से यज्ञ! अच्छे विचारों और वातावरण की शुद्धता के लिए किया जाने वाला पावन कार्य।',
    en: 'ય (ya) starts gently like “y”! As in યજ્ઞ (sacred fire ceremony), traditionally done for peace and purity.',
  },
  'gu-vyan-ra': {
    gu: 'ર બોલતી વખતે જીભ હળવેથી કંપે છે! ર થી રમકડું — રમકડાંથી રમતા-રમતા બાળકો નવી-નવી વાતો શીખે છે.',
    hi: 'र बोलते समय जीभ हल्के से घूमती है! र से रमकडुं (खिलौना) — जिनसे बच्चे खेल-खेल में बहुत कुछ सीखते हैं।',
    en: 'ર (ra) rolls lightly on the tongue! Like in રમકડું (toy) — playful toys help kids imagine, build, and learn.',
  },
  'gu-vyan-la': {
    gu: 'લ થી લખોટી! કાચની ચમકતી રંગીન ગોળીઓ — બાળકો તેની સાથે નિશાનાની મજાની રમત રમે છે.',
    hi: 'ल से लखोटी (कंचे)! काँच की चमकदार रंगीन गोलियाँ, जिनसे बच्चे निशानेबाज़ी खेलते हैं।',
    en: 'લ (la) glides smoothly like a song! As in લખોટી (glass marbles), shiny colorful spheres used in classic games.',
  },
  'gu-vyan-va': {
    gu: 'વ થી વહાણ! દરિયાની લહેરો પર સવાર થઈને વહાણ આપણને અને માલસામાનને દૂર-દૂરના દેશોમાં પહોંચાડે છે.',
    hi: 'व से वहाण (पानी का जहाज़)! समुद्र की लहरों पर तैरते हुए दूर-दूर के देशों तक जाता है।',
    en: 'વ (va) blends softly between lips and teeth! Like in વહાણ (ship) sailing smoothly across big blue oceans.',
  },
  'gu-vyan-sha': {
    gu: 'શ (શંખનો શ) મીઠી શીટી જેવો બોલાય છે! શ થી શરણાઈ — લગ્ન અને શુભ પ્રસંગોએ વાગતું મધુર વાદ્ય.',
    hi: 'श (तालाव्य श) मुलायम सीटी जैसा बोला जाता है! श से शरणाई (शहनाई) — शुभ अवसरों पर बजने वाला मधुर बाजा।',
    en: 'શ (sha) is a soft “sh” sound! Like in શરણાઈ (shehnai), a sweet musical instrument played at weddings and celebrations.',
  },
  'gu-vyan-shha': {
    gu: 'ષ (ષટ્કોણનો ષ) બોલતી વખતે જીભ થોડી પાછળ વળે છે! ષટ્કોણને ૬ બાજુઓ અને ૬ ખૂણા હોય છે — મધપૂડા જેવો!',
    hi: 'ष (मूर्धन्य ष) बोलते समय जीभ थोड़ी पीछे मुड़ती है! षट्कोण की ६ भुजाएँ होती हैं — मधुमक्खी के छत्ते जैसा!',
    en: 'ષ (sha) curls the tongue back slightly! ષટ્કોણ (hexagon) has 6 equal sides — just like honeybees build their comb.',
  },
  'gu-vyan-sa': {
    gu: 'સ થી સસલું! સફેદ રુંવાટીવાળું ચપળ સસલું, જે ગાજર ખાય છે અને ઊંચા-ઊંચા કૂદકા મારે છે.',
    hi: 'स से ससलुं (खरगोश)! मुलायम सफ़ेद फर वाला प्यारा जीव, जिसे गाजर खाना और उछलना बहुत पसंद है।',
    en: 'સ (sa) is a crisp “s” sound! Like in સસલું (rabbit) — fluffy, fast, and always hopping around for crunchy carrots.',
  },
  'gu-vyan-ha': {
    gu: 'હ થી હરણ! જંગલનું ચપળ અને સુંદર પ્રાણી — એની આંખો મોટી હોય છે અને તે ખૂબ ઝડપથી દોડે છે.',
    hi: 'ह से हरण (हिरण)! जंगल का फुर्तीला और प्यारा जानवर, जो बहुत तेज़ दौड़ सकता है।',
    en: 'હ (ha) sounds like a warm gentle laugh! As in હરણ (deer), a graceful forest animal known for its speed.',
  },
  'gu-vyan-ala': {
    gu: 'ળ એ ગુજરાતીની ખાસ ઓળખ છે! તે શબ્દની વચ્ચે કે અંતે આવે — જેમ કે નળ, ફળ, કમળ અને શાળા.',
    hi: 'ळ गुजराती की ख़ास ध्वनि है! इसे जीभ पीछे मोड़कर बोलते हैं — जैसे नळ, फळ, कमळ और शाळा (स्कूल)।',
    en: 'ળ (la) is a special curled Gujarati sound! You hear it inside words like નળ (tap), ફળ (fruit), and કમળ (lotus).',
  },
  'gu-vyan-ksha': {
    gu: 'ક્ષ એ જોડાક્ષર છે (ક્ + ષ)! ક્ષ થી ક્ષત્રિય — જે બહાદુરીથી સૌની રક્ષા કરે છે અને સત્ય માટે ઊભા રહે છે.',
    hi: 'क्ष एक संयुक्ताक्षर है (क् + ष)! क्ष से क्षत्रिय — जो बहादुरी और दया से सबकी रक्षा करता है।',
    en: 'ક્ષ (ksha) is a combined letter (k + sh)! As in ક્ષત્રિય (warrior) — someone brave who protects others.',
  },
  'gu-vyan-gna': {
    gu: 'જ્ઞ એ જોડાક્ષર છે (જ્ + ઞ)! જ્ઞ થી જ્ઞાની — જે રોજ નવું શીખે છે, વિચારે છે અને સૌને સારું જ્ઞાન વહેંચે છે.',
    hi: 'ज्ञ एक संयुक्ताक्षर है (ज् + ञ)! ज्ञ से ज्ञानी — जो रोज़ नई अच्छी बातें सीखते और सिखाते हैं।',
    en: 'જ્ઞ (gna) is a special combined letter! Like in જ્ઞાની (wise person) — anyone who loves learning and sharing knowledge.',
  },

  // =========================================================================
  // GUJARATI BARAKHADI (ગુજરાતી બારાખડી) — 12 syllables
  // =========================================================================
  'gu-bk-ka': {
    gu: '“ક” માં અ નો સ્વર છુપાયેલો હોય છે (ક્ + અ = ક)! જેમ કે કમળ — બારાખડીની સફર અહીંથી શરૂ થાય છે.',
    hi: '“क” में अ की ध्वनि मिली रहती है (क् + अ = क)! जैसे कमळ — बाराखड़ी की शुरुआत यहीं से होती है।',
    en: 'Every bare consonant like ક already holds the vowel અ (k + a = ka)! Just like in કમળ (lotus).',
  },
  'gu-bk-kaa': {
    gu: '“ક” ની પાછળ ઊભો કાનો (ા) લગાવીએ એટલે “કા” બને! જેમ કે કાગડો — ચતુર કાળો પક્ષી જે કા-કા બોલે છે.',
    hi: '“क” के बाद आ की मात्रा (ा) लगाने पर “का” बनता है! जैसे कागडो (कौआ) — बहुत चतुर पक्षी।',
    en: 'Add the vertical bar (ા) to ક to make કા (kaa)! Like in કાગડો (crow), one of the cleverest birds.',
  },
  'gu-bk-ki': {
    gu: '“ક” ની આગળ હ્રસ્વ ઇ ની માત્રા (િ) લગાવીએ એટલે ટૂંકો “કિ” બને! જેમ કે સૂરજનું મીઠું કિરણ.',
    hi: '“क” से पहले छोटी इ की मात्रा (ि) लगाने पर “कि” बनता है! जैसे सूरज की चमकती किरण।',
    en: 'Add the short i mark (િ) before ક to make કિ (ki)! Like in કિરણ (sunray), bringing bright light every morning.',
  },
  'gu-bk-kee': {
    gu: '“ક” ની પાછળ દીર્ઘ ઈ ની માત્રા (ી) લગાવીએ એટલે લાંબો “કી” બને! જેમ કે મહેનતુ નાનકડી કીડી.',
    hi: '“क” के बाद बड़ी ई की मात्रा (ी) लगाने पर “की” बनता है! जैसे मेहनती छोटी कीडी (चींटी)।',
    en: 'Add the long ee mark (ી) after ક to make કી (kee)! Like in કીડી (ant) — tiny but super hardworking.',
  },
  'gu-bk-ku': {
    gu: '“ક” ની નીચે હ્રસ્વ ઉ ની માત્રા (ુ) લગાવીએ એટલે “કુ” બને! જેમ કે વફાદાર મિત્ર કુતરો (ભો-ભો)!',
    hi: '“क” के नीचे छोटे उ की मात्रा (ु) लगाने पर “कु” बनता है! जैसे वफ़ादार दोस्त कुतरो (कुत्ता)।',
    en: 'Add the short u curl (ુ) beneath ક to make કુ (ku)! Like in કુતરો (dog), a playful loyal friend.',
  },
  'gu-bk-koo': {
    gu: '“ક” ની નીચે દીર્ઘ ઊ ની માત્રા (ૂ) લગાવીએ એટલે લાંબો “કૂ” બને! જેમ કે ગામનો ઠંડો પાણીનો કૂવો.',
    hi: '“क” के नीचे बड़े ऊ की मात्रा (ू) लगाने पर “कू” बनता है! जैसे गाँव का ठंडा पानी देने वाला कूवो (कुआँ)।',
    en: 'Add the long oo mark (ૂ) beneath ક to make કૂ (koo)! Like in કૂવો (well), a deep source of cool fresh water.',
  },
  'gu-bk-ke': {
    gu: '“ક” ની ઉપર એક માત્રા (ે) લગાવીએ એટલે “કે” બને! જેમ કે પીળું મીઠું કેળું — રમતવીરોને તરત શક્તિ આપે!',
    hi: '“क” के ऊपर एक मात्रा (े) लगाने पर “के” बनता है! जैसे मीठा पीला केळुं (केला) — तुरंत ऊर्जा देता है!',
    en: 'Add one slanted stroke (ે) on top of ક to make કે (ke)! Like in કેળું (banana), a yummy energy snack.',
  },
  'gu-bk-kai': {
    gu: '“ક” ની ઉપર બે માત્રા (ૈ) લગાવીએ એટલે “કૈ” બને! જેમ કે બરફથી ઢંકાયેલો પવિત્ર કૈલાસ પર્વત.',
    hi: '“क” के ऊपर दो मात्राएँ (ै) लगाने पर “कै” बनता है! जैसे बर्फ़ से ढका पवित्र कैलास पर्वत।',
    en: 'Add two slanted strokes (ૈ) on top of ક to make કૈ (kai)! Like in કૈલાસ (Mount Kailash), high and snowy.',
  },
  'gu-bk-ko': {
    gu: '“ક” ને કાનો અને ઉપર એક માત્રા (ો) લગાવીએ એટલે “કો” બને! જેમ કે વસંતમાં મીઠું કૂ-કૂ ગાતી કોયલ.',
    hi: '“क” के साथ ओ की मात्रा (ो) लगाने पर “को” बनता है! जैसे मीठा कूहू-कूहू गाने वाली कोयल।',
    en: 'Combine the bar and one stroke (ો) to make કો (ko)! Like in કોયલ (cuckoo bird), famous for its sweet song.',
  },
  'gu-bk-kau': {
    gu: '“ક” ને કાનો અને ઉપર બે માત્રા (ૌ) લગાવીએ એટલે “કૌ” બને! જેમ કે મહાભારતની વાર્તાઓમાં આવતા કૌરવ.',
    hi: '“क” के साथ औ की मात्रा (ौ) लगाने पर “कौ” बनता है! जैसे महाभारत कथा के कौरव — और कौआ भी!',
    en: 'Combine the bar and two strokes (ૌ) to make કૌ (kau)! Used in words like કૌરવ and કૌશલ્ય (skill).',
  },
  'gu-bk-kam': {
    gu: '“ક” ની ઉપર એક ટપકું (ં) મુકીએ એટલે “કં” બને! જેમ કે હાથમાં પહેરવાનું સુંદર ચમકતું કંકણ.',
    hi: '“क” के ऊपर अनुस्वार बिंदु (ं) लगाने पर “कं” बनता है! जैसे हाथ का सुंदर कंगन (कंकण)।',
    en: 'Add a dot (ં) on top of ક to make કં (kam)! Like in કંકણ (bangle) — shiny and worn on the wrist.',
  },
  'gu-bk-kah': {
    gu: '“ક” ની પાછળ બે ટપકાં (ઃ) મુકીએ એટલે “કઃ” બને! તેને વિસર્ગ કહેવાય અને અંતમાં હળવો “હ” બોલાય.',
    hi: '“क” के बाद दो बिंदु (ः) लगाने पर “कः” बनता है! इसे विसर्ग कहते हैं, जिसमें हल्की “ह” की साँस आती है।',
    en: 'Add two side dots (ઃ) after ક to make કઃ (kah)! This soft airy ending is used in classic Sanskrit words.',
  },

  // =========================================================================
  // HINDI SWAR (हिंदी स्वर) — 13 letters
  // =========================================================================
  'hi-swar-a': {
    gu: 'अ એ હિન્દી સ્વરનો પહેલો અક્ષર છે! अ થી अनार — લાલ દાણાવાળું મીઠું અને પૌષ્ટિક ફળ.',
    hi: 'अ हिंदी वर्णमाला का पहला स्वर है! अ से अनार — इसके लाल मोती जैसे दाने मीठे और सेहतमंद होते हैं।',
    en: 'अ (a) is the first Hindi vowel! Like in अनार (pomegranate), filled with ruby-red sweet juicy seeds.',
  },
  'hi-swar-aa': {
    gu: 'आ બોલતી વખતે મોં મોટું ખૂલે છે! आ થી आम — ફળોનો રાજા, જે ઉનાળામાં ખૂબ મીઠો આવે છે.',
    hi: 'आ बोलते समय मुँह बड़ा खुलता है! आ से आम — फलों का राजा, गर्मियों में सबका पसंदीदा मीठा फल।',
    en: 'आ (aa) is a wide open vowel! Think of आम (mango), the king of fruits loved across India in summer.',
  },
  'hi-swar-i': {
    gu: 'इ એ નાનો સ્વર છે! इ થી इमली — ખાટી-મીઠી આમલી, જેનું નામ સાંભળતા જ મોંમાં પાણી આવી જાય!',
    hi: 'इ छोटा (ह्रस्व) स्वर है! इ से इमली — खट्टी-मीठी इमली का स्वाद बच्चों को बहुत भाता है।',
    en: 'इ (i) is a short vowel sound! Like in इमली (tamarind), famous for its tangy sweet-and-sour flavor.',
  },
  'hi-swar-ee': {
    gu: 'ई એ મોટો સ્વર છે! ई થી ईख (શેરડી) — જેના મીઠા રસમાંથી ગોળ અને ખાંડ બને છે.',
    hi: 'ई बड़ा (दीर्घ) स्वर है! ई से ईख (गन्ना) — इसके मीठे रस से गुड़ और चीनी बनती है।',
    en: 'ई (ee) is a long bright vowel! As in ईख (sugarcane), whose sweet juice makes jaggery and sugar.',
  },
  'hi-swar-u': {
    gu: 'उ એ નાનો ગોળ સ્વર છે! उ થી उल्लू — મોટી આંખોવાળું પક્ષી જે રાત્રે પણ સ્પષ્ટ જોઈ શકે છે.',
    hi: 'उ छोटा गोल स्वर है! उ से उल्लू — रात में जागने वाला पक्षी, जो अपनी गर्दन चारों ओर घुमा सकता है।',
    en: 'उ (u) is a short rounded sound! Like in उल्लू (owl), a wise night bird that can turn its head almost full circle.',
  },
  'hi-swar-oo': {
    gu: 'ऊ એ લાંબો ગોળ સ્વર છે! ऊ થી ऊन — ઘેટાના વાળમાંથી બનેલું ગરમ ઊન, જેમાંથી શિયાળાના સ્વેટર બને છે.',
    hi: 'ऊ लंबा गोल स्वर है! ऊ से ऊन — सर्दियों में गरम स्वेटर और टोपी बुनने के काम आती है।',
    en: 'ऊ (oo) is a long rounded sound! Like in ऊन (wool), soft yarn used to knit warm cozy winter sweaters.',
  },
  'hi-swar-ri': {
    gu: 'ऋ નો અવાજ “રિ” જેવો આવે છે! ऋ થી ऋषि — જે શાંત રહીને ભણતર અને સારા સંસ્કાર આપે છે.',
    hi: 'ऋ की ध्वनि “रि” जैसी होती है! ऋ से ऋषि — शांत और ज्ञानी, जो हमें सदैव अच्छी राह दिखाते हैं।',
    en: 'ऋ (ri) sounds like “ri”! As in ऋषि (sage) and ऋतु (season) — spring, summer, rain, and winter.',
  },
  'hi-swar-e': {
    gu: 'ए થી एड़ी — આપણા પગની પાછળનો ભાગ, જેનાથી ચાલવામાં અને ઊભા રહેવામાં સંતુલન રહે છે.',
    hi: 'ए से एड़ी! हमारे पैर का पिछला हिस्सा, जो चलने और दौड़ने में संतुलन बनाए रखता है।',
    en: 'ए (e) sounds like “ay”! As in एड़ी (heel) — the back part of your foot that helps you stand and run.',
  },
  'hi-swar-ai': {
    gu: 'ऐ થી ऐनक (ચશ્માં)! ચશ્માં આંખોને ધૂળ અને તડકાથી બચાવે છે અને સ્પષ્ટ જોવામાં મદદ કરે છે.',
    hi: 'ऐ से ऐनक (चश्मा)! ऐनक हमारी आँखों की धूप व धूल से रक्षा करती है और साफ देखने में मदद करती है।',
    en: 'ऐ (ai) is a crisp blended vowel! As in ऐनक (glasses/spectacles), helping us see the world clearly.',
  },
  'hi-swar-o': {
    gu: 'ओ બોલતી વખતે હોઠ ગોળ થાય છે! ओ થી ओखली — રસોડામાં અનાજ અને મસાલા વાટવા માટે વપરાય છે.',
    hi: 'ओ बोलते समय होंठ गोल हो जाते हैं! ओ से ओखली — रसोई में मसाले और अनाज कूटने के काम आती है।',
    en: 'ओ (o) shapes the lips into a neat “O”! Like in ओखली (mortar), used to grind spices in the kitchen.',
  },
  'hi-swar-au': {
    gu: 'औ થી औरत — માતા, બહેન અને શિક્ષિકા બનીને ઘર અને સમાજને પ્રેમ અને તાકાત આપે છે.',
    hi: 'औ से औरत! माँ, दीदी और शिक्षिका के रूप में महिलाएँ हमें प्यार, ज्ञान और आगे बढ़ने की प्रेरणा देती हैं।',
    en: 'औ (au) is a deep round vowel! Like in औरत (woman) — mothers, sisters, and teachers who guide us with care.',
  },
  'hi-swar-am': {
    gu: 'अं માં ઉપરનું ટપકું નાકમાંથી મીઠો અવાજ આપે છે! अं થી अंगूर — લીલા અને કાળા રસદાર દ્રાક્ષના ઝૂમખા!',
    hi: 'अं के ऊपर लगे बिंदु से नाक से हल्की ध्वनि आती है! अं से अंगूर — मीठे और रसीले गुच्छों वाला फल।',
    en: 'The dot above अं (am) adds a soft nasal hum! Like in अंगूर (grapes), sweet juicy fruits that grow in bunches.',
  },
  'hi-swar-ah': {
    gu: 'अः ની પાછળના બે ટપકાં (વિસર્ગ) હળવો “હ” અવાજ આપે છે! જેમ કે नमः એટલે નમસ્કાર.',
    hi: 'अः के बाद लगे दो बिंदु (विसर्ग) हल्की “ह” की आवाज़ देते हैं! जैसे नमः — मतलब सम्मान से नमस्कार।',
    en: 'The two dots after अः (ah) add a soft airy breath sound — like in नमः (namah, a respectful greeting).',
  },

  // =========================================================================
  // HINDI VYANJAN (हिंदी व्यंजन) — 37 letters
  // =========================================================================
  'hi-vyan-ka': {
    gu: 'क થી कबूतर! શાંતિનું પ્રતીક કબૂતર — પહેલાના સમયમાં તે ચિઠ્ઠીઓ પહોંચાડવાનું કામ પણ કરતું હતું.',
    hi: 'क से कबूतर! शांति का प्रतीक यह प्यारा पक्षी पहले के समय में दूर-दूर तक चिट्ठियाँ पहुँचाता था।',
    en: 'क (ka) starts कबूतर (pigeon) — a symbol of peace once trained to carry important messages across miles.',
  },
  'hi-vyan-kha': {
    gu: 'ख થી खरगोश! સફેદ રુંવાટીવાળું સસલું — ઊંચા કૂદકા મારે અને ગાજર ખૂબ હોંશે-હોંશે ખાય.',
    hi: 'ख से खरगोश! मुलायम सफ़ेद फर वाला फुर्तीला जीव, जिसे मीठी गाजर खाना और उछलना खूब पसंद है।',
    en: 'ख (kha) adds a gentle puff of air! Like in खरगोश (rabbit), quick on its feet and crazy about carrots.',
  },
  'hi-vyan-ga': {
    gu: 'ग થી गमला! છોડને માટી અને પાણી આપી ગમલામાં ઉગાડીએ તો ઘર હરિયાળું અને સુંદર બને છે.',
    hi: 'ग से गमला! गमले में छोटे पौधे लगाकर रोज़ पानी देने से घर हरा-भरा और ताज़ी हवा से भर जाता है।',
    en: 'ग (ga) starts गमला (flowerpot) — planting little saplings in pots brings fresh green joy indoors.',
  },
  'hi-vyan-gha': {
    gu: 'घ થી घर! આપણો સુંદર આવાસ — જ્યાં પરિવાર સાથે હસી-ખુશી, પ્રેમ અને સલામતી મળે છે.',
    hi: 'घ से घर! हमारी सबसे प्यारी जगह, जहाँ मम्मी-पापा और पूरे परिवार के साथ हम खुश रहते हैं।',
    en: 'घ (gha) is a warm breathy “gh”! Like in घर (home), filled with family laughter, safety, and love.',
  },
  'hi-vyan-nga': {
    gu: 'ङ એ અનુનાસિક વ્યંજન છે — તે એકલો શબ્દની શરૂઆતમાં નથી આવતો, જેમ કે वाङ्मय શબ્દમાં વપરાય છે.',
    hi: 'ङ नाक से बोला जाने वाला विशेष व्यंजन है — यह शब्द के बीच में आता है, जैसे वाङ्मय (साहित्य) में।',
    en: 'ङ (nga) sounds like the “ng” in “sing”! It appears inside classic Sanskrit and Hindi words like वाङ्मय.',
  },
  'hi-vyan-cha': {
    gu: 'च થી चम्मच! ખાતી વખતે આપણે ચમચી વાપરીએ છીએ — સ્વચ્છતાથી અને શાંતિથી જમવાની સારી ટેવ!',
    hi: 'च से चम्मच! खाना खाते समय चम्मच का इस्तेमाल करने से हाथ साफ रहते हैं और खाना आसान होता है।',
    en: 'च (cha) starts चम्मच (spoon) — a handy everyday utensil that keeps mealtime neat and tidy.',
  },
  'hi-vyan-chha': {
    gu: 'छ થી छतरी! વરસાદમાં આપણને ભીંજાતા બચાવે અને તડકામાં ઠંડો છાંયડો આપે.',
    hi: 'छ से छतरी! बारिश में भीगने से बचाती है और तेज धूप में ठंडी छाँव देती है।',
    en: 'छ (chha) opens airy and bright! Like a छतरी (umbrella) keeping you dry in rainstorms and shaded in sunshine.',
  },
  'hi-vyan-ja': {
    gu: 'ज થી जहाज! મોટા દરિયા પર તરતું જહાજ — તેમાં બેસીને લોકો અને સામાન દૂરના દેશો સુધી જાય છે.',
    hi: 'ज से जहाज़! विशाल समुद्र पर चलने वाला जहाज़ यात्रियों और सामान को दूर-दूर के देशों तक पहुँचाता है।',
    en: 'ज (ja) starts जहाज़ (ship) — sailing over tall waves to connect cities and countries across oceans.',
  },
  'hi-vyan-jha': {
    gu: 'झ થી झंडा! આપણો રાષ્ટ્રધ્વજ તિરંગો — કેસરી, સફેદ, લીલો અને વચ્ચે અશોક ચક્ર આપણી શાન છે.',
    hi: 'झ से झंडा! हमारा प्यारा तिरंगा झंडा — केसरिया, सफ़ेद और हरा रंग हमें देश से प्यार करना सिखाता है।',
    en: 'झ (jha) waves proudly! Like our झंडा (flag), the colorful Tiranga that stands for courage, peace, and growth.',
  },
  'hi-vyan-nya': {
    gu: 'ञ એ નાકમાંથી બોલાતો મીઠો વ્યંજન છે — તે મોટા ભાગે ચ-છ-જ-ઝ સાથે જોડાઈને આવે, જેમ કે चंचल.',
    hi: 'ञ नाक से बोला जाने वाला मुलायम अक्षर है — यह च-छ-ज-झ के पहले जुड़ता है, जैसे चंचल और पंचम में।',
    en: 'ञ (nya) is a soft nasal sound — you hear it joining words like चंचल (playful) and ज्ञान.',
  },
  'hi-vyan-ta': {
    gu: 'ट થી टमाटर! લાલ-લાલ રસદાર ટમેટાં — એમાંથી મજેદાર સૂપ, સલાડ અને ચટણી બને છે.',
    hi: 'ट से टमाटर! लाल-लाल रसीला टमाटर सलाद, सूप और सब्ज़ी को बहुत स्वादिष्ट बनाता है।',
    en: 'ट (ta) curls the tongue back! Just like टमाटर (tomato), juicy red and delicious in soups and salads.',
  },
  'hi-vyan-tha': {
    gu: 'ठ થી ठठेरा! તાંબા-પીતળના ચમકતા વાસણો બનાવનાર કુશળ કારીગરને ઠઠેરા કહે છે.',
    hi: 'ठ से ठठेरा! पीतल और ताँबे के सुंदर बर्तन बनाने वाला मेहनती कारीगर ठठेरा कहलाता है।',
    en: 'ठ (tha) has a crisp curled breath! As in ठठेरा (metalsmith), skilled craftspeople who shape shiny brass pots.',
  },
  'hi-vyan-da': {
    gu: 'ड થી डमरू! ડમ-ડમ વાગતું નાનકડું ઢોલક, જેના તાલ પર સૌનું મન ઝૂમી ઊઠે છે.',
    hi: 'ड से डमरू! डम-डम बजने वाला प्यारा बाजा, जिसकी आवाज़ से सबका मन खुशी से झूम उठता है।',
    en: 'ड (da) beats like “dum-dum”! Just like a डमरू (two-headed hand drum) played with rhythmic flicks.',
  },
  'hi-vyan-dha': {
    gu: 'ढ થી ढक्कन! રસોડામાં ખોરાક અને પાણીને હંમેશાં ઢાંકીને રાખવું જોઈએ, જેથી તે સ્વચ્છ રહે.',
    hi: 'ढ से ढक्कन! खाना और पानी हमेशा ढककर रखना चाहिए ताकि वह धूल और मक्खियों से साफ रहे।',
    en: 'ढ (dha) is deep and steady! Like a ढक्कन (lid) that keeps our food and drinking water clean and fresh.',
  },
  'hi-vyan-na1': {
    gu: 'ण એ શબ્દની વચ્ચે કે અંતે આવે છે — જેમ કે बाण (તીર), किरण અને गणपति.',
    hi: 'ण कभी शब्द की शुरुआत में नहीं आता, यह बीच या अंत में रहता है — जैसे बाण, किरण और प्रणाम।',
    en: 'ण (na) is a curled “n” sound that lives inside Hindi words like बाण (arrow) and किरण (sunbeam).',
  },
  'hi-vyan-ta2': {
    gu: 'त થી तरबूज! ઉનાળામાં મળતું લાલ અને ઠંડું તડબૂચ — તેમાં ઘણું બધું પાણી હોય છે.',
    hi: 'त से तरबूज़! गर्मियों का ठंडा और रसीला फल — इसके लाल गूदे में खूब पानी होता है।',
    en: 'त (ta) taps softly behind your teeth! Like in तरबूज़ (watermelon), cool, sweet, and super hydrating in summer.',
  },
  'hi-vyan-tha2': {
    gu: 'थ થી थर्मस! થર્મસમાં પાણી ઠંડું અને દૂધ-ચા લાંબા સમય સુધી ગરમ રહે છે — મુસાફરીમાં ખૂબ ઉપયોગી!',
    hi: 'थ से थर्मस! इसमें ठंडा पानी ठंडा और गरम दूध-चाय देर तक गरम रहते हैं — सफर में बड़ा काम आता है।',
    en: 'थ (tha) feels soft and airy! Like a थर्मस (thermos flask) that keeps drinks cool or warm all day.',
  },
  'hi-vyan-da2': {
    gu: 'द થી दवात (શાહીની બોટલ)! પહેલાના સમયમાં કલમને દવાતમાં બોળીને સુંદર અક્ષરો લખતા હતા.',
    hi: 'द से दवात (स्याही की बोतल)! पुराने समय में कलम को दवात की स्याही में डुबोकर लिखते थे।',
    en: 'द (da) is gentle and smooth! As in दवात (inkpot), used with wooden pens long before ballpoints.',
  },
  'hi-vyan-dha2': {
    gu: 'ध થી धनुष! ધનુષ અને તીર — રામાયણના શ્રી રામ અને મહાભારતના અર્જુન બંને શ્રેષ્ઠ ધનુર્ધર હતા.',
    hi: 'ध से धनुष! धनुष और बाण से निशाना साधा जाता है — इसे चलाने में खूब एकाग्रता चाहिए।',
    en: 'ध (dha) carries a smooth breath! Like in धनुष (bow), which teaches focus, balance, and steady aim.',
  },
  'hi-vyan-na': {
    gu: 'न થી नल! સ્વચ્છ પાણી આપણા જીવન માટે જરૂરી છે — પાણી બગાડ્યા વગર નળ બરાબર બંધ રાખો.',
    hi: 'न से नल! नल से हमें साफ पानी मिलता है — पानी की हर बूँद कीमती है, काम के बाद नल बंद रखें।',
    en: 'न (na) hums gently! Like in नल (water tap) — turn off the tap tightly after washing hands to save water.',
  },
  'hi-vyan-pa': {
    gu: 'प થી पतंग! આકાશમાં રંગબેરંગી પતંગો ઊડે છે ત્યારે આખું આકાશ સજી ઊઠે છે.',
    hi: 'प से पतंग! हवा के सहारे आसमान में ऊँची उड़ती रंग-बिरंगी पतंग देखकर बहुत खुशी होती है।',
    en: 'प (pa) pops off both lips! As in पतंग (kite), gliding high and colorful on windy festival afternoons.',
  },
  'hi-vyan-pha': {
    gu: 'फ થી फल! રોજ રંગબેરંગી ફળો ખાવાથી આપણને શક્તિ, વિટામિન અને સારી તંદુરસ્તી મળે છે.',
    hi: 'फ से फल! रोज़ ताज़े और रंग-बिरंगे फल खाने से शरीर ताकतवर बनता है और बीमारियाँ दूर रहती हैं।',
    en: 'फ (pha) blows a light puff of air! Like in फल (fruits) — nature’s sweet snacks packed with vitamins.',
  },
  'hi-vyan-ba': {
    gu: 'ब થી बत्तख! પાણીમાં તરતી બતક — તેના પગની ખાસ રચના તેને સહેલાઈથી તરવામાં મદદ કરે છે.',
    hi: 'ब से बत्तख! झिल्लीदार पैरों की मदद से बत्तख पानी में बहुत आसानी से तैरती है और क्वैक-क्वैक बोलती है।',
    en: 'ब (ba) bounces off the lips! Like in बत्तख (duck), paddling gracefully across calm ponds saying “quack-quack”.',
  },
  'hi-vyan-bha': {
    gu: 'भ થી भालू! ઘાટા વાળવાળું રીંછ — તેને મધ, ફળો અને જંગલમાં ફરવું ખૂબ ગમે છે.',
    hi: 'भ से भालू! घने बालों वाला प्यारा और ताक़तवर जानवर, जिसे शहद और मीठे फल बहुत पसंद हैं।',
    en: 'भ (bha) is warm and breathy! Like in भालू (bear), a furry forest giant that loves sweet honey and berries.',
  },
  'hi-vyan-ma': {
    gu: 'म થી मछली! “મછલી જલ કી રાની હૈ…” માછલી પાણીમાં ગિલ્સ દ્વારા શ્વાસ લે છે અને સરસ તરે છે.',
    hi: 'म से मछली! “मछली जल की रानी है…” मछली पानी में गलफड़ों से साँस लेती है और रंग-बिरंगी दिखती है।',
    en: 'म (ma) hums sweetly! Just like मछली (fish), the queen of the water that breathes through tiny gills.',
  },
  'hi-vyan-ya': {
    gu: 'य થી यज्ञ! મંત્રો અને આહુતિ સાથે થતો યજ્ઞ શાંતિ અને સારા વિચારોનો સંદેશ આપે છે.',
    hi: 'य से यज्ञ! अच्छे विचारों और वातावरण की शुद्धता के लिए किया जाने वाला प्राचीन अनुष्ठान।',
    en: 'य (ya) starts gently! As in यज्ञ (yagna), a traditional ceremony symbolizing gratitude and harmony.',
  },
  'hi-vyan-ra': {
    gu: 'र થી रथ! પહેલાના સમયમાં રાજાઓ ઘોડા જોડેલા સુંદર રથમાં બેસીને મુસાફરી કરતા હતા.',
    hi: 'र से रथ! पुराने समय में घोड़ों से खिंचने वाला सुंदर रथ यात्रा और उत्सवों की शोभा बढ़ाता था।',
    en: 'र (ra) rolls lightly on the tongue! As in रथ (chariot), pulled by strong horses in olden tales and parades.',
  },
  'hi-vyan-la': {
    gu: 'ल થી लट्टू! દોરીથી ફેરવતા જ લટ્ટૂ ગોળ-ગોળ ફરવા લાગે છે — બાળકોની મજેદાર પરંપરાગત રમત!',
    hi: 'ल से लट्टू! डोरी लपेटकर छोड़ते ही लट्टू गोल-गोल तेज़ नाचने लगता है — बहुत मज़ेदार खेल! ',
    en: 'ल (la) spins smoothly! Like a लट्टू (spinning top), a classic wooden toy that twirls on its tip.',
  },
  'hi-vyan-va': {
    gu: 'व થી वक (બગલો)! શાંત પાણીમાં ઊભો રહીને બગલો ધીરજથી પોતાનો ખોરાક શોધે છે.',
    hi: 'व से वक (बगुला)! सफ़ेद पंखों वाला बगुला शांत पानी में एकाग्र होकर मछली पकड़ता है।',
    en: 'व (va) is soft and calm! Like वक (heron/crane), standing still in shallow water with wonderful patience.',
  },
  'hi-vyan-sha': {
    gu: 'श થી शलजम! જમીનની નીચે ઊગતું શાક શલજમ — સફેદ અને જાંબલી રંગનું, શરીર માટે ખૂબ ફાયદાકારક.',
    hi: 'श से शलजम! ज़मीन के नीचे उगने वाली पौष्टिक सब्ज़ी, जो सर्दियों में बहुत फायदेमंद होती है।',
    en: 'श (sha) is a soft “sh”! Like in शलजम (turnip), a purple-and-white root veggie packed with goodness.',
  },
  'hi-vyan-sha2': {
    gu: 'ष થી षट्कोण! ષટ્કોણને ૬ બાજુઓ અને ૬ ખૂણા હોય છે — મધમાખીનો મધપૂડો પણ ષટ્કોણ આકારનો હોય છે!',
    hi: 'ष से षट्कोण! इसकी ६ बराबर भुजाएँ होती हैं — मधुमक्खी अपना छत्ता इसी आकार में बनाती है!',
    en: 'ष (sha) curls the tongue back slightly! षट्कोण (hexagon) has 6 sides — just like cells in a beehive.',
  },
  'hi-vyan-sa': {
    gu: 'स થી सेब (સફરજન)! “રોજ એક સફરજન ખાઈએ, ડોક્ટરથી દૂર રહીએ” — લાલ અને મીઠું ફળ!',
    hi: 'स से सेब! लाल और मीठा सेब सेहत का खज़ाना है — रोज़ एक सेब खाने से हम चुस्त-दुरुस्त रहते हैं।',
    en: 'स (sa) is crisp and clear! Like in सेब (apple) — crunchy, sweet, and great for healthy energy every day.',
  },
  'hi-vyan-ha': {
    gu: 'ह થી हाथी! જમીન પરનું સૌથી મોટું પ્રાણી હાથી — એની લાંબી સૂંઢથી તે પાણી પીએ છે અને વસ્તુ ઉઠાવે છે.',
    hi: 'ह से हाथी! ज़मीन का सबसे बड़ा जानवर — यह अपनी लंबी सूँड से पानी पीता है और बहुत समझदार होता है।',
    en: 'ह (ha) sounds like a big happy sigh! As in हाथी (elephant), the largest land animal with an amazing trunk.',
  },
  'hi-vyan-ksha': {
    gu: 'क्ष એ જોડાક્ષર છે (क् + ष)! क्ष થી क्षत्रिय — બહાદુર અને સત્યવાદી, જે સૌની રક્ષા કરે છે.',
    hi: 'क्ष एक संयुक्ताक्षर है (क् + ष)! क्ष से क्षत्रिय — जो साहस, न्याय और दया के साथ सबकी रक्षा करता है।',
    en: 'क्ष (ksha) blends k + sh! Like in क्षत्रिय (warrior), a brave protector who stands up for fairness.',
  },
  'hi-vyan-tra': {
    gu: 'त्र એ જોડાક્ષર છે (त् + र)! त्र થી त्रिशूल — ત્રણ ધારવાળું ત્રિશૂળ ભગવાન શિવનું પ્રતીક છે.',
    hi: 'त्र एक संयुक्ताक्षर है (त् + र)! त्र से त्रिशूल — तीन नोकों वाला त्रिशूल शक्ति और संतुलन का प्रतीक है।',
    en: 'त्र (tra) blends t + r! Like in त्रिशूल (trident), with three shining points — also in त्रिभुज (triangle)!',
  },
  'hi-vyan-gya': {
    gu: 'ज्ञ એ જોડાક્ષર છે (ज् + ञ)! ज्ञ થી ज्ञानी — જે શીખવાનો આનંદ માણે છે અને સૌને સારું જ્ઞાન આપે છે.',
    hi: 'ज्ञ एक संयुक्ताक्षर है (ज् + ञ)! ज्ञ से ज्ञानी — जो पढ़-लिखकर समझदारी से काम लेते हैं और ज्ञान बाँटते हैं।',
    en: 'ज्ञ (gya) is a special blend! Like in ज्ञानी (wise scholar), someone curious who loves learning and sharing.',
  },
  'hi-vyan-shra': {
    gu: 'श्र એ જોડાક્ષર છે (श् + र)! श्र થી श्रमिक — મહેનતુ લોકો આપણા ઘર, રસ્તા અને દેશને સુંદર બનાવે છે.',
    hi: 'श्र एक संयुक्ताक्षर है (श् + र)! श्र से श्रमिक — मेहनती लोग ही घर, सड़कें और हमारे देश को आगे बढ़ाते हैं।',
    en: 'श्र (shra) blends sh + r! Like in श्रमिक (hardworking worker), whose effort builds our homes, schools, and cities.',
  },
};

