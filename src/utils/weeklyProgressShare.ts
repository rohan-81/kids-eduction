import { Platform, Share } from 'react-native';
import type { AgeGroup, AppLanguage } from '../types';
import { formatDurationMinutes, formatNumberDigits } from './languageData';

export interface WeeklyProgressShareInput {
  childName: string;
  language: AppLanguage;
  ageGroup: AgeGroup;
  completedLessonsCount: number;
  stars: number;
  coins: number;
  streakDays: number;
  activeMinutes: number;
  overallPercent?: number;
  gameAccuracy?: number;
}

/** Builds a parent-friendly trilingual learning summary message for WhatsApp / OS Share. */
export function buildWeeklyProgressMessage(input: WeeklyProgressShareInput): string {
  const {
    childName,
    language,
    ageGroup,
    completedLessonsCount,
    stars,
    coins,
    streakDays,
    activeMinutes,
    overallPercent,
    gameAccuracy,
  } = input;

  const safeName = childName.trim() || (language === 'gu' ? 'બાળમિત્ર' : language === 'hi' ? 'बालमित्र' : 'Little Star');
  const classLabel =
    ageGroup === '2-4'
      ? language === 'gu'
        ? 'પ્રી-સ્કૂલ (૨–૪ વર્ષ)'
        : language === 'hi'
          ? 'प्री-स्कूल (२–४ वर्ष)'
          : 'Pre-School (Ages 2–4)'
      : ageGroup === '4-6'
        ? language === 'gu'
          ? 'ધોરણ ૧–૨ (૪–૬ વર્ષ)'
          : language === 'hi'
            ? 'कक्षा १–२ (४–६ वर्ष)'
            : 'Class 1–2 (Ages 4–6)'
        : language === 'gu'
          ? 'ધોરણ ૩–૫ (૬–૮ વર્ષ)'
          : language === 'hi'
            ? 'कक्षा ३–५ (६–८ वर्ष)'
            : 'Class 3–5 (Ages 6–8)';

  const lessonsStr = formatNumberDigits(completedLessonsCount, language);
  const starsStr = formatNumberDigits(stars, language);
  const coinsStr = formatNumberDigits(coins, language);
  const streakStr = formatNumberDigits(Math.max(1, streakDays), language);
  const timeStr = formatDurationMinutes(Math.max(0, activeMinutes), language);
  const pctStr = overallPercent !== undefined ? `${formatNumberDigits(overallPercent, language)}%` : null;
  const accStr = gameAccuracy !== undefined && gameAccuracy > 0 ? `${formatNumberDigits(gameAccuracy, language)}%` : null;

  if (language === 'gu') {
    const lines = [
      `🌟 ક્લેવો કિડ્સ સાપ્તાહિક પ્રગતિ અહેવાલ 🌟`,
      `👧🧒 વિદ્યાર્થી: ${safeName} (${classLabel})`,
      `📚 પૂર્ણ કરેલા પાઠ: ${lessonsStr}${pctStr ? ` (${pctStr})` : ''}`,
      `⭐ તારા: ${starsStr}  |  🪙 સિક્કા: ${coinsStr}`,
      `🔥 સ્ટ્રીક: ${streakStr} દિવસ  |  ⏱️ અભ્યાસ સમય: ${timeStr}`,
    ];
    if (accStr) lines.push(`🎮 ગેમ ચોકસાઈ: ${accStr}`);
    lines.push('✨ દરરોજ ૧૫ મિનિટ આનંદ સાથે શિક્ષણ!');
    return lines.join('\n');
  }

  if (language === 'hi') {
    const lines = [
      `🌟 क्लेवो किड्स साप्ताहिक प्रगति रिपोर्ट 🌟`,
      `👧🧒 विद्यार्थी: ${safeName} (${classLabel})`,
      `📚 पूरे किए गए पाठ: ${lessonsStr}${pctStr ? ` (${pctStr})` : ''}`,
      `⭐ सितारे: ${starsStr}  |  🪙 सिक्के: ${coinsStr}`,
      `🔥 स्ट्रीक: ${streakStr} दिन  |  ⏱️ अध्ययन समय: ${timeStr}`,
    ];
    if (accStr) lines.push(`🎮 गेम सटीकता: ${accStr}`);
    lines.push('✨ रोज़ाना १५ मिनट खेल-खेल में पढ़ाई!');
    return lines.join('\n');
  }

  const lines = [
    `🌟 Clevo Kids Weekly Learning Report 🌟`,
    `👧🧒 Student: ${safeName} (${classLabel})`,
    `📚 Lessons Completed: ${lessonsStr}${pctStr ? ` (${pctStr})` : ''}`,
    `⭐ Stars: ${starsStr}  |  🪙 Coins: ${coinsStr}`,
    `🔥 Streak: ${streakStr} day(s)  |  ⏱️ Study Time: ${timeStr}`,
  ];
  if (accStr) lines.push(`🎮 Game Accuracy: ${accStr}`);
  lines.push('✨ Learning joyfully every day!');
  return lines.join('\n');
}

export type ShareOutcome = 'shared' | 'copied' | 'dismissed';

/** Shares progress via OS Share Sheet on mobile or copies/shares on web. */
export async function shareWeeklyProgress(input: WeeklyProgressShareInput): Promise<ShareOutcome> {
  const message = buildWeeklyProgressMessage(input);
  const title =
    input.language === 'gu'
      ? 'ક્લેવો કિડ્સ પ્રગતિ અહેવાલ'
      : input.language === 'hi'
        ? 'क्लेवो किड्स प्रगति रिपोर्ट'
        : 'Clevo Kids Learning Report';

  if (Platform.OS === 'web') {
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title, text: message });
        return 'shared';
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(message);
        return 'copied';
      }
    } catch {
      return 'dismissed';
    }
    return 'dismissed';
  }

  try {
    const result = await Share.share({ title, message });
    return result.action === Share.sharedAction ? 'shared' : 'dismissed';
  } catch {
    return 'dismissed';
  }
}

