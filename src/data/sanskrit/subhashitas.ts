/** Good-thought verses; one is shown each day in turn. Teacher check: `lines` and `meaning`. */
import type { SanskritArtKey } from './art';
import type { Tri, Verse } from './types';

export interface Subhashita extends Verse {
  /** One-line thought shown in bold. */
  thought: Tri;
  art: readonly SanskritArtKey[];
}

export const SUBHASHITAS: readonly Subhashita[] = [
  {
    id: 'udyamena',
    lines: ['उद्यमेन हि सिध्यन्ति', 'कार्याणि न मनोरथैः ।', 'न हि सुप्तस्य सिंहस्य', 'प्रविशन्ति मुखे मृगाः ॥'],
    thought: { gu: 'મહેનતથી જ કામ પૂરાં થાય છે, ફક્ત ઇચ્છાથી નહીં.', hi: 'मेहनत से ही काम पूरे होते हैं, केवल इच्छा से नहीं।', en: 'Work gets done by effort, not by wishing.' },
    meaning: { gu: 'સૂતેલા સિંહના મોંમાં હરણ જાતે આવી જતું નથી.', hi: 'सोए हुए सिंह के मुँह में हिरण अपने आप नहीं आता।', en: 'Deer do not walk into the mouth of a sleeping lion.' },
    art: ['lion', 'deer'],
  },
  {
    id: 'vidya',
    lines: ['विद्या ददाति विनयं', 'विनयाद्याति पात्रताम् ।', 'पात्रत्वाद्धनमाप्नोति', 'धनाद्धर्मं ततः सुखम् ॥'],
    thought: { gu: 'વિદ્યા આપણને નમ્ર બનાવે છે.', hi: 'विद्या हमें विनम्र बनाती है।', en: 'Learning makes us humble.' },
    meaning: { gu: 'વિનયથી યોગ્યતા, યોગ્યતાથી ધન, ધનથી સારાં કામ અને તેનાથી સુખ મળે છે.', hi: 'विनय से योग्यता, योग्यता से धन, धन से अच्छे काम और उनसे सुख मिलता है।', en: 'Humility makes us worthy, worth brings wealth, wealth lets us do good, and that brings happiness.' },
    art: ['book'],
  },
  {
    id: 'vasudhaiva',
    lines: ['अयं निजः परो वेति', 'गणना लघुचेतसाम् ।', 'उदारचरितानां तु', 'वसुधैव कुटुम्बकम् ॥'],
    thought: { gu: 'આખી પૃથ્વી એક પરિવાર છે.', hi: 'पूरी पृथ्वी एक परिवार है।', en: 'The whole world is one family.' },
    meaning: { gu: '“આ મારું, આ પારકું” એવું નાના મનના લોકો ગણે છે. ઉદાર લોકો માટે સૌ પોતાના છે.', hi: '“यह मेरा, यह पराया” ऐसा छोटे मन के लोग सोचते हैं। उदार लोगों के लिए सब अपने हैं।', en: 'Small minds count “mine” and “not mine”. For the big-hearted, everyone is family.' },
    art: ['earth', 'play_together'],
  },
  {
    id: 'priyavakya',
    lines: ['प्रियवाक्यप्रदानेन', 'सर्वे तुष्यन्ति जन्तवः ।', 'तस्मात्तदेव वक्तव्यं', 'वचने का दरिद्रता ॥'],
    thought: { gu: 'મીઠું બોલવાથી સૌ રાજી થાય છે.', hi: 'मीठा बोलने से सब खुश होते हैं।', en: 'Kind words make everyone happy.' },
    meaning: { gu: 'તેથી હંમેશાં મીઠું બોલીએ. સારા શબ્દોની આપણી પાસે ક્યાં ખોટ છે?', hi: 'इसलिए हमेशा मीठा बोलें। अच्छे शब्दों की हमारे पास कहाँ कमी है?', en: 'So always speak kindly. We are never short of good words!' },
    art: ['parrot'],
  },
  {
    id: 'vidyadhanam',
    lines: ['न चोरहार्यं न च राजहार्यं', 'न भ्रातृभाज्यं न च भारकारि ।', 'व्यये कृते वर्धत एव नित्यं', 'विद्याधनं सर्वधनप्रधानम् ॥'],
    thought: { gu: 'વિદ્યા સૌથી મોટું ધન છે.', hi: 'विद्या सबसे बड़ा धन है।', en: 'Knowledge is the greatest treasure.' },
    meaning: { gu: 'તેને ચોર ચોરી ન શકે, રાજા લઈ ન શકે, ભાઈઓમાં વહેંચાય નહીં અને તેનો ભાર લાગતો નથી. વાપરીએ તેમ તે વધે છે!', hi: 'उसे चोर चुरा नहीं सकता, राजा ले नहीं सकता, भाइयों में बँटता नहीं और उसका भार नहीं लगता। जितना खर्च करो, उतना बढ़ता है!', en: 'No thief can steal it, no king can take it, it is not divided and never feels heavy. The more you share it, the more it grows!' },
    art: ['scholar'],
  },
  {
    id: 'abhivadana',
    lines: ['अभिवादनशीलस्य', 'नित्यं वृद्धोपसेविनः ।', 'चत्वारि तस्य वर्धन्ते', 'आयुर्विद्या यशो बलम् ॥'],
    thought: { gu: 'વડીલોને પ્રણામ કરીએ અને તેમની સેવા કરીએ.', hi: 'बड़ों को प्रणाम करें और उनकी सेवा करें।', en: 'Greet your elders and help them.' },
    meaning: { gu: 'જે એવું કરે છે તેનાં આયુષ્ય, વિદ્યા, યશ અને બળ, આ ચાર વધે છે.', hi: 'जो ऐसा करता है उसकी आयु, विद्या, यश और बल, ये चार बढ़ते हैं।', en: 'For those who do, four things grow: long life, learning, good name and strength.' },
    art: ['namaste'],
  },
  {
    id: 'paropakara',
    lines: ['परोपकाराय फलन्ति वृक्षाः', 'परोपकाराय वहन्ति नद्यः ।', 'परोपकाराय दुहन्ति गावः', 'परोपकारार्थमिदं शरीरम् ॥'],
    thought: { gu: 'આપણું શરીર બીજાને મદદ કરવા માટે છે.', hi: 'हमारा शरीर दूसरों की मदद के लिए है।', en: 'We are here to help others.' },
    meaning: { gu: 'વૃક્ષો બીજા માટે ફળ આપે છે, નદીઓ બીજા માટે વહે છે અને ગાયો બીજા માટે દૂધ આપે છે.', hi: 'पेड़ दूसरों के लिए फल देते हैं, नदियाँ दूसरों के लिए बहती हैं और गायें दूसरों के लिए दूध देती हैं।', en: 'Trees give fruit for others, rivers flow for others and cows give milk for others.' },
    art: ['mango_tree', 'cow'],
  },
];

/** The verse for a calendar day: changes at local midnight and repeats after the last one. */
export function subhashitaIndexForDay(date: Date = new Date()): number {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return day % SUBHASHITAS.length;
}
