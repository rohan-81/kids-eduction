import { GAME_QUESTIONS } from './gamesData';
import { STORIES_DATA } from './storiesData';
import type { AgeGroup, AppLanguage } from '../types';
import { questionIndex, type DailyGame } from '../utils/dailyGames';
import { dailyWord, newDailyQuestion, newGameNames, type NewDailyQuestion } from './dailyNewGames';
import type { ImageProps } from 'expo-image';
import { formatNumberDigits } from '../utils/languageData';
import { STORY_IMAGE_MAP } from '../utils/imageHelper';

type DailyQuestion = Omit<NewDailyQuestion, 'hints' | 'options'> & {
  hints?: string[];
  options: (NewDailyQuestion['options'][number] & { image?: number })[];
  image?: ImageProps['source'];
  count?: number;
  visual?: string;
  storyTitle?: string;
};

export function dailyGameTitle(game: DailyGame, language: AppLanguage) {
  if (game === 'count' || game === 'picture' || game === 'story') return dailyCopy[language][game];
  return dailyWord(newGameNames[game], language);
}

const puzzleArt = {
  '🦁': require('../../assets/images/daily/lion.webp'),
  '🐱': require('../../assets/images/daily/cat.webp'),
  '🐶': require('../../assets/images/daily/dog.webp'),
  '🦚': require('../../assets/images/daily/peacock.webp'),
  '🦒': require('../../assets/images/daily/giraffe.webp'),
  '🐻': require('../../assets/images/daily/bear.webp'),
  '🐄': require('../../assets/images/daily/cow.webp'),
  '🐯': require('../../assets/images/daily/tiger.webp'),
  '🐪': require('../../assets/images/daily/camel.webp'),
  '🐵': require('../../assets/images/daily/monkey.webp'),
} as const;

const storyArt: Record<string, number[]> = {
  'story-crow': [
    require('../../assets/images/daily/story_crow_p1.webp'),
    require('../../assets/images/daily/story_crow_p2.webp'),
    require('../../assets/images/daily/story_crow_p3.webp'),
    require('../../assets/images/daily/story_crow_p4.webp'),
  ],
  'story-lion-mouse': [
    require('../../assets/images/daily/story_lion_mouse_p1.webp'),
    require('../../assets/images/daily/story_lion_mouse_p2.webp'),
    require('../../assets/images/daily/story_lion_mouse_p3.webp'),
    require('../../assets/images/daily/story_lion_mouse_p4.webp'),
  ],
  'story-tortoise-hare': [
    require('../../assets/images/daily/story_tortoise_hare_p1.webp'),
    require('../../assets/images/daily/story_tortoise_hare_p2.webp'),
    require('../../assets/images/daily/story_tortoise_hare_p3.webp'),
    require('../../assets/images/daily/story_tortoise_hare_p4.webp'),
  ],
  'story-monkey-crocodile': [
    require('../../assets/images/daily/story_monkey_crocodile_p1.webp'),
    require('../../assets/images/daily/story_monkey_crocodile_p2.webp'),
    require('../../assets/images/daily/story_monkey_crocodile_p3.webp'),
    require('../../assets/images/daily/story_monkey_crocodile_p4.webp'),
  ],
  'story-ant-dove': [
    require('../../assets/images/daily/story_ant_dove_p1.webp'),
    require('../../assets/images/daily/story_ant_dove_p2.webp'),
    require('../../assets/images/daily/story_ant_dove_p3.webp'),
    require('../../assets/images/daily/story_ant_dove_p4.webp'),
  ],
  'story-honest-woodcutter': [
    require('../../assets/images/daily/story_honest_woodcutter_p1.webp'),
    require('../../assets/images/daily/story_honest_woodcutter_p2.webp'),
    require('../../assets/images/daily/story_honest_woodcutter_p3.webp'),
    require('../../assets/images/daily/story_honest_woodcutter_p4.webp'),
  ],
  'story-fox-grapes': [
    require('../../assets/images/daily/story_fox_grapes_p1.webp'),
    require('../../assets/images/daily/story_fox_grapes_p2.webp'),
    require('../../assets/images/daily/story_fox_grapes_p3.webp'),
    require('../../assets/images/daily/story_fox_grapes_p4.webp'),
  ],
  'story-kind-sparrow': [
    require('../../assets/images/daily/story_kind_sparrow_p1.webp'),
    require('../../assets/images/daily/story_kind_sparrow_p2.webp'),
    require('../../assets/images/daily/story_kind_sparrow_p3.webp'),
    require('../../assets/images/daily/story_kind_sparrow_p4.webp'),
  ],
};

const lessonPictures = [
  [['સફરજન', 'सेब', 'Apple'], require('../../assets/images/daily/lesson-apple.webp')],
  [['કેળું', 'केला', 'Banana'], require('../../assets/images/daily/lesson-banana.webp')],
  [['ગાજર', 'गाजर', 'Carrot'], require('../../assets/images/daily/lesson-carrot.webp')],
  [['દ્રાક્ષ', 'अंगूर', 'Grapes'], require('../../assets/images/daily/lesson-grapes.webp')],
  [['કેરી', 'आम', 'Mango'], require('../../assets/images/daily/lesson-mango.webp')],
  [['નારંગી', 'संतरा', 'Orange'], require('../../assets/images/daily/lesson-orange.webp')],
  [['પપૈયું', 'पपीता', 'Papaya'], require('../../assets/images/daily/lesson-papaya.webp')],
  [['અનાનસ', 'अनानास', 'Pineapple'], require('../../assets/images/daily/lesson-pineapple.webp')],
  [['સ્ટ્રોબેરી', 'स्ट्रॉबेरी', 'Strawberry'], require('../../assets/images/daily/lesson-strawberry.webp')],
  [['તરબૂચ', 'तरबूज़', 'Watermelon'], require('../../assets/images/daily/lesson-watermelon.webp')],
] as const;

function expandedCountingBank(language: AppLanguage, age: AgeGroup) {
  const base = GAME_QUESTIONS.counting[language];
  const questions = age === '2-4' ? base.filter(item => (item.countTarget ?? 0) <= 5) : [...base];
  const subjects = [
    ...base.map(item => ({ icon: item.displayVisual, prompt: item.audioText ?? item.prompt })),
    { icon: '🪁', prompt: dailyWord(['કેટલી પતંગો છે?', 'कितनी पतंगें हैं?', 'How many kites are there?'], language) },
    { icon: '🍊', prompt: dailyWord(['કેટલી નારંગીઓ છે?', 'कितने संतरे हैं?', 'How many oranges are there?'], language) },
  ];
  const minimum = age === '6-8' ? 6 : 1;
  const quantities = age === '2-4' ? 5 : 10;
  for (let n = minimum; n < minimum + quantities; n++) {
    for (const subject of subjects) {
      if (questions.length === 60) return questions;
      if (questions.some(item => item.displayVisual === subject.icon && item.countTarget === n)) continue;
      const first = Math.max(0, n - 1);
      questions.push({
        id: 'daily-count-' + questions.length,
        gameType: 'counting',
        prompt: subject.prompt,
        audioText: subject.prompt,
        displayVisual: subject.icon,
        countTarget: n,
        correctOptionId: String(n - first + 1),
        options: Array.from({ length: 4 }, (_, index) => ({
          id: String(index + 1),
          label: formatNumberDigits(first + index, language) + (subject.icon ? ' ' + subject.icon : ''),
        })),
      });
    }
  }
  return questions;
}

const countingBanks = Object.fromEntries((['gu', 'hi', 'en'] as const).map(language => [
  language, Object.fromEntries((['2-4', '4-6', '6-8'] as const).map(age => [age, expandedCountingBank(language, age)])),
]));

export const dailyCopy = {
  gu: { title: 'આજની રમત', count: 'મેળામાં ગણો', picture: 'છુપાયેલું ચિત્ર', story: 'વાર્તાનો ક્રમ', remaining: 'આજે બાકી', next: 'નવી રમતો સુધી', golden: 'સોનેરી પ્રશ્ન', back: 'પાછા', hint: 'હિંટ', listen: 'સાંભળો', picturePrompt: 'ચિત્રમાં કયું પ્રાણી છે?', storyPrompt: 'વાર્તાનાં ચિત્રો સાચા ક્રમમાં પસંદ કરો.', correct: 'શાબાશ!', retry: 'ફરી પ્રયત્ન કરો', answer: 'સાચો જવાબ', skip: 'છોડો', done: 'આજની રમત પૂરી થઈ ગઈ છે.', error: 'પરિણામ સાચવી શકાયું નહીં. ફરી પ્રયત્ન કરો.', missions: 'મિશન', week: ['સો', 'મં', 'બુ', 'ગુ', 'શુ', 'શ', 'ર'] },
  hi: { title: 'आज का खेल', count: 'मेले में गिनो', picture: 'छिपी हुई तस्वीर', story: 'कहानी का क्रम', remaining: 'आज बाकी', next: 'नए खेलों तक', golden: 'सुनहरा सवाल', back: 'वापस', hint: 'संकेत', listen: 'सुनो', picturePrompt: 'तस्वीर में कौन-सा जानवर है?', storyPrompt: 'कहानी के चित्र सही क्रम में चुनो।', correct: 'शाबाश!', retry: 'फिर कोशिश करो', answer: 'सही जवाब', skip: 'छोड़ो', done: 'आज का खेल पूरा हो गया है।', error: 'नतीजा सहेजा नहीं जा सका। फिर कोशिश करो।', missions: 'मिशन', week: ['सो', 'मं', 'बु', 'गु', 'शु', 'श', 'र'] },
  en: { title: 'Today’s Games', count: 'Count at the Fair', picture: 'Hidden Picture', story: 'Story Order', remaining: 'Left today', next: 'New games in', golden: 'Golden Question', back: 'Back', hint: 'Hint', listen: 'Listen', picturePrompt: 'Which animal is in the picture?', storyPrompt: 'Pick the story pictures in the right order.', correct: 'Well done!', retry: 'Try again', answer: 'Correct answer', skip: 'Skip', done: 'You’ve finished this game today.', error: 'Your result could not be saved. Try again.', missions: 'Missions', week: ['M', 'T', 'W', 'T', 'F', 'S', 'S'] },
};

export const dailyLoadError: Record<AppLanguage, string> = {
  gu: 'રમતની પ્રગતિ લોડ થઈ શકી નહીં.',
  hi: 'खेल की प्रगति लोड नहीं हो सकी।',
  en: 'Game progress could not be loaded.',
};

export function dailyQuestion(game: DailyGame, day: number, language: AppLanguage, age: AgeGroup): DailyQuestion {
  const copy = dailyCopy[language];
  const field = { gu: 'titleGu', hi: 'titleHi', en: 'titleEn' } as const;
  if (game === 'count') {
    const levels = countingBanks[language][age];
    const question = levels[questionIndex(day, levels.length)];
    const offset = questionIndex(day, question.options.length);
    return {
      prompt: question.audioText ?? question.prompt,
      visual: question.displayVisual,
      count: question.countTarget ?? 0,
      options: [...question.options.slice(offset), ...question.options.slice(0, offset)].map(({ id, label }) => ({ id, label })),
      answer: question.correctOptionId,
    };
  }
  if (game === 'picture') {
    const bank = GAME_QUESTIONS['picture-puzzle'][language];
    const index = questionIndex(day, 60);
    const offset = questionIndex(day, 4);
    if (index < bank.length) {
      const picture = bank[index];
      const options = Array.from({ length: 4 }, (_, i) => bank[(index + i - offset + bank.length) % bank.length])
        .map(item => ({ id: item.id, label: item.options[0].label.replace(item.displayVisual ?? '', '').trim() }));
      return { prompt: copy.picturePrompt, image: puzzleArt[picture.displayVisual as keyof typeof puzzleArt] ?? picture.displayImageSource, options, answer: picture.id };
    }
    if (index < 20) {
      const lesson = index - 10;
      const options = Array.from({ length: 4 }, (_, i) => (lesson + i - offset + lessonPictures.length) % lessonPictures.length)
        .map(i => ({ id: String(i + 11), label: dailyWord(lessonPictures[i][0], language) }));
      return { prompt: dailyWord(['ચિત્રમાં શું છે?', 'चित्र में क्या है?', 'What is in the picture?'], language),
        image: lessonPictures[lesson][1], options, answer: String(index + 1) };
    }
    const scene = index - 20;
    const storyIndex = scene % STORIES_DATA.length;
    const story = STORIES_DATA[storyIndex];
    const page = Math.floor(scene / STORIES_DATA.length);
    const options = Array.from({ length: 4 }, (_, i) => (storyIndex + i - offset + STORIES_DATA.length) % STORIES_DATA.length)
      .map(i => ({ id: String(i + 21), label: STORIES_DATA[i][field[language]] }));
    return { prompt: dailyWord(['આ ચિત્ર કઈ વાર્તાનું છે?', 'यह चित्र किस कहानी का है?', 'Which story is this picture from?'], language),
      image: page < 4 ? storyArt[story.id][page] : STORY_IMAGE_MAP[story.id].cover, options, answer: String(storyIndex + 21) };
  }
  if (game !== 'story') return newDailyQuestion(game, day, language, age);
  const story = STORIES_DATA[questionIndex(day, STORIES_DATA.length)];
  const art = storyArt[story.id];
  const length = age === '2-4' ? 3 : 4;
  const pages = Array.from({ length }, (_, i) => i + 1);
  const offset = questionIndex(day, length - 1) + 1;
  const options = [...pages.slice(offset), ...pages.slice(0, offset)].map(page => ({
    id: String(page),
    label: '',
    image: art[page - 1],
  }));
  const storyTitle = story[field[language]];
  return { prompt: `${copy.storyPrompt} ${storyTitle}`, storyTitle, options, answer: pages.join(','), sequence: true };
}

export function dailyAnswerKey(game: DailyGame, answer: string | null) {
  if (answer === null) return '';
  return game === 'picture' ? answer.split('-').at(-1) ?? '' : answer;
}

export function dailyQuestionSpeech(question: ReturnType<typeof dailyQuestion>, age: AgeGroup) {
  const choices = question.options.map(option => option.label.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').trim()).filter(Boolean);
  return age === '2-4' && choices.length ? [question.prompt, ...choices].join(' ') : question.prompt;
}
