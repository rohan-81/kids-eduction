// Run from the repository root with:
// node -r ./scripts/register_assets.cjs scripts/export_daily_answers.cjs
const fs = require('node:fs');
const { dailyQuestion, dailyAnswerKey } = require('../src/data/dailyGameContent.ts');
const { availableDailyGames, DAILY_START_DAY, goldenGame } = require('../src/utils/dailyGames.ts');

// LCM of the content and golden-question rotations for all age groups.
const cycleDays = 2520;
const bank = {};
for (const age of ['2-4', '4-6', '6-8']) {
  bank[age] = Array.from({ length: cycleDays }, (_, index) => {
    const day = DAILY_START_DAY + index;
    const answers = Object.fromEntries(availableDailyGames(age).map(game => {
      const question = dailyQuestion(game, day, 'en', age);
      const answer = dailyAnswerKey(game, question.answer);
      for (const language of ['gu', 'hi']) {
        const translated = dailyQuestion(game, day, language, age);
        if (dailyAnswerKey(game, translated.answer) !== answer) {
          throw new Error(`Daily answer mismatch for ${game}, day ${day}, language ${language}`);
        }
      }
      return [game, answer];
    }));
    return [goldenGame(day, age), answers];
  });
}
fs.writeFileSync('backend/progress/daily_answers.json', JSON.stringify({ startDay: DAILY_START_DAY, bank }) + '\n');
