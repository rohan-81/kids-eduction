const mockPrefsStorage: Record<string, string> = {};

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockPrefsStorage[key] ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      mockPrefsStorage[key] = value;
    }),
    removeItem: jest.fn(async (key: string) => {
      delete mockPrefsStorage[key];
    }),
    clear: jest.fn(async () => {
      Object.keys(mockPrefsStorage).forEach((k) => delete mockPrefsStorage[k]);
    }),
  },
}));

import fs from 'fs';
import path from 'path';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_PREFERENCES, storageService } from '../src/services/storageService';

const readNormalized = (rel: string) =>
  fs.readFileSync(path.join(__dirname, '..', rel), 'utf8').replace(/\r\n/g, '\n');

describe('Default English language and blurred spotlight language tutorial', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  test('app defaults to English and tracks hasSeenLanguageTutorial cleanly', async () => {
    expect(DEFAULT_PREFERENCES.language).toBe('en');
    expect(DEFAULT_PREFERENCES.hasSeenLanguageTutorial).toBe(false);

    const initial = await storageService.getPreferences();
    expect(initial.language).toBe('en');
    expect(initial.hasSeenLanguageTutorial).toBe(false);

    const afterTutorial = await storageService.savePreferences({ hasSeenLanguageTutorial: true });
    expect(afterTutorial.hasSeenLanguageTutorial).toBe(true);
    expect(afterTutorial.language).toBe('en');
  });

  test('HomeHeader exposes non-collapsible language button ref and Home renders spotlight tutorial', () => {
    const headerSrc = readNormalized('src/components/home/HomeHeader.tsx');
    expect(headerSrc).toContain('langBtnRef?: React.RefObject<ComponentRef<typeof View> | null>');
    expect(headerSrc).toContain('<View ref={langBtnRef} collapsable={false}>');

    const homeSrc = readNormalized('app/home.tsx');
    expect(homeSrc).toContain('<LanguageSpotlightTutorial');
    expect(homeSrc).toContain('langBtnRef.current?.measureInWindow');
    expect(homeSrc).toContain('markLanguageTutorialSeen');
    expect(homeSrc).toContain("language === 'en' ? 'gu' : language === 'gu' ? 'hi' : 'en'");

    const tutorialSrc = readNormalized('src/components/home/LanguageSpotlightTutorial.tsx');
    expect(tutorialSrc).toContain('id="langSpotMask"');
    expect(tutorialSrc).toContain("backdropFilter: 'blur(6px)'");
    expect(tutorialSrc).toContain('handleSpotlightTap');
    expect(tutorialSrc).toContain('LANG_OPTIONS');
  });
});
