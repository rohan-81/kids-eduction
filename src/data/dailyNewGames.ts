import type { AgeGroup, AppLanguage } from '../types';
import { questionIndex } from '../utils/dailyGames';
import { dailyRiddleExpansion } from './dailyRiddleExpansion';
import { DAILY_MAP_PINS } from './dailyMapData';

type Words = readonly [string, string, string];
export const dailyWord = (words: Words, language: AppLanguage) => words[{ gu: 0, hi: 1, en: 2 }[language]];
export const newGameNames = {
  scale: ['ત્રાજવું', 'तराज़ू', 'Balance Scale'],
  riddle: ['ઉખાણું', 'पहेली', 'Riddle'],
  map: ['મારો નકશો', 'मेरा नक्शा', 'My Map'],
  festival: ['તહેવારમાં શોધો', 'त्योहार में खोजो', 'Festival Find'],
} as const;

type Choice = { id: string; label: string; visual?: string; position?: [number, number] };
export type NewDailyQuestion = {
  prompt: string;
  options: Choice[];
  answer: string;
  hints: string[];
  sequence?: boolean;
  scene?: string;
  mapRegion?: 'india' | 'gujarat';
  sceneIndex?: number;
};

const fruit: [string, Words, number][] = [
  ['🍇', ['એક દ્રાક્ષ', 'एक अंगूर', 'One grape'], 5],
  ['🍓', ['એક સ્ટ્રોબેરી', 'एक स्ट्रॉबेरी', 'One strawberry'], 15],
  ['🍋', ['એક લીંબુ', 'एक नींबू', 'One lemon'], 65],
  ['🍌', ['એક કેળું', 'एक केला', 'One banana'], 110],
  ['🍎', ['એક સફરજન', 'एक सेब', 'One apple'], 190],
  ['🥭', ['એક કેરી', 'एक आम', 'One mango'], 360],
  ['🍍', ['એક અનાનસ', 'एक अनानास', 'One pineapple'], 1200],
  ['🥥', ['એક નાળિયેર', 'एक नारियल', 'One coconut'], 1600],
  ['🍉', ['એક તરબૂચ', 'एक तरबूज़', 'One watermelon'], 4000],
];
const pairs = fruit.flatMap((_, a) => fruit.slice(a + 1).map((__, b) => [a, a + b + 1])).slice(0, 30);

function rotate<T>(items: T[], offset: number) {
  return [...items.slice(offset), ...items.slice(0, offset)];
}

export type DailyRiddle = [string, Words, Words, Words];
const riddles: DailyRiddle[] = [
  ['☀️', ['સૂર્ય', 'सूरज', 'Sun'], ['સવારે ઊગું અને પ્રકાશ આપું. હું કોણ?', 'सुबह उगता हूँ और रोशनी देता हूँ। मैं कौन हूँ?', 'I rise in the morning and give light. What am I?'], ['હું આકાશમાં છું.', 'मैं आसमान में हूँ।', 'I am in the sky.']],
  ['🌙', ['ચંદ્ર', 'चाँद', 'Moon'], ['રાતે દેખાઉં, ક્યારેક ગોળ અને ક્યારેક અડધો. હું કોણ?', 'रात में दिखता हूँ, कभी गोल और कभी आधा। मैं कौन हूँ?', 'I look round on some nights and like a slice on others. What am I?'], ['હું તારાઓ સાથે દેખાઉં છું.', 'मैं तारों के साथ दिखता हूँ।', 'You can see me with the stars.']],
  ['☂️', ['છત્રી', 'छाता', 'Umbrella'], ['વરસાદ આવે ત્યારે હું તારા માથા ઉપર ખૂલું. હું શું?', 'बारिश में तुम्हारे सिर के ऊपर खुलता हूँ। मैं क्या हूँ?', 'I open above your head when it rains. What am I?'], ['મારી પાસે હાથો છે.', 'मेरा एक हैंडल है।', 'I have a handle.']],
  ['🐘', ['હાથી', 'हाथी', 'Elephant'], ['મારા કાન મોટા છે અને મારું નાક લાંબું છે. હું કોણ?', 'मेरे कान बड़े हैं और मेरी नाक लंबी है। मैं कौन हूँ?', 'I have big ears and a very long nose. What am I?'], ['હું મોટું પ્રાણી છું.', 'मैं एक बड़ा जानवर हूँ।', 'I am a large animal.']],
  ['🪁', ['પતંગ', 'पतंग', 'Kite'], ['પાંખ વગર ઊડું અને તું મને દોરીથી પકડે. હું શું?', 'बिना पंख उड़ती हूँ और तुम मुझे डोर से पकड़ते हो। मैं क्या हूँ?', 'I fly without wings, and you hold me by a string. What am I?'], ['પવન મને ઊડાડે છે.', 'हवा मुझे उड़ाती है।', 'The wind lifts me.']],
  ['🐟', ['માછલી', 'मछली', 'Fish'], ['હું પાણીમાં રહું અને પૂંછડી હલાવીને તરું. હું કોણ?', 'मैं पानी में रहती हूँ और पूँछ हिलाकर तैरती हूँ। मैं कौन हूँ?', 'I live in water and swim by moving my tail. What am I?'], ['મારે પગ નથી.', 'मेरे पैर नहीं हैं।', 'I have no legs.']],
  ['📚', ['પુસ્તક', 'किताब', 'Book'], ['મારા પાનાં ખોલો તો વાર્તા મળે. હું શું?', 'मेरे पन्ने खोलो तो कहानी मिलेगी। मैं क्या हूँ?', 'Open my pages and you can find a story. What am I?'], ['મારી અંદર શબ્દો છે.', 'मेरे अंदर शब्द हैं।', 'I have words inside.']],
  ['🕰️', ['ઘડિયાળ', 'घड़ी', 'Clock'], ['મારા હાથ છે પણ આંગળીઓ નથી. હું સમય બતાવું. હું શું?', 'मेरे हाथ हैं पर उँगलियाँ नहीं। मैं समय बताती हूँ। मैं क्या हूँ?', 'I have hands but no fingers. I tell time. What am I?'], ['ક્યારેક હું ટિક-ટિક કરું છું.', 'कभी मैं टिक-टिक करती हूँ।', 'Sometimes I tick.']],
  ['🐝', ['મધમાખી', 'मधुमक्खी', 'Bee'], ['ફૂલ પાસે ભણભણું અને મધ બનાવું. હું કોણ?', 'मैं फूलों के पास भनभनाती हूँ और शहद बनाती हूँ। मैं कौन हूँ?', 'I buzz around flowers and make honey. What am I?'], ['હું છત્તામાં રહું છું.', 'मैं छत्ते में रहती हूँ।', 'I live in a hive.']],
  ['🍌', ['કેળું', 'केला', 'Banana'], ['હું વાંકું પીળું ફળ છું. છાલ ઉતારીને ખાઓ. હું શું?', 'मैं टेढ़ा पीला फल हूँ। मेरा छिलका उतारकर खाओ। मैं क्या हूँ?', 'I am a curved yellow fruit. Peel me before eating. What am I?'], ['હું લૂમમાં ઊગું છું.', 'मैं गुच्छे में उगता हूँ।', 'I grow in bunches.']],
  ['🚂', ['ટ્રેન', 'रेलगाड़ी', 'Train'], ['મારા ઘણા ડબ્બા છે અને પાટા પર દોડું છું. હું શું?', 'मेरे कई डिब्बे हैं और मैं पटरी पर दौड़ती हूँ। मैं क्या हूँ?', 'I have many carriages and run on tracks. What am I?'], ['હું સ્ટેશન પર ઊભી રહું છું.', 'मैं स्टेशन पर रुकती हूँ।', 'I stop at stations.']],
  ['🕯️', ['મીણબત્તી', 'मोमबत्ती', 'Candle'], ['પ્રકાશ આપતાં આપતાં હું નાની થાઉં. હું શું?', 'रोशनी देते-देते मैं छोटी होती जाती हूँ। मैं क्या हूँ?', 'I grow shorter as I give light. What am I?'], ['હું મીણમાંથી બનું છું.', 'मैं मोम से बनती हूँ।', 'I am made of wax.']],
  ...dailyRiddleExpansion,
];

const places: [Words, 'india' | 'gujarat'][] = [
  [['અમદાવાદ', 'अहमदाबाद', 'Ahmedabad'], 'gujarat'], [['સુરત', 'सूरत', 'Surat'], 'gujarat'],
  [['રાજકોટ', 'राजकोट', 'Rajkot'], 'gujarat'], [['ભુજ', 'भुज', 'Bhuj'], 'gujarat'],
  [['ગીર', 'गिर', 'Gir'], 'gujarat'], [['વડોદરા', 'वडोदरा', 'Vadodara'], 'gujarat'],
  [['ભાવનગર', 'भावनगर', 'Bhavnagar'], 'gujarat'], [['પાટણ', 'पाटण', 'Patan'], 'gujarat'],
  [['દ્વારકા', 'द्वारका', 'Dwarka'], 'gujarat'], [['પોરબંદર', 'पोरबंदर', 'Porbandar'], 'gujarat'],
  [['ગાંધીનગર', 'गांधीनगर', 'Gandhinagar'], 'gujarat'], [['જૂનાગઢ', 'जूनागढ़', 'Junagadh'], 'gujarat'],
  [['દાહોદ', 'दाहोद', 'Dahod'], 'gujarat'], [['નવસારી', 'नवसारी', 'Navsari'], 'gujarat'],
  [['જામનગર', 'जामनगर', 'Jamnagar'], 'gujarat'], [['નવી દિલ્હી', 'नई दिल्ली', 'New Delhi'], 'india'],
  [['મુંબઈ', 'मुंबई', 'Mumbai'], 'india'], [['કોલકાતા', 'कोलकाता', 'Kolkata'], 'india'],
  [['ચેન્નઈ', 'चेन्नई', 'Chennai'], 'india'], [['બેંગલુરુ', 'बेंगलुरु', 'Bengaluru'], 'india'],
  [['જયપુર', 'जयपुर', 'Jaipur'], 'india'], [['હૈદરાબાદ', 'हैदराबाद', 'Hyderabad'], 'india'],
  [['શ્રીનગર', 'श्रीनगर', 'Srinagar'], 'india'], [['લખનૌ', 'लखनऊ', 'Lucknow'], 'india'],
  [['પટણા', 'पटना', 'Patna'], 'india'], [['ગુવાહાટી', 'गुवाहाटी', 'Guwahati'], 'india'],
  [['ભુવનેશ્વર', 'भुवनेश्वर', 'Bhubaneswar'], 'india'], [['ભોપાલ', 'भोपाल', 'Bhopal'], 'india'],
  [['પણજી', 'पणजी', 'Panaji'], 'india'], [['કોચી', 'कोच्चि', 'Kochi'], 'india'],
];

const festivals: { name: Words; items: [string, Words][] }[] = [
  { name: ['દિવાળી', 'दीवाली', 'Diwali'], items: [['🪔', ['દીવો', 'दीया', 'lamp']], ['🎁', ['ભેટ', 'उपहार', 'gift']], ['🌼', ['ફૂલ', 'फूल', 'flower']], ['🏮', ['ફાનસ', 'लालटेन', 'lantern']]] },
  { name: ['નવરાત્રી', 'नवरात्रि', 'Navratri'], items: [['🏺', ['ગરબો', 'गरबा कलश', 'garba pot']], ['🥁', ['ઢોલ', 'ढोल', 'drum']], ['🌺', ['ફૂલ', 'फूल', 'flower']], ['🎶', ['સંગીતનું ચિહ્ન', 'संगीत का चिह्न', 'music notes']]] },
  { name: ['ઉત્તરાયણ', 'मकर संक्रांति', 'Kite Festival'], items: [['🪁', ['પતંગ', 'पतंग', 'kite']], ['🧵', ['દોરી', 'धागा', 'thread']], ['☀️', ['સૂર્ય', 'सूरज', 'sun']], ['🎈', ['ફુગ્ગો', 'गुब्बारा', 'balloon']]] },
  { name: ['હોળી', 'होली', 'Holi'], items: [['🎨', ['રંગ', 'रंग', 'colours']], ['💧', ['પાણીનું ટીપું', 'पानी की बूँद', 'water drop']], ['🍬', ['મીઠાઈ', 'मिठाई', 'sweet']], ['🌈', ['મેઘધનુષ્ય', 'इंद्रधनुष', 'rainbow']]] },
  { name: ['જન્માષ્ટમી', 'जन्माष्टमी', 'Janmashtami'], items: [['🪈', ['વાંસળી', 'बाँसुरी', 'flute']], ['🏺', ['મટકી', 'मटकी', 'pot']], ['🦚', ['મોર', 'मोर', 'peacock']], ['🌸', ['ફૂલ', 'फूल', 'flower']]] },
  { name: ['રક્ષાબંધન', 'रक्षाबंधन', 'Raksha Bandhan'], items: [['🎀', ['રિબન', 'फ़ीता', 'ribbon']], ['🍫', ['ચોકલેટ', 'चॉकलेट', 'chocolate']], ['🎁', ['ભેટ', 'उपहार', 'gift']], ['🌷', ['ફૂલ', 'फूल', 'flower']]] },
];

export function newDailyQuestion(game: keyof typeof newGameNames, day: number, language: AppLanguage, age: AgeGroup): NewDailyQuestion {
  const word = (words: Words) => dailyWord(words, language);
  if (game === 'scale') {
    const pair = pairs[questionIndex(day, pairs.length)];
    const sequence = age === '6-8';
    const indexes = sequence ? [...pair, fruit.findIndex((_, i) => !pair.includes(i))] : pair;
    const sorted = [...indexes].sort((a, b) => fruit[b][2] - fruit[a][2]);
    const options = rotate(indexes.map(i => ({ id: String(i), label: word(fruit[i][1]), visual: fruit[i][0] })), questionIndex(day, indexes.length));
    return {
      prompt: word(sequence ? ['સૌથી ભારે ફળથી સૌથી હલકા ફળ સુધી પસંદ કરો.', 'सबसे भारी से सबसे हल्के फल तक चुनो।', 'Choose the fruits from heaviest to lightest.']
        : ['કયું ફળ વધારે ભારે છે?', 'कौन-सा फल ज़्यादा भारी है?', 'Which fruit is heavier?']),
      options, sequence, answer: sequence ? sorted.join(',') : String(sorted[0]),
      hints: [word(['ભારે ફળનું પલ્લું નીચે જાય.', 'भारी फल का पलड़ा नीचे जाता है।', 'The heavier fruit tips the scale down.']), word(fruit[sorted[0]][1])],
    };
  }
  if (game === 'riddle') {
    const index = questionIndex(day, riddles.length);
    const [visual, name, prompt, clue] = riddles[index];
    const offset = questionIndex(day, 4);
    const options = Array.from({ length: 4 }, (_, n) => (index + n - offset + riddles.length) % riddles.length)
      .map(i => ({ id: String(i), label: word(riddles[i][1]), visual: riddles[i][0] }));
    const firstLetter = word(name).match(/^\P{M}\p{M}*/u)?.[0] ?? word(name)[0];
    return {
      prompt: word(prompt), options, answer: String(index),
      hints: [word(clue), word(['જવાબનો પહેલો અક્ષર', 'जवाब का पहला अक्षर', 'The answer starts with']) + ' · ' + firstLetter],
    };
  }
  if (game === 'map') {
    const index = questionIndex(day, places.length);
    const [label, region] = places[index];
    const position = DAILY_MAP_PINS[index];
    const others = places.map(([name, area], i) => ({ name, area, point: DAILY_MAP_PINS[i], i }))
      .filter(item => item.area === region && item.i !== index && Math.hypot(item.point[0] - position[0], item.point[1] - position[1]) >= 15);
    const targets = [{ name: label, point: position, i: index }, ...others.slice(0, 3)];
    return {
      prompt: word(['નકશામાં શોધો', 'नक्शे पर खोजो', 'Find on the map']) + ' · ' + word(label),
      options: rotate(targets, questionIndex(day, targets.length)).map(item => ({ id: String(item.i), label: word(item.name), position: item.point })),
      answer: String(index), mapRegion: region,
      hints: [word(region === 'gujarat' ? ['ગુજરાતનો નકશો', 'गुजरात का नक्शा', 'Map of Gujarat'] : ['ભારતનો નકશો', 'भारत का नक्शा', 'Map of India']), word(label)],
    };
  }
  const index = questionIndex(day, festivals.length * 3);
  const festival = festivals[index % festivals.length];
  const answer = Math.floor(index / festivals.length);
  return {
    scene: word(festival.name), sceneIndex: index % festivals.length,
    prompt: word(['તહેવારમાં શોધો', 'त्योहार में खोजो', 'Find at the festival']) + ' · ' + word(festival.items[answer][1]),
    options: rotate(festival.items.map(([visual, name], i) => ({ id: String(i), label: word(name), visual })), questionIndex(day, 4)),
    answer: String(answer), hints: [word(festival.name), word(festival.items[answer][1])],
  };
}
