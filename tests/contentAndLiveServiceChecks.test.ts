import fs from 'fs';
import path from 'path';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { reconcileRhymesWithBundled, RHYMES_DATA } from '../src/data/rhymesData';
import { mapBackendGameQuestion, apiService } from '../src/services/apiService';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

describe('Group 5: Content and live-service checks', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  test('5.1 reconcileRhymesWithBundled reconciles by stable ID without hiding Row Your Boat, Mota Hathi, Upar Pankha, or Bandar Mama', () => {
    const partialApiList = [
      {
        slug: 'twinkle',
        title: 'Twinkle API',
        category: 'en' as const,
        lyrics_english: 'Twinkle twinkle',
        is_active: true,
      },
      // Explicitly retired by backend
      {
        slug: 'lakdi-kathi',
        title: 'Lakdi Kathi',
        category: 'hi' as const,
        is_active: false,
      },
    ];

    const reconciled = reconcileRhymesWithBundled(partialApiList);
    const ids = reconciled.map((r) => r.id);
    expect(ids).toContain('twinkle');
    expect(ids).toContain('row-boat');
    expect(ids).toContain('mota-hathi');
    expect(ids).toContain('upar-pankha');
    expect(ids).toContain('bandar-mama');
    // Retired IDs stay excluded
    expect(ids).not.toContain('lakdi-kathi');
    expect(ids).not.toContain('chanda-mama');
  });

  test('5.1 fetchRhymes returns bundled rhymes cleanly when API fails', async () => {
    (global as any).fetch = jest.fn().mockRejectedValue(new Error('Offline'));
    const list = await apiService.fetchRhymes();
    const ids = list.map((r) => r.id);
    expect(ids.length).toBe(RHYMES_DATA.length);
    expect(ids).toContain('row-boat');
    expect(ids).toContain('mota-hathi');
    expect(ids).toContain('upar-pankha');
    expect(ids).toContain('bandar-mama');
  });

  test('5.2 rhymes.tsx tracks multiple unavailable rhyme IDs without inventing audio', () => {
    const rhymesSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'rhymes.tsx'), 'utf8');
    expect(rhymesSrc).toContain('unavailableRhymeIds');
    expect(rhymesSrc).toContain('!unavailableRhymeIds.includes(activeRhyme.id)');
    expect(rhymesSrc).toContain('startRecitation()');
  });

  test('5.3 mapBackendGameQuestion rejects blank correct_option_id rows and resolves trusted answers', () => {
    const malformed = mapBackendGameQuestion(
      {
        id: 1,
        stable_id: 'oo-bad-1',
        question_type: 'odd-one-out',
        question_text: 'Odd one out?',
        options: [
          { id: '1', label: 'Apple' },
          { id: '2', label: 'Ball' },
        ],
        correct_option_id: '',
        correct_answer: '',
      },
      'odd-one-out'
    );
    expect(malformed).toBeNull();

    const validByAnswerLabel = mapBackendGameQuestion(
      {
        id: 2,
        stable_id: 'oo-good-2',
        question_type: 'odd-one-out',
        question_text: 'Odd one out?',
        options: [
          { id: '1', label: 'Apple' },
          { id: '2', label: 'Ball' },
        ],
        correct_option_id: '',
        correct_answer: 'Ball',
      },
      'odd-one-out'
    );
    expect(validByAnswerLabel?.correctOptionId).toBe('2');
  });

  test('5.3 fetchGameQuestions falls back to bundled odd-one-out questions when API only returns malformed rows', async () => {
    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          id: 99,
          stable_id: 'oo-malformed',
          question_type: 'odd-one-out',
          question_text: 'Broken?',
          options: [
            { id: '1', label: 'A' },
            { id: '2', label: 'B' },
          ],
          correct_option_id: '',
          correct_answer: '',
        },
      ],
    });
    const questions = await apiService.fetchGameQuestions('odd-one-out', 'en');
    expect(questions.length).toBeGreaterThan(0);
    expect(questions.every((q) => q.id !== 'oo-malformed')).toBe(true);
    expect(questions.every((q) => q.options.some((o) => String(o.id) === String(q.correctOptionId)))).toBe(true);
  });
});

