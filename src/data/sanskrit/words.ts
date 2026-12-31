/** Picture words (nominative singular). Teacher check: `sa` spelling and `meaning`. */
import type { SanskritArtKey } from './art';
import type { Tri } from './types';

export type WordGroup = 'animals' | 'nature' | 'fruits' | 'things';

export interface SanskritWord {
  id: string;
  sa: string;
  meaning: Tri;
  group: WordGroup;
  art: SanskritArtKey;
}

export const WORD_GROUPS: readonly { key: WordGroup; label: Tri }[] = [
  { key: 'animals', label: { gu: 'પ્રાણી', hi: 'जानवर', en: 'Animals' } },
  { key: 'nature', label: { gu: 'કુદરત', hi: 'प्रकृति', en: 'Nature' } },
  { key: 'fruits', label: { gu: 'ફળ', hi: 'फल', en: 'Fruits' } },
  { key: 'things', label: { gu: 'વસ્તુ', hi: 'चीज़ें', en: 'Things' } },
];

const word = (id: string, sa: string, gu: string, hi: string, en: string, group: WordGroup, art: SanskritArtKey): SanskritWord => ({
  id, sa, meaning: { gu, hi, en }, group, art,
});

export const SANSKRIT_WORDS: readonly SanskritWord[] = [
  word('gaja', 'गजः', 'હાથી', 'हाथी', 'elephant', 'animals', 'elephant'),
  word('simha', 'सिंहः', 'સિંહ', 'शेर', 'lion', 'animals', 'lion'),
  word('mayura', 'मयूरः', 'મોર', 'मोर', 'peacock', 'animals', 'peacock'),
  word('dhenu', 'धेनुः', 'ગાય', 'गाय', 'cow', 'animals', 'cow'),
  word('ashva', 'अश्वः', 'ઘોડો', 'घोड़ा', 'horse', 'animals', 'horse'),
  word('shuka', 'शुकः', 'પોપટ', 'तोता', 'parrot', 'animals', 'parrot'),
  word('vanara', 'वानरः', 'વાંદરો', 'बंदर', 'monkey', 'animals', 'monkey'),
  word('mriga', 'मृगः', 'હરણ', 'हिरण', 'deer', 'animals', 'deer'),
  word('surya', 'सूर्यः', 'સૂરજ', 'सूरज', 'sun', 'nature', 'sun'),
  word('chandra', 'चन्द्रः', 'ચાંદો', 'चाँद', 'moon', 'nature', 'moon'),
  word('vriksha', 'वृक्षः', 'ઝાડ', 'पेड़', 'tree', 'nature', 'banyan_tree'),
  word('kamala', 'कमलम्', 'કમળ', 'कमल', 'lotus', 'nature', 'lotus'),
  word('jala', 'जलम्', 'પાણી', 'पानी', 'water', 'nature', 'water_drop'),
  word('parvata', 'पर्वतः', 'પર્વત', 'पहाड़', 'mountain', 'nature', 'mountains'),
  word('phala', 'फलम्', 'ફળ', 'फल', 'fruit', 'fruits', 'fruit_basket'),
  word('amra', 'आम्रम्', 'કેરી', 'आम', 'mango', 'fruits', 'mango'),
  word('dadima', 'दाडिमम्', 'દાડમ', 'अनार', 'pomegranate', 'fruits', 'pomegranate'),
  word('draksha', 'द्राक्षा', 'દ્રાક્ષ', 'अंगूर', 'grapes', 'fruits', 'grapes'),
  word('pustaka', 'पुस्तकम्', 'પુસ્તક', 'किताब', 'book', 'things', 'book'),
  word('nauka', 'नौका', 'હોડી', 'नाव', 'boat', 'things', 'boat'),
  word('ratha', 'रथः', 'રથ', 'रथ', 'chariot', 'things', 'chariot'),
  word('dipa', 'दीपः', 'દીવો', 'दीया', 'lamp', 'things', 'diya'),
];
