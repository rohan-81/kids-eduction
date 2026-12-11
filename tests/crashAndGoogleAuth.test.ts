const mockStorage = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key: string) => mockStorage.get(key) ?? null),
  setItem: jest.fn(async (key: string, val: string) => {
    mockStorage.set(key, val);
  }),
  removeItem: jest.fn(async (key: string) => {
    mockStorage.delete(key);
  }),
  clear: jest.fn(async () => {
    mockStorage.clear();
  }),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  crashReportingService,
  parseSentryDsn,
  scrubSensitiveText,
} from '../src/services/crashReportingService';
import { authService } from '../src/services/authService';

describe('crashReportingService', () => {
  const originalEnv = process.env.EXPO_PUBLIC_SENTRY_DSN;
  const originalFetch = global.fetch;

  afterEach(() => {
    process.env.EXPO_PUBLIC_SENTRY_DSN = originalEnv;
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('keeps sendDefaultPii disabled for child safety', () => {
    expect(crashReportingService.isPiiDisabled()).toBe(true);
  });

  it('parses valid Sentry DSN into store endpoint and public key', () => {
    const parsed = parseSentryDsn('https://abc123key@o12345.ingest.sentry.io/67890');
    expect(parsed).toEqual({
      endpoint: 'https://o12345.ingest.sentry.io/api/67890/store/',
      publicKey: 'abc123key',
      projectId: '67890',
    });
    expect(parseSentryDsn('')).toBeNull();
    expect(parseSentryDsn('not-a-url')).toBeNull();
  });

  it('scrubs emails, auth tokens, hex secrets, and credential/child key-value pairs from error text', () => {
    const raw =
      'Failed for parent@example.com with Token abcdef1234567890 password=Secret99! childName="Aarav" and secret 0123456789abcdef0123456789abcdef';
    const scrubbed = scrubSensitiveText(raw);
    expect(scrubbed).not.toContain('parent@example.com');
    expect(scrubbed).not.toContain('abcdef1234567890');
    expect(scrubbed).not.toContain('0123456789abcdef0123456789abcdef');
    expect(scrubbed).not.toContain('Secret99!');
    expect(scrubbed).not.toContain('Aarav');
    expect(scrubbed).toContain('[redacted-email]');
    expect(scrubbed).toContain('[redacted-token]');
    expect(scrubbed).toContain('[redacted-hex]');
    expect(scrubbed).toContain('password=[redacted]');
    expect(scrubbed).toContain('childName=[redacted]');
  });

  it('no-ops when EXPO_PUBLIC_SENTRY_DSN is not set', async () => {
    delete process.env.EXPO_PUBLIC_SENTRY_DSN;
    const mockFetch = jest.fn();
    global.fetch = mockFetch as unknown as typeof fetch;

    const sent = await crashReportingService.captureException(new Error('No DSN crash'));
    expect(sent).toBe(false);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('posts scrubbed payload with X-Sentry-Auth when DSN is configured', async () => {
    process.env.EXPO_PUBLIC_SENTRY_DSN = 'https://pub999@o111.ingest.sentry.io/222';
    const mockFetch = jest.fn().mockResolvedValue({ ok: true });
    global.fetch = mockFetch as unknown as typeof fetch;

    const sent = await crashReportingService.captureException(
      new Error('Crash for child@example.com'),
      { screen: 'home', isFatal: true }
    );

    expect(sent).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('https://o111.ingest.sentry.io/api/222/store/');
    expect(init.headers['X-Sentry-Auth']).toContain('sentry_key=pub999');
    const body = JSON.parse(init.body);
    expect(body.level).toBe('fatal');
    expect(body.tags.send_default_pii).toBe('false');
    expect(body.exception.values[0].value).not.toContain('child@example.com');
  });
});

describe('authService.loginWithGoogle', () => {
  const originalFetch = global.fetch;

  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('rejects empty Google ID token without network call', async () => {
    const mockFetch = jest.fn();
    global.fetch = mockFetch as unknown as typeof fetch;

    const res = await authService.loginWithGoogle('   ');
    expect(res.success).toBe(false);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('exchanges Google ID token for session token and stores user', async () => {
    const mockUser = {
      id: 77,
      username: 'riya_p',
      email: 'riya@example.com',
      child_profiles: [{ id: 12, nickname: 'Little Star', age_group: '2-4' }],
    };
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        token: 'google-session-token-123',
        user: mockUser,
        is_new_user: true,
        message: 'Signed in with Google successfully.',
      }),
    }) as unknown as typeof fetch;

    const res = await authService.loginWithGoogle('valid.google.id_token');
    expect(res.success).toBe(true);
    expect(res.token).toBe('google-session-token-123');
    expect(res.user?.email).toBe('riya@example.com');
    const savedUser = await AsyncStorage.getItem('@kidszone_auth_user');
    expect(savedUser).toContain('riya@example.com');
  });

  it('returns backend error message when Google token verification fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: 'Invalid or expired Google sign-in token.' }),
    }) as unknown as typeof fetch;

    const res = await authService.loginWithGoogle('expired-token');
    expect(res.success).toBe(false);
    expect(res.error).toBe('Invalid or expired Google sign-in token.');
  });
});
