import { dailyCopy, dailyQuestion, dailyQuestionSpeech } from '../src/data/dailyGameContent';
import { detectContentLanguage, normalizeSpeechText } from '../src/services/audioService';
import type { AppLanguage } from '../src/types';
import { availableDailyGames, DAILY_GAMES } from '../src/utils/dailyGames';

const languages: AppLanguage[] = ['gu', 'hi', 'en'];

describe.each(languages)('daily game content in %s', language => {
  test('all 60 riddles and all six festival scenes appear in rotation', () => {
    const riddles = new Set<string>();
    const scenes = new Set<number | undefined>();
    for (let day = 20800; day < 20860; day += 1) {
      riddles.add(dailyQuestion('riddle', day, language, '6-8').prompt);
      const festival = dailyQuestion('festival', day, language, '6-8');
      expect(festival.sceneIndex).toBeDefined();
      expect(festival.options).toHaveLength(4);
      scenes.add(festival.sceneIndex);
    }
    expect(riddles.size).toBe(60);
    expect([...scenes].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  test('every game supplies a prompt and a valid answer throughout the rotation', () => {
    for (let day = 20800; day < 20860; day += 1) {
      for (const game of availableDailyGames('2-4')) {
        const question = dailyQuestion(game, day, language, '2-4');
        expect(question.prompt.trim()).not.toBe('');
        expect(question.options.length).toBeLessThanOrEqual(4);
        expect(new Set(question.options.map(option => option.id)).size).toBe(question.options.length);
        if (game === 'story') {
          expect(question.answer).toBe('1,2,3');
          expect(question.options.every(option => 'image' in option && option.image !== undefined)).toBe(true);
        } else {
          expect(question.options.some(option => option.id === question.answer)).toBe(true);
        }
        if (game === 'picture') expect(question.image).toBeDefined();
      }
    }
  });

  test('the selected item stays the same when the interface language changes', () => {
    const day = 20800;
    const current = dailyQuestion('count', day, language, '6-8');
    const english = dailyQuestion('count', day, 'en', '6-8');
    expect(current.count).toBe(english.count);
    expect(current.answer).toBe(english.answer);
    expect(dailyCopy[language].title).toBeTruthy();
  });

  test('every rotating prompt, hint and result produces localized text for speech', () => {
    const copy = dailyCopy[language];
    const checkSpeech = (text: string) => {
      expect(detectContentLanguage(text, language)).toBe(language);
      expect(normalizeSpeechText(text, language)).not.toBe('');
    };
    for (const message of [copy.correct, copy.retry, copy.answer]) {
      checkSpeech(message);
    }
    for (let day = 20800; day < 20860; day += 1) {
      for (const game of DAILY_GAMES) {
        for (const age of ['2-4', '4-6', '6-8'] as const) {
          if (!availableDailyGames(age).includes(game)) continue;
          const question = dailyQuestion(game, day, language, age);
          const speech = dailyQuestionSpeech(question, age);
          checkSpeech(speech);
          for (const hint of question.hints ?? []) checkSpeech(hint);
          const answer = question.options.find(option => option.id === question.answer)?.label;
          if (answer) {
            checkSpeech(`${copy.answer} · ${answer}`);
          }
        }
      }
    }
  });
});
