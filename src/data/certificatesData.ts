import type { EarnedCertificateRecord, UserProgress } from '../types';

export type CertificateArtKey = 'explore' | 'gu' | 'en' | 'math' | 'games' | 'all-round';

export interface CertificateMilestoneDef {
  id: string;
  code: string;
  artKey: CertificateArtKey;
  titleGu: string;
  titleHi: string;
  titleEn: string;
  badgeGu: string;
  badgeHi: string;
  badgeEn: string;
  reqGu: string;
  reqHi: string;
  reqEn: string;
  checkUnlocked: (progress: Partial<UserProgress>) => boolean;
  getProgress: (progress: Partial<UserProgress>) => { current: number; total: number };
}

const lessonsMatching = (progress: Partial<UserProgress>, prefixes: string[]): number => {
  const completed = Array.isArray(progress.completedLessons) ? progress.completedLessons : [];
  return completed.filter((id) => prefixes.some((p) => id.startsWith(p))).length;
};

const totalGamesPlayed = (progress: Partial<UserProgress>): number => {
  const stats = progress.gameStats || {};
  return Object.values(stats).reduce((sum, entry) => sum + (Number(entry?.timesPlayed) || 0), 0);
};

export const CERTIFICATE_MILESTONES: CertificateMilestoneDef[] = [
  {
    id: 'cert-first-steps',
    code: 'EXP',
    artKey: 'explore',
    titleGu: 'પ્રારંભિક એક્સપ્લોરર પ્રમાણપત્ર',
    titleHi: 'प्रारंभिक एक्सप्लोरर प्रमाणपत्र',
    titleEn: 'Early Explorer Certificate',
    badgeGu: 'શિક્ષણ પ્રારંભ સન્માન • ગ્રેડ: A+',
    badgeHi: 'शिक्षा आरंभ सम्मान • ग्रेड: A+',
    badgeEn: 'Early Learning Honor • Grade: A+',
    reqGu: 'કોઈપણ ૫ પાઠ પૂર્ણ કરો',
    reqHi: 'कोई भी ५ पाठ पूरे करें',
    reqEn: 'Complete any 5 lessons',
    checkUnlocked: (p) => (p.completedLessons?.length || 0) >= 5,
    getProgress: (p) => ({
      current: Math.min(p.completedLessons?.length || 0, 5),
      total: 5,
    }),
  },
  {
    id: 'cert-gu-varnamala',
    code: 'GUJ',
    artKey: 'gu',
    titleGu: 'ગુજરાતી કક્કો અને મૂળાક્ષર ચેમ્પિયન',
    titleHi: 'गुजराती वर्णमाला चैंपियन',
    titleEn: 'Gujarati Alphabet & Kakko Champion',
    badgeGu: 'માતૃભાષા નિપુણ • ગ્રેડ: A+ (ઉત્કૃષ્ટ)',
    badgeHi: 'गुजराती भाषा निपुण • ग्रेड: A+ (उत्कृष्ट)',
    badgeEn: 'Gujarati Foundation Master • Grade: A+ (Outstanding)',
    reqGu: '૧૦ ગુજરાતી કક્કો / બારાખડી પાઠ પૂર્ણ કરો',
    reqHi: '१० गुजराती वर्णमाला पाठ पूरे करें',
    reqEn: 'Complete 10 Gujarati Varnamala lessons',
    checkUnlocked: (p) => lessonsMatching(p, ['gu-']) >= 10,
    getProgress: (p) => ({
      current: Math.min(lessonsMatching(p, ['gu-']), 10),
      total: 10,
    }),
  },
  {
    id: 'cert-en-alphabet',
    code: 'ENG',
    artKey: 'en',
    titleGu: 'અંગ્રેજી મૂળાક્ષરો અને ફોનિક્સ માસ્ટર',
    titleHi: 'अंग्रेजी वर्णमाला एवं फोनिक्स मास्टर',
    titleEn: 'English Alphabet & Phonics Master',
    badgeGu: 'ઇંગ્લિશ ફોનિક્સ નિપુણ • ગ્રેડ: A+ (ઉત્કૃષ્ટ)',
    badgeHi: 'अंग्रेजी फोनिक्स निपुण • ग्रेड: A+ (उत्कृष्ट)',
    badgeEn: 'English Phonics & Reading Master • Grade: A+ (Outstanding)',
    reqGu: '૧૦ અંગ્રેજી ABCD / ફોનિક્સ પાઠ પૂર્ણ કરો',
    reqHi: '१० अंग्रेजी वर्णमाला / फोनिक्स पाठ पूरे करें',
    reqEn: 'Complete 10 English Alphabet & Phonics lessons',
    checkUnlocked: (p) =>
      lessonsMatching(p, ['en-alpha-', 'phonics-', 'word-', 'gram-', 'sent-', 'verb-']) >= 10,
    getProgress: (p) => ({
      current: Math.min(
        lessonsMatching(p, ['en-alpha-', 'phonics-', 'word-', 'gram-', 'sent-', 'verb-']),
        10
      ),
      total: 10,
    }),
  },
  {
    id: 'cert-numbers-math',
    code: 'MTH',
    artKey: 'math',
    titleGu: 'અંકો, ઘડિયા અને ગણિત વિજેતા',
    titleHi: 'संख्याएँ, पहाड़े और गणित विजेता',
    titleEn: 'Numbers, Tables & Math Master',
    badgeGu: 'અંકશાસ્ત્ર વિજેતા • ગ્રેડ: A+ (ઉત્કૃષ્ટ)',
    badgeHi: 'अंकशास्त्र विजेता • ग्रेड: A+ (उत्कृष्ट)',
    badgeEn: 'Mathematics & Counting Master • Grade: A+ (Outstanding)',
    reqGu: '૧૦ અંકો, ગણિત કે ઘડિયા પાઠ પૂર્ણ કરો',
    reqHi: '१० संख्याएँ, पहाड़े या गणित पाठ पूरे करें',
    reqEn: 'Complete 10 Numbers, Tables or Math lessons',
    checkUnlocked: (p) => lessonsMatching(p, ['num-', 'math-', 'ghadiya-', 'prob-']) >= 10,
    getProgress: (p) => ({
      current: Math.min(lessonsMatching(p, ['num-', 'math-', 'ghadiya-', 'prob-']), 10),
      total: 10,
    }),
  },
  {
    id: 'cert-games-champion',
    code: 'BRN',
    artKey: 'games',
    titleGu: 'બ્રેઇન ગેમ્સ અને એડવેન્ચર સ્ટાર',
    titleHi: 'ब्रेन गेम्स और एडवेंचर स्टार',
    titleEn: 'Brain Games & Adventure Champion',
    badgeGu: 'ઝડપી બુદ્ધિ વિજેતા • ગ્રેડ: A+ (ઉત્કૃષ્ટ)',
    badgeHi: 'तीव्र बुद्धि विजेता • ग्रेड: A+ (उत्कृष्ट)',
    badgeEn: 'Brain Speed & Quiz Champion • Grade: A+ (Outstanding)',
    reqGu: '૫ રમતો રમો અથવા એડવેન્ચર લેવલ ૩ પર પહોંચો',
    reqHi: '५ खेल खेलें या एडवेंचर लेवल ३ तक पहुँचें',
    reqEn: 'Play 5 games or reach Adventure Level 3',
    checkUnlocked: (p) => totalGamesPlayed(p) >= 5 || (p.adventureLevel || 1) >= 3,
    getProgress: (p) => {
      const games = Math.min(totalGamesPlayed(p), 5);
      // Level 1 is where everyone starts, so it is no progress yet.
      const adv = (p.adventureLevel || 1) >= 3 ? 5 : ((p.adventureLevel || 1) - 1) * 2;
      return { current: Math.max(games, adv), total: 5 };
    },
  },
  {
    id: 'cert-all-round',
    code: 'SUP',
    artKey: 'all-round',
    titleGu: 'ઓલ-રાઉન્ડ સુપર સ્ટાર ડિપ્લોમા',
    titleHi: 'ऑल-राउंड सुपर स्टार डिप्लोमा',
    titleEn: 'All-Round Super Star Diploma',
    badgeGu: 'સર્વાંગી શ્રેષ્ઠતા • ગ્રેડ: A+ (ઉત્કૃષ્ટ)',
    badgeHi: 'सर्वांगीण उत्कृष्टता • ग्रेड: A+ (उत्कृष्ट)',
    badgeEn: 'All-Round Excellence • Grade: A+ (Outstanding)',
    reqGu: '૨૫+ પાઠ પૂર્ણ કરો અને ૨૫+ તારા મેળવો',
    reqHi: '२५+ पाठ पूरे करें और २५+ सितारे जीतें',
    reqEn: 'Complete 25 lessons and earn 25 stars',
    checkUnlocked: (p) => (p.completedLessons?.length || 0) >= 25 && (p.stars || 0) >= 25,
    getProgress: (p) => {
      const lessons = Math.min(p.completedLessons?.length || 0, 25);
      const stars = Math.min(p.stars || 0, 25);
      return { current: Math.min(lessons, stars), total: 25 };
    },
  },
];

export function buildCertificateSerial(
  code: string,
  earnedAtIso: string,
  profileSeed: string | number = '01'
): string {
  const year = new Date(earnedAtIso).getUTCFullYear() || 2026;
  const seedStr = String(profileSeed).replace(/[^A-Za-z0-9]/g, '').slice(-4).padStart(4, '0').toUpperCase();
  return `KZ-${year}-${code}-${seedStr}`;
}

/**
 * Evaluates all milestone certificates against `progress` and merges any newly
 * unlocked certificates with `existing` records so earned achievements remain
 * permanently stored in the child's account with their original unlock date.
 */
export function evaluateEarnedCertificates(
  progress: Partial<UserProgress>,
  existing: EarnedCertificateRecord[] = progress.earnedCertificates || [],
  profileSeed: string | number = '01',
  nowIso: string = new Date().toISOString()
): EarnedCertificateRecord[] {
  const byId = new Map<string, EarnedCertificateRecord>();
  for (const rec of existing) {
    if (rec && typeof rec.id === 'string' && rec.id) {
      byId.set(rec.id, rec);
    }
  }

  for (const def of CERTIFICATE_MILESTONES) {
    if (!byId.has(def.id) && def.checkUnlocked(progress)) {
      byId.set(def.id, {
        id: def.id,
        earnedAt: nowIso,
        serialNumber: buildCertificateSerial(def.code, nowIso, profileSeed),
      });
    }
  }

  return CERTIFICATE_MILESTONES.map((def) => byId.get(def.id)).filter(
    (rec): rec is EarnedCertificateRecord => Boolean(rec)
  );
}
