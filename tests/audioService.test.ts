import { Platform } from 'react-native';
import * as localWebSpeech from '../src/services/localWebSpeech';
import { getLessonAudio, getLessonById } from '../src/data/lessons';
import { getPhonicsPrompt } from '../src/utils/phonicsData';
import {
  detectContentLanguage,
  normalizeSpeechText,
  gujaratiToDevanagari,
  GUJARATI_DIGIT_WORDS,
  HINDI_DIGIT_WORDS,
  selectBestFemaleVoice,
  selectBestVoice,
  getCalibratedPitch,
  audioService,
} from '../src/services/audioService';

describe('Multilingual Audio & Pronunciation Service Tests', () => {
  describe('Indic voice routing', () => {
    const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    const previousAudio = Object.getOwnPropertyDescriptor(globalThis, 'Audio');

    afterEach(async () => {
      audioService.stop();
      jest.restoreAllMocks();
      await audioService.setVoiceGender('female');
      if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
      else Reflect.deleteProperty(globalThis, 'window');
      if (previousAudio) Object.defineProperty(globalThis, 'Audio', previousAudio);
      else Reflect.deleteProperty(globalThis, 'Audio');
    });

    test('speaks Gujarati with the browser voice and never asks the server for audio', async () => {
      Object.defineProperty(globalThis, 'window', { configurable: true, value: { speechSynthesis: {} } });
      const createAudio = jest.fn();
      Object.defineProperty(globalThis, 'Audio', { configurable: true, value: createAudio });
      jest.spyOn(audioService, 'getAvailableWebVoices').mockReturnValue([
        { lang: 'hi-IN', name: 'Microsoft Swara Online' },
        { lang: 'en-US', name: 'Google English' },
      ] as SpeechSynthesisVoice[]);
      const synthesis = jest.spyOn(audioService, 'speakWebSynthesis').mockImplementation(() => {});
      await audioService.setVoiceGender('male');
      await audioService.speak('જ્ઞાની… ક્ષત્રિય', 'gu');

      expect(createAudio).not.toHaveBeenCalled();
      expect(synthesis.mock.calls[0]?.[0]).toBe('જ્ઞાની, ક્ષત્રિય');
      expect(synthesis.mock.calls[0]?.[1]).toBe('gu');
    });

    test.each([
      ['gu', 'કમળ — કમળનું ફૂલ', 'કમળ, કમળનું ફૂલ'],
      ['hi', 'कमल — कमल का फूल', 'कमल, कमल का फूल'],
    ] as const)('uses an enhanced %s voice without requiring a vendor name', async (lang, text, expected) => {
      Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
      const voice = { lang: lang + '_IN', name: 'Enhanced' } as SpeechSynthesisVoice;
      jest.spyOn(audioService, 'getAvailableWebVoices').mockReturnValue([
        { lang: 'en-IN', name: 'Google English' } as SpeechSynthesisVoice,
        { lang: lang + '-IN', name: 'Standard' } as SpeechSynthesisVoice,
        voice,
      ]);
      const synthesis = jest.spyOn(audioService, 'speakWebSynthesis').mockImplementation(() => {});
      await audioService.speak(text, lang);
      expect(synthesis.mock.calls[0]?.[0]).toBe(expected);
      expect(synthesis.mock.calls[0]?.[7]).toBe(voice);
    });

    test('uses a matching browser neural voice when available', async () => {
      Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
      const voice = { lang: 'hi-IN', name: 'Microsoft Swara Online (Natural)' } as SpeechSynthesisVoice;
      jest.spyOn(audioService, 'getAvailableWebVoices').mockReturnValue([voice]);
      const synthesis = jest.spyOn(audioService, 'speakWebSynthesis').mockImplementation(() => {});
      await audioService.speak('बच्चों का नया पाठ', 'hi');
      expect(synthesis.mock.calls[0]?.[0]).toBe('बच्चों का नया पाठ');
      expect(synthesis.mock.calls[0]?.[7]).toBe(voice);
    });

    test.each([['gu', 'કમળ'], ['hi', 'कमल']] as const)(
      'uses the matching %s system voice for a lesson word',
      async (lang, prompt) => {
        Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
        const createAudio = jest.fn();
        Object.defineProperty(globalThis, 'Audio', { configurable: true, value: createAudio });
        const voice = { lang: `${lang}-IN`, name: lang === 'gu' ? 'Microsoft Niranjan Online' : 'Microsoft Madhur Online' } as SpeechSynthesisVoice;
        jest.spyOn(audioService, 'getAvailableWebVoices').mockReturnValue([voice]);
        const synthesize = jest.spyOn(audioService, 'speakWebSynthesis').mockImplementation(() => {});
        await audioService.setVoiceGender('male');
        await audioService.speak(prompt + '!', lang);
        expect(createAudio).not.toHaveBeenCalled();
        expect(synthesize.mock.calls[0]?.[0]).toBe(prompt + '!');
        expect(synthesize.mock.calls[0]?.[7]).toBe(voice);
      },
    );

    test.each([
      ['gu', 'gu-bk-ki', 'કિ'],
      ['hi', 'hi-vyan-ka', 'क'],
    ] as const)('keeps the %s syllable and full teaching prompt in their original script', (lang, lessonId, symbol) => {
      const lesson = getLessonById(lessonId);
      expect(lesson).toBeDefined();
      const speech = getLessonAudio(lesson!, lang);
      expect(speech.lang).toBe(lang);
      expect(normalizeSpeechText(speech.text, speech.lang)).toContain(symbol);
      const sound = getPhonicsPrompt(symbol, lang === 'gu' ? 'hi' : 'gu');
      expect(sound?.text).toBe(symbol);
      expect(detectContentLanguage(sound!.text, lang === 'gu' ? 'hi' : 'gu')).toBe(lang);
    });

    test.each([
      ['hi', 'बच्चों का नया पाठ', [{ lang: 'hi-IN', name: 'Microsoft Kalpana' }]],
      ['hi', 'बच्चों का नया पाठ', []],
      ['gu', 'બાળકોનો નવો પાઠ', []],
    ] as const)('plays local %s audio when browser voices are missing or legacy', async (lang, prompt, legacyVoices) => {
      const speak = jest.fn();
      const browserSpeech = {
        getVoices: () => [{ lang: 'en-US', name: 'Google English' }, ...legacyVoices],
        cancel: jest.fn(),
        speak,
      };
      Object.defineProperty(globalThis, 'window', { configurable: true, value: { speechSynthesis: browserSpeech } });
      const player = { play: jest.fn().mockResolvedValue(undefined), onended: () => {} };
      const createAudio = jest.fn().mockReturnValue(player);
      Object.defineProperty(globalThis, 'Audio', { configurable: true, value: createAudio });
      const synthesize = jest.spyOn(localWebSpeech, 'synthesizeLocalWebSpeech')
        .mockResolvedValue(new Blob(['audio'], { type: 'audio/wav' }));
      const done = jest.fn();

      await audioService.speak(prompt, lang, true, done);

      expect(synthesize).toHaveBeenCalledWith(prompt, lang, 'female', expect.any(Number), expect.any(AbortSignal));
      expect(speak).not.toHaveBeenCalled();
      expect(createAudio).toHaveBeenCalledWith(expect.stringMatching(/^blob:/));
      expect(player.play).toHaveBeenCalledTimes(1);
      player.onended();
      expect(done).toHaveBeenCalledTimes(1);
    });

    test.each(['android', 'ios'] as const)('routes dynamic Indic speech through audio playback on %s', async (platform) => {
      const previousPlatform = Platform.OS;
      Platform.OS = platform;
      try {
        await audioService.setVoiceGender('male');
        const playback = jest.spyOn(audioService, 'speakNativeAudio').mockResolvedValue(undefined);
        await audioService.speak('બાળકોનું નવું પાઠ્યપુસ્તક', 'gu');
        expect(playback).toHaveBeenCalledWith('બાળકોનું નવું પાઠ્યપુસ્તક', 'gu', expect.any(Number), undefined);
      } finally {
        Platform.OS = previousPlatform;
      }
    });
  });

  describe('1. detectContentLanguage', () => {
    test('Correctly identifies Gujarati script', () => {
      expect(detectContentLanguage('ક')).toBe('gu');
      expect(detectContentLanguage('સિંહ')).toBe('gu');
      expect(detectContentLanguage('શાબાશ, ખૂબ સરસ!')).toBe('gu');
      expect(detectContentLanguage('૧ ૨ ૩')).toBe('gu');
      expect(detectContentLanguage('સિંહ (Lion)', 'en')).toBe('gu');
    });

    test('Correctly identifies Devanagari / Hindi script', () => {
      expect(detectContentLanguage('क')).toBe('hi');
      expect(detectContentLanguage('शेर')).toBe('hi');
      expect(detectContentLanguage('बहुत बढ़िया!')).toBe('hi');
      expect(detectContentLanguage('१ २ ३')).toBe('hi');
      expect(detectContentLanguage('शेर (Lion)', 'en')).toBe('hi');
    });

    test('Correctly identifies Latin / English script', () => {
      expect(detectContentLanguage('A')).toBe('en');
      expect(detectContentLanguage('Apple')).toBe('en');
      expect(detectContentLanguage('Well done, superstar!')).toBe('en');
      expect(detectContentLanguage('1 2 3')).toBe('en');
    });

    test('keeps math with a Latin multiplication sign in the selected Indic language', () => {
      expect(detectContentLanguage('2 x 3 = 6', 'hi')).toBe('hi');
      expect(normalizeSpeechText('2 x 3 = 6', 'hi')).toBe('दो गुणा तीन बराबर छह');
      expect(normalizeSpeechText('૨×૩=૬', 'gu')).toBe('બે ગુણ્યા ત્રણ બરાબર છ');
      expect(normalizeSpeechText('૫ > ૩', 'gu')).toBe('પાંચ એ ત્રણ કરતાં મોટું છે');
      expect(normalizeSpeechText('०५%', 'hi')).toBe('शून्य पाँच प्रतिशत');
    });

    test('Falls back to preferred language when script is ambiguous', () => {
      expect(detectContentLanguage('', 'gu')).toBe('gu');
      expect(detectContentLanguage('!?', 'hi')).toBe('hi');
    });

    test('Strictly honors user preferred language when compound/multilingual text contains matching script', () => {
      expect(detectContentLanguage('Apple • સફરજન • सेब', 'hi')).toBe('hi');
      expect(detectContentLanguage('Apple • સફરજન • सेब', 'en')).toBe('en');
      expect(detectContentLanguage('Apple • સફરજન • सेब', 'gu')).toBe('gu');
      expect(detectContentLanguage('Cat • બિલાડી', 'en')).toBe('en');
      expect(detectContentLanguage('Cat • બિલાડી', 'gu')).toBe('gu');
    });
  });

  describe('2. normalizeSpeechText', () => {
    test('Replaces multi-dot ellipsis with natural pauses (commas) without "dot dot dot"', () => {
      const normalized = normalizeSpeechText('Ready... Set... Go!', 'en');
      expect(normalized).toBe('Ready, Set, Go!');
    });

    test('Strips phonetic slashes for alphabet sounds', () => {
      expect(normalizeSpeechText('/k/', 'en')).toBe('k');
      expect(normalizeSpeechText('/b/', 'en')).toBe('b');
    });

    test('Removes parenthetical English annotations from Gujarati text', () => {
      const normalized = normalizeSpeechText('સિંહ (Lion)', 'gu');
      expect(normalized).toBe('સિંહ');
    });

    test('Removes parenthetical English annotations from Hindi text', () => {
      const normalized = normalizeSpeechText('शेर (Lion)', 'hi');
      expect(normalized).toBe('शेर');
    });

    test('Converts Gujarati digits to authentic spoken words', () => {
      expect(normalizeSpeechText('૧', 'gu')).toBe(GUJARATI_DIGIT_WORDS['૧']);
      expect(normalizeSpeechText('5', 'gu')).toBe(GUJARATI_DIGIT_WORDS['5']);
      expect(normalizeSpeechText('૧, ૨, ૩', 'gu')).toBe('એક, બે, ત્રણ');
      expect(normalizeSpeechText('વર્ગ ૧-૨', 'gu')).toBe('વર્ગ એક-બે');
      expect(normalizeSpeechText('લેવલ ૫!', 'gu')).toBe('લેવલ પાંચ!');
    });

    test('Converts Hindi digits to authentic spoken words', () => {
      expect(normalizeSpeechText('१', 'hi')).toBe(HINDI_DIGIT_WORDS['१']);
      expect(normalizeSpeechText('5', 'hi')).toBe(HINDI_DIGIT_WORDS['5']);
      expect(normalizeSpeechText('१, २, ३', 'hi')).toBe('एक, दो, तीन');
      expect(normalizeSpeechText('कक्षा १-२', 'hi')).toBe('कक्षा एक-दो');
      expect(normalizeSpeechText('लेवल ५!', 'hi')).toBe('लेवल पाँच!');
    });

    test('Preserves full multi-word sentences ending in genitive particles without truncating', () => {
      expect(normalizeSpeechText('ગુજરાત રાજ્યના લોકો', 'gu')).toBe('ગુજરાત રાજ્યના લોકો');
      expect(normalizeSpeechText('ભારત દેશના બાળકો', 'gu')).toBe('ભારત દેશના બાળકો');
      expect(normalizeSpeechText('भारत की राजधानी', 'hi')).toBe('भारत की राजधानी');
      expect(normalizeSpeechText('जंगल का राजा', 'hi')).toBe('जंगल का राजा');
    });

    test('Preserves authentic traditional alphabet letter prompts (e.g. ક કમળ નો ક / अ अनार का अ)', () => {
      expect(normalizeSpeechText('ક ... કમળ નો ક', 'gu')).toBe('ક, કમળ નો ક');
      expect(normalizeSpeechText('એ ... એરણ નો એ', 'gu')).toBe('એ, એરણ નો એ');
      expect(normalizeSpeechText('અ ... અનાનસ નો અ', 'gu')).toBe('અ, અનાનસ નો અ');
      expect(normalizeSpeechText('अ ... अनार का अ', 'hi')).toBe('अ, अनार का अ');
    });

    test('Normalizes English loanword પેટર્ન to open vowel પૅટર્ન in Gujarati', () => {
      expect(normalizeSpeechText('રંગ પેટર્ન', 'gu')).toBe('રંગ પૅટર્ન');
    });

    test('Phonetically normalizes ગણપતિ to prevent clipped Ganpat pronunciation in TTS', () => {
      expect(normalizeSpeechText('ગ ... ગણપતિ નો ગ', 'gu')).toBe('ગ, ગણપતિ નો ગ');
      expect(normalizeSpeechText('गणपति', 'hi')).toBe('गणपति');
    });

    test('Phonetically normalizes યજ્ઞ and જ્ઞ to authentic Gujarati Gna pronunciation', () => {
      expect(normalizeSpeechText('ય ... યજ્ઞ નો ય', 'gu')).toBe('ય, યજ્ઞ નો ય');
      expect(normalizeSpeechText('જ્ઞ… ક્ષ, ત્ર, શ્ર, હંસ', 'gu')).toBe('જ્ઞ, ક્ષ, ત્ર, શ્ર, હંસ');
      expect(normalizeSpeechText('ज्ञ… क्ष, त्र, श्र, चाँद', 'hi')).toBe('ज्ञ, क्ष, त्र, श्र, चाँद');
      expect(normalizeSpeechText('क्\u200Dष 👩\u200D🏫', 'hi')).toBe('क्\u200Dष');
    });

    test('Speaks grouped numbers and decimals as a single value', () => {
      expect(normalizeSpeechText('૧,૦૦,૦૦૦', 'gu')).toBe('એક લાખ');
      expect(normalizeSpeechText('३.१४।', 'hi')).toBe('तीन दशमलव एक चार।');
    });

    test('Strips emojis, pictographs and symbols so TTS never reads out redundant emoji names', () => {
      expect(normalizeSpeechText('शाबाश! सेब 🍎 बिल्कुल सही जवाब है!', 'hi')).toBe('शाबाश! सेब बिल्कुल सही जवाब है!');
      expect(normalizeSpeechText('शाबाश! बंदर 🐵 बिल्कुल सही जवाब है!', 'hi')).toBe('शाबाश! बंदर बिल्कुल सही जवाब है!');
      expect(normalizeSpeechText('શાબાश! સફરજન 🍎 એકદમ સાચો જવાબ છે!', 'gu')).toBe('શાબાश! સફરજન એકદમ સાચો જવાબ છે!');
      expect(normalizeSpeechText('Super! Apple 🍎 That is right! 🌟 🎉', 'en')).toBe('Super! Apple That is right!');
    });

    test('Converts math expressions (+, -, ×, ÷, =) and 0-100 numbers into spoken words cleanly', () => {
      expect(normalizeSpeechText('૧૦ - ૪ બરાબર કેટલા થાય?', 'gu')).toBe('દસ ઓછા ચાર બરાબર કેટલા થાય?');
      expect(normalizeSpeechText('૨૦ - ૫ બરાબર કેટલા થાય?', 'gu')).toBe('વીસ ઓછા પાંચ બરાબર કેટલા થાય?');
      expect(normalizeSpeechText('૫ + ૫ બરાબર કેટલા થાય?', 'gu')).toBe('પાંચ વત્તા પાંચ બરાબર કેટલા થાય?');
      expect(normalizeSpeechText('અંક "૧૯" પછી કયો અંક આવે?', 'gu')).toBe('અંક "ઓગણીસ" પછી કયો અંક આવે?');
      expect(normalizeSpeechText('१० - ४ बराबर कितना होता है?', 'hi')).toBe('दस घटा चार बराबर कितना होता है?');
      expect(normalizeSpeechText('What is 10 - 4?', 'en')).toBe('What is 10 minus 4?');
      // Hyphenated letter/range tokens without spaces stay untouched
      expect(normalizeSpeechText('અંગ્રેજી એબીસીડી (A-Z) નો છેલ્લો અક્ષર કયો છે?', 'gu')).toBe(
        'અંગ્રેજી એબીસીડી નો છેલ્લો અક્ષર કયો છે?'
      );
    });
  });

  describe('3. gujaratiToDevanagari script conversion', () => {
    test('Transliterates Gujarati vowels to Devanagari accurately', () => {
      expect(gujaratiToDevanagari('અ')).toBe('अ');
      expect(gujaratiToDevanagari('આ')).toBe('आ');
      expect(gujaratiToDevanagari('ઇ')).toBe('इ');
      expect(gujaratiToDevanagari('ઈ')).toBe('ई');
      expect(gujaratiToDevanagari('ઉ')).toBe('उ');
      expect(gujaratiToDevanagari('ઊ')).toBe('ऊ');
    });

    test('Transliterates Gujarati consonants to Devanagari accurately', () => {
      expect(gujaratiToDevanagari('ક')).toBe('क');
      expect(gujaratiToDevanagari('ખ')).toBe('ख');
      expect(gujaratiToDevanagari('ગ')).toBe('ग');
      expect(gujaratiToDevanagari('ઘ')).toBe('घ');
    });

    test('Preserves conjuncts, retroflex consonants and vowel signs', () => {
      expect(gujaratiToDevanagari('જ્ઞ ક્ષ ત્ર શ્ર')).toBe('ज्ञ क्ष त्र श्र');
      expect(gujaratiToDevanagari('ફળ')).toBe('फळ');
      expect(gujaratiToDevanagari('રંગ પેટર્ન')).toContain('पॅटर्न');
    });

    test('Transliterates full words and sentences correctly', () => {
      expect(gujaratiToDevanagari('સિંહ')).toBe('सिंह');
      expect(gujaratiToDevanagari('કમળ')).toBe('कमळ');
    });
  });

  describe('4. audioService.getLanguageLocale', () => {
    test('Maps app languages to official BCP-47 locales', () => {
      expect(audioService.getLanguageLocale('en')).toBe('en-US');
      expect(audioService.getLanguageLocale('gu')).toBe('gu-IN');
      expect(audioService.getLanguageLocale('hi')).toBe('hi-IN');
    });
  });

  describe('5. audioService.speak execution', () => {
    test.each([false, true])('Android clears stalled speech and accepts the next playback (started: %s)', async (started) => {
      const Speech = require('expo-speech');
      const previousPlatform = Platform.OS;
      const voices = jest.spyOn(audioService, 'loadNativeVoices').mockResolvedValue([]);
      const done = jest.fn();
      const nextDone = jest.fn();

      jest.useFakeTimers();
      Object.assign(Platform, { OS: 'android' });
      Speech.speak.mockClear();
      try {
        await audioService.speak('Apple', 'en', done);
        const stalled = Speech.speak.mock.calls[0][1];
        if (started) stalled.onStart();
        jest.advanceTimersByTime(started ? 15000 : 5000);
        expect(done).toHaveBeenCalledTimes(1);

        await audioService.speak('Banana', 'en', nextDone);
        const next = Speech.speak.mock.calls[1][1];
        stalled.onDone();
        next.onStart();
        next.onDone();
        jest.advanceTimersByTime(15000);
        expect(done).toHaveBeenCalledTimes(1);
        expect(nextDone).toHaveBeenCalledTimes(1);
      } finally {
        await audioService.stop();
        jest.useRealTimers();
        Object.assign(Platform, { OS: previousPlatform });
        voices.mockRestore();
      }
    });

    test('Android audioService.stop cancels pending watchdog without firing stale timeout', async () => {
      const Speech = require('expo-speech');
      const { ensureNativeAudioMode } = require('../src/services/audioService');
      const previousPlatform = Platform.OS;
      const voices = jest.spyOn(audioService, 'loadNativeVoices').mockResolvedValue([]);
      const done = jest.fn();

      jest.useFakeTimers();
      Object.assign(Platform, { OS: 'android' });
      Speech.speak.mockClear();
      try {
        await ensureNativeAudioMode(true);
        await audioService.speak('Cat', 'en', done);
        await audioService.stop();
        jest.advanceTimersByTime(20000);
        // stop() cancels the watchdog timer so neither stop nor a stale timeout fires done
        expect(done).toHaveBeenCalledTimes(0);
      } finally {
        jest.useRealTimers();
        Object.assign(Platform, { OS: previousPlatform });
        voices.mockRestore();
      }
    });

    test('Calls Speech.speak for Gujarati content without self-cancelling', async () => {
      const Speech = require('expo-speech');
      Speech.speak.mockClear();
      const voices = jest.spyOn(audioService, 'loadNativeVoices').mockResolvedValue([
        { identifier: 'gu', language: 'gu-IN', name: 'Gujarati', quality: 'Default' },
      ] as Awaited<ReturnType<typeof audioService.loadNativeVoices>>);
      try {
        await audioService.speak('અનાનસ', 'gu');
        expect(Speech.speak).toHaveBeenCalledTimes(1);
        expect(Speech.speak).toHaveBeenCalledWith('અનાનસ', expect.objectContaining({
          language: 'gu-IN',
          voice: 'gu',
        }));
      } finally {
        voices.mockRestore();
      }
    });

    test('Android skips an explicit voice if its TTS engine loses the voice list', async () => {
      const Speech = require('expo-speech');
      const previousPlatform = Platform.OS;
      const loadedVoices = jest.spyOn(audioService, 'loadNativeVoices').mockResolvedValue([
        { identifier: 'gu', language: 'gu-IN', name: 'Gujarati', quality: 'Default' },
      ] as Awaited<ReturnType<typeof audioService.loadNativeVoices>>);
      const done = jest.fn();
      Object.assign(Platform, { OS: 'android' });
      Speech.speak.mockClear();
      Speech.getAvailableVoicesAsync.mockResolvedValueOnce([]);
      try {
        await audioService.speak('અનાનસ', 'gu', done);
        await Promise.resolve();
        await Promise.resolve();
        expect(Speech.speak).not.toHaveBeenCalled();
        expect(done).toHaveBeenCalledTimes(1);
      } finally {
        await audioService.stop();
        Object.assign(Platform, { OS: previousPlatform });
        loadedVoices.mockRestore();
      }
    });

    test('Does not call Speech.speak when enabled is false (user muted)', async () => {
      const Speech = require('expo-speech');
      Speech.speak.mockClear();

      await audioService.speak('Apple', 'en', false);
      expect(Speech.speak).not.toHaveBeenCalled();
    });
  });

  describe('6. soundEffects master toggle and mute controls', () => {
    test('Respects soundEnabled toggle and halts audio playback', async () => {
      const { soundEffects } = require('../src/services/soundEffects');

      soundEffects.setSoundEnabled(false);
      expect(soundEffects.isSoundEnabled()).toBe(false);

      const animalResult = await soundEffects.playAnimalSound('lion');
      expect(animalResult).toBe(false);

      // Re-enabling sound
      soundEffects.setSoundEnabled(true);
      expect(soundEffects.isSoundEnabled()).toBe(true);
    });
  });

  describe('7. audioService pre-buffering and multi-language celebration praise', () => {
    test('prewarmEngine executes without throwing', () => {
      expect(() => audioService.prewarmEngine()).not.toThrow();
    });

    test('preloadSpeech normalizes upcoming text in advance', () => {
      expect(() => audioService.preloadSpeech('સફરજન', 'gu')).not.toThrow();
      expect(() => audioService.preloadSpeech('आम', 'hi')).not.toThrow();
      expect(() => audioService.preloadSpeech('Butterfly', 'en')).not.toThrow();
    });

    test('speakCelebration speaks joyful phrases in Gujarati, Hindi, and English', async () => {
      const speak = jest.spyOn(audioService, 'speak').mockResolvedValue(undefined);
      try {
        for (const lang of ['gu', 'hi', 'en'] as const) {
          await audioService.speakCelebration(lang);
          expect(speak).toHaveBeenLastCalledWith(expect.any(String), lang);
        }
      } finally {
        speak.mockRestore();
      }
    });
  });

  describe('8. selectBestFemaleVoice intelligent ranking', () => {
    const mockVoices = [
      { name: 'Microsoft David Desktop - English (United States)', lang: 'en-US' },
      { name: 'Microsoft Zira Desktop - English (United States)', lang: 'en-US' },
      { name: 'Microsoft Kalpana - Hindi (India)', lang: 'hi-IN' },
      { name: 'Microsoft Hemant - Hindi (India)', lang: 'hi-IN' },
      { name: 'Microsoft Swara Online (Natural) - Hindi (India)', lang: 'hi-IN' },
      { name: 'Microsoft Madhur Online (Natural) - Hindi (India)', lang: 'hi-IN' },
      { name: 'Microsoft Dhwani Online (Natural) - Gujarati (India)', lang: 'gu-IN' },
      { name: 'Microsoft Niranjan Online (Natural) - Gujarati (India)', lang: 'gu-IN' },
      { name: 'Google हिन्दी', lang: 'hi-IN' },
      { name: 'Google US English', lang: 'en-US' },
    ];

    test('Prioritizes Microsoft Dhwani (Natural Gujarati female voice) for Gujarati', () => {
      const selected = selectBestFemaleVoice(mockVoices, 'gu');
      expect(selected?.name).toBe('Microsoft Dhwani Online (Natural) - Gujarati (India)');
    });

    test('Leaves Gujarati synthesis to the backend when no Gujarati voice is installed', () => {
      const withoutDhwani = mockVoices.filter((v) => !v.name.includes('Dhwani') && !v.name.includes('Niranjan'));
      const selected = selectBestFemaleVoice(withoutDhwani, 'gu');
      expect(selected).toBeNull();
    });

    test('Prioritizes Microsoft Swara (Natural female voice) for Hindi over Kalpana and Madhur', () => {
      const selected = selectBestFemaleVoice(mockVoices, 'hi');
      expect(selected?.name).toBe('Microsoft Swara Online (Natural) - Hindi (India)');
    });

    test('Prioritizes high quality female voice for English over male desktop voice', () => {
      const selected = selectBestFemaleVoice(mockVoices, 'en');
      expect(selected?.name).toBe('Google US English');
    });

    test('Prioritizes Indian English (en-IN) over US/UK English for Indian children', () => {
      const englishVoices = [
        { name: 'Google US English', lang: 'en-US' },
        { name: 'Google UK English Female', lang: 'en-GB' },
        { name: 'Microsoft Neerja Online (Natural) - English (India)', lang: 'en-IN' },
      ];
      expect(selectBestFemaleVoice(englishVoices, 'en')?.name).toBe(
        'Microsoft Neerja Online (Natural) - English (India)'
      );
      const withoutIndian = englishVoices.filter((v) => v.lang !== 'en-IN');
      expect(selectBestFemaleVoice(withoutIndian, 'en')?.name).toBe('Google US English');
    });

    test('Uses slower child-friendly English cadence (0.86x at normal 1.0x setting)', () => {
      expect(audioService.getEffectiveSpeechRate('en', 1.0)).toBe(0.86);
      expect(audioService.getEffectiveSpeechRate('en', 0.8)).toBe(0.72);
      expect(audioService.getEffectiveSpeechRate('en', 1.18)).toBe(1.01);
    });

    test('Keeps the requested language when the only matching Android voice is male', () => {
      const androidVoices = [
        { name: 'gu-in-x-gub-local', lang: 'gu-IN' }, // Android Gujarati Male (Voice B)
        { name: 'gu-in-x-gud-local', lang: 'gu-IN' }, // Android Gujarati Male (Voice D)
        { name: 'hi-in-x-hib-local', lang: 'hi-IN' }, // Android Hindi Male (Voice B)
        { name: 'hi-in-x-hia-local', lang: 'hi-IN' }, // Android Hindi Female (Voice A)
      ];
      const selected = selectBestFemaleVoice(androidVoices, 'gu');
      expect(selected?.name).toBe('gu-in-x-gub-local');
    });

    test('Picks Android female Gujarati voice when installed on device', () => {
      const androidVoices = [
        { name: 'gu-in-x-gub-local', lang: 'gu-IN' }, // Male
        { name: 'gu-in-x-gua-local', lang: 'gu-IN' }, // Female
        { name: 'hi-in-x-hia-local', lang: 'hi-IN' },
      ];
      const selected = selectBestFemaleVoice(androidVoices, 'gu');
      expect(selected?.name).toBe('gu-in-x-gua-local');
    });
  });

  describe('9. selectBestVoice multi-gender voice selection & settings', () => {
    const mockVoices = [
      { name: 'Microsoft David Desktop - English (United States)', lang: 'en-US' },
      { name: 'Microsoft Zira Desktop - English (United States)', lang: 'en-US' },
      { name: 'Microsoft Kalpana - Hindi (India)', lang: 'hi-IN' },
      { name: 'Microsoft Hemant - Hindi (India)', lang: 'hi-IN' },
      { name: 'Microsoft Swara Online (Natural) - Hindi (India)', lang: 'hi-IN' },
      { name: 'Microsoft Madhur Online (Natural) - Hindi (India)', lang: 'hi-IN' },
      { name: 'Microsoft Dhwani Online (Natural) - Gujarati (India)', lang: 'gu-IN' },
      { name: 'Microsoft Niranjan Online (Natural) - Gujarati (India)', lang: 'gu-IN' },
      { name: 'Google हिन्दी', lang: 'hi-IN' },
      { name: 'Google US English', lang: 'en-US' },
    ];

    test('Prioritizes Microsoft Niranjan (Natural Gujarati male voice) when male voice requested for Gujarati', () => {
      const selected = selectBestVoice(mockVoices, 'gu', 'male');
      expect(selected?.name).toBe('Microsoft Niranjan Online (Natural) - Gujarati (India)');
    });

    test('Requires a Gujarati voice for Gujarati speech', () => {
      const withoutGujarati = mockVoices.filter((v) => !v.lang.startsWith('gu'));
      const selected = selectBestVoice(withoutGujarati, 'gu', 'male');
      expect(selected).toBeNull();
    });

    test('Ensures Indian voice like Google Hindi is chosen over English voices even when male is requested', () => {
      const onlyChromeVoices = [
        { name: 'Microsoft David Desktop - English (United States)', lang: 'en-US' },
        { name: 'Microsoft Zira Desktop - English (United States)', lang: 'en-US' },
        { name: 'Google US English', lang: 'en-US' },
        { name: 'Google हिन्दी', lang: 'hi-IN' },
      ];
      const selected = selectBestVoice(onlyChromeVoices, 'hi', 'male');
      expect(selected?.name).toBe('Google हिन्दी');
    });

    test('Allows changing and reading voice gender in audioService', async () => {
      await audioService.setVoiceGender('male');
      expect(audioService.getVoiceGender()).toBe('male');

      await audioService.setVoiceGender('female');
      expect(audioService.getVoiceGender()).toBe('female');

      await audioService.setVoiceGender('child');
      expect(audioService.getVoiceGender()).toBe('child');
    });

    test('Allows changing, reading, and clamping voice rate in audioService', async () => {
      // Default rate should be energetic (1.18)
      expect(audioService.getVoiceRate()).toBeGreaterThanOrEqual(1.0);

      await audioService.setVoiceRate(1.0);
      expect(audioService.getVoiceRate()).toBe(1.0);

      await audioService.setVoiceRate(1.18);
      expect(audioService.getVoiceRate()).toBe(1.18);

      await audioService.setVoiceRate(1.30);
      expect(audioService.getVoiceRate()).toBe(1.30);

      // Clamps within [0.8, 1.5]
      await audioService.setVoiceRate(0.2);
      expect(audioService.getVoiceRate()).toBe(0.8);

      await audioService.setVoiceRate(2.5);
      expect(audioService.getVoiceRate()).toBe(1.5);
    });

    test('Allows changing, reading, and clamping voice pitch in audioService', async () => {
      // Default pitch should be elevated / cheerful (1.20)
      expect(audioService.getVoicePitch()).toBeGreaterThanOrEqual(1.1);

      await audioService.setVoicePitch(1.0);
      expect(audioService.getVoicePitch()).toBe(1.0);

      await audioService.setVoicePitch(1.20);
      expect(audioService.getVoicePitch()).toBe(1.20);

      await audioService.setVoicePitch(1.35);
      expect(audioService.getVoicePitch()).toBe(1.35);

      // Clamps within [0.8, 1.6]
      await audioService.setVoicePitch(0.3);
      expect(audioService.getVoicePitch()).toBe(0.8);

      await audioService.setVoicePitch(2.4);
      expect(audioService.getVoicePitch()).toBe(1.6);
    });

    test('getCalibratedPitch strictly preserves natural resonance without distortion', () => {
      // Natural baseline
      expect(getCalibratedPitch('female', 1.0)).toBe(1.00);
      expect(getCalibratedPitch('male', 1.0, true)).toBe(0.95);
      expect(getCalibratedPitch('male', 1.0, false)).toBe(0.74);
      expect(getCalibratedPitch('child', 1.0)).toBe(1.05);
    });
  });
});
