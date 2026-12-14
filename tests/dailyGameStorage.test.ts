import AsyncStorage from '@react-native-async-storage/async-storage';
import { readDailyResults, saveDailyResult, redeemDailyLeaveCard } from '../src/services/dailyGameStorage';
import { dailyClock } from '../src/utils/dailyGames';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const monday = Date.parse('2026-12-14T08:00:00Z');

beforeEach(async () => {
  jest.spyOn(Date, 'now').mockReturnValue(monday);
  await AsyncStorage.clear();
});

afterEach(() => jest.restoreAllMocks());

test('concurrent attempts only save once, including a zero-star result', async () => {
  const { day } = dailyClock();
  const results = await Promise.all([
    saveDailyResult('parent:1', day, 'count', 0),
    saveDailyResult('parent:1', day, 'count', 3),
  ]);
  expect(results).toEqual([true, false]);
  expect(await readDailyResults('parent:1')).toEqual({ [day]: { count: 0 } });
  expect(await readDailyResults('parent:2')).toEqual({});
});

test('the daily lock renews at IST midnight without overwriting yesterday', async () => {
  const { day } = dailyClock();
  await saveDailyResult('guest:1', day, 'story', 3);
  jest.mocked(Date.now).mockReturnValue(monday + 86_400_000);
  await expect(saveDailyResult('guest:1', day, 'picture', 3)).resolves.toBe(false);
  await expect(saveDailyResult('guest:1', day + 1, 'story', 2)).resolves.toBe(true);
  expect(await readDailyResults('guest:1')).toEqual({ [day]: { story: 3 }, [day + 1]: { story: 2 } });
});

test('one leave card per child is saved for a missed day that week', async () => {
  const { day } = dailyClock();
  await saveDailyResult('guest:1', day, 'count', 2);
  jest.mocked(Date.now).mockReturnValue(monday + 2 * 86_400_000);
  await expect(redeemDailyLeaveCard('guest:1', day + 2)).resolves.toEqual([day + 1]);
  await expect(redeemDailyLeaveCard('guest:1', day + 2)).resolves.toBeUndefined();
});

test('an attempt reading progress across IST midnight cannot save the old result', async () => {
  const { day } = dailyClock();
  jest.mocked(AsyncStorage.getItem).mockImplementationOnce(async () => {
    jest.mocked(Date.now).mockReturnValue(monday + 86_400_000);
    return null;
  });
  await expect(saveDailyResult('guest:1', day, 'count', 3)).resolves.toBe(false);
  expect(await readDailyResults('guest:1')).toEqual({});
});

test('a failed write leaves the game open and a retry can save the result', async () => {
  const { day } = dailyClock();
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('Storage unavailable'));
  await expect(saveDailyResult('guest:1', day, 'count', 3)).rejects.toThrow('Storage unavailable');
  expect(await readDailyResults('guest:1')).toEqual({});
  await expect(saveDailyResult('guest:1', day, 'count', 3)).resolves.toBe(true);
});
