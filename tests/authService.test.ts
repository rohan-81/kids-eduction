import { authService } from '../src/services/authService';
import { sessionService } from '../src/services/sessionService';
import { storageService } from '../src/services/storageService';
import { Platform } from 'react-native';
import { localizeAuthError } from '../src/utils/authErrorTranslators';

// Mock AsyncStorage
const mockStorage: Record<string, string> = {};
const mockSecureStorage: Record<string, string> = {};

jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockSecureStorage[key] ?? null,
  setItemAsync: async (key: string, value: string) => {
    mockSecureStorage[key] = value;
  },
  deleteItemAsync: async (key: string) => {
    delete mockSecureStorage[key];
  },
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockStorage[key] || null),
    setItem: jest.fn(async (key: string, value: string) => {
      mockStorage[key] = value;
    }),
    removeItem: jest.fn(async (key: string) => {
      delete mockStorage[key];
    }),
    getAllKeys: jest.fn(async () => Object.keys(mockStorage)),
    clear: jest.fn(async () => {
      Object.keys(mockStorage).forEach((k) => delete mockStorage[k]);
    }),
  },
}));

describe('AuthService Tests', () => {
  beforeEach(async () => {
    Object.keys(mockStorage).forEach((k) => delete mockStorage[k]);
    await authService.logout();
    (global as any).fetch = jest.fn();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test('init loads token and user from storage', async () => {
    mockStorage['@kidszone_auth_token'] = 'test-token-123';
    mockStorage['@kidszone_auth_user'] = JSON.stringify({
      id: 5,
      username: 'parent_user',
      email: 'parent@test.com',
    });

    // Reset internal initialized state for testing
    (authService as any).initialized = false;
    const state = await authService.init();

    expect(state.token).toBe('test-token-123');
    expect(state.user?.username).toBe('parent_user');
    expect(authService.isAuthenticated()).toBe(true);
    expect(authService.getToken()).toBe('test-token-123');
  });

  test.each([true, false])('Android migrates a legacy session (standalone token: %s)', async (hasStandaloneToken) => {
    const previousPlatform = Platform.OS;
    Object.assign(Platform, { OS: 'android' });
    const user = { id: 5, username: 'parent_user', email: 'parent@test.com' };
    const token = hasStandaloneToken ? 'newer-token' : 'session-token';
    if (hasStandaloneToken) mockStorage['@kidszone_auth_token'] = token;
    mockStorage['@kidszone_auth_session'] = JSON.stringify({
      token: 'session-token',
      user,
      isActive: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    (authService as any).initialized = false;

    try {
      expect(await sessionService.init()).toMatchObject({ token, user });
      expect(mockSecureStorage.kidszone_auth_token).toBe(token);
      expect(mockStorage['@kidszone_auth_token']).toBeUndefined();
      expect(JSON.parse(mockStorage['@kidszone_auth_session'])).not.toHaveProperty('token');
      await sessionService.updateActivity();
      expect(JSON.parse(mockStorage['@kidszone_auth_session'])).not.toHaveProperty('token');
      await authService.logout();
      expect(mockSecureStorage.kidszone_auth_token).toBeUndefined();
      expect(mockStorage['@kidszone_auth_session']).toBeUndefined();
    } finally {
      Object.assign(Platform, { OS: previousPlatform });
    }
  });

  test('getAuthHeaders returns Authorization header when token is set', () => {
    (authService as any).token = 'token-xyz';
    const headers = authService.getAuthHeaders();
    expect(headers['Authorization']).toBe('Token token-xyz');
    expect(headers['Content-Type']).toBe('application/json');
  });

  test('login successfully saves token and user', async () => {
    const mockUserData = {
      id: 10,
      username: 'john_doe',
      email: 'john@example.com',
      first_name: 'John Doe',
    };

    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        token: 'auth-token-456',
        user: mockUserData,
        message: 'Signed in successfully!',
      }),
    });

    const result = await authService.login({
      username: 'john_doe',
      password: 'password123',
    });

    expect(result.success).toBe(true);
    expect(result.token).toBe('auth-token-456');
    expect(result.user?.username).toBe('john_doe');
    expect(authService.getToken()).toBe('auth-token-456');
    expect(mockStorage['@kidszone_auth_token']).toBe('auth-token-456');
  });

  test('login failure returns clean error message', async () => {
    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({
        non_field_errors: ['Invalid username/email or password.'],
      }),
    });

    const result = await authService.login({
      username: 'wrong_user',
      password: 'bad_password',
    });

    expect(result.success).toBe(false);
    expect(result.error).toBe('Invalid username/email or password.');
    expect(authService.isAuthenticated()).toBe(false);
  });

  test('register successfully creates parent and saves credentials', async () => {
    const mockUserData = {
      id: 12,
      username: 'new_parent',
      email: 'parent@kidszone.test',
      first_name: 'Ravi',
      child_profiles: [{ id: 1, nickname: 'Aarav', age_group: '2-4' }],
    };

    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        token: 'new-reg-token-789',
        user: mockUserData,
        message: 'Account created successfully!',
      }),
    });

    const result = await authService.register({
      username: 'new_parent',
      password: 'password123',
      email: 'parent@kidszone.test',
      otp: '123456',
      parent_name: 'Ravi',
      child_nickname: 'Aarav',
      child_age_group: '2-4',
      parental_consent: true,
    });

    expect(result.success).toBe(true);
    expect(result.token).toBe('new-reg-token-789');
    expect(result.user?.first_name).toBe('Ravi');
    expect(authService.getToken()).toBe('new-reg-token-789');
  });

  test('warmRegistrationOtp wakes the endpoint without sending an email', async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true });
    global.fetch = fetchMock;
    const { signal } = new AbortController();

    await authService.warmRegistrationOtp(signal);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/register\/send-otp\/$/),
      { method: 'OPTIONS', signal },
    );
  });

  test('sendRegistrationOtp posts normalized email to /auth/register/send-otp/', async () => {
    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ message: 'A 6-digit verification OTP has been sent to your email.' }),
    });

    const res = await authService.sendRegistrationOtp(' Parent@KidsZone.test ');
    expect(res.success).toBe(true);
    expect((global as any).fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/register\/send-otp\/$/),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ email: 'parent@kidszone.test' }),
      })
    );
  });

  test.each([502, 503])('OTP HTTP %s is shown as a verification code failure', async (status) => {
    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: false,
      status,
      json: async () => ({ error: 'Failed to send verification OTP email. Please check email server settings.' }),
    });

    const result = await authService.sendRegistrationOtp('parent@example.test');
    expect(result.success).toBe(false);
    expect(localizeAuthError(result.error, 'en')).toBe(
      'We couldn’t send the verification code right now. Please try again later.',
    );
  });

  test('sendRegistrationOtp handles AbortError timeout cleanly', async () => {
    const abortErr = Object.assign(new Error('Aborted'), { name: 'AbortError' });
    (global as any).fetch = jest.fn().mockRejectedValue(abortErr);

    const result = await authService.sendRegistrationOtp('parent@example.test');
    expect(result.success).toBe(false);
    expect(result.error).toBe('Verification code request timed out.');
  });

  test('requestPasswordReset maps 502/503 to registration_otp_unavailable', async () => {
    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => ({ error: 'Failed to send OTP email.' }),
    });

    const result = await authService.requestPasswordReset('parent@example.test');
    expect(result.success).toBe(false);
    expect(result.error).toBe('registration_otp_unavailable');
  });

  test('logout removes token and clears storage', async () => {
    (authService as any).token = 'token-to-delete';
    (authService as any).user = { id: 1, username: 'user' };
    mockStorage['@kidszone_auth_token'] = 'token-to-delete';
    mockStorage['@kidszone_auth_user'] = JSON.stringify({ id: 1, username: 'user' });

    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ message: 'Logged out successfully.' }),
    });

    await authService.logout();

    expect(authService.getToken()).toBeNull();
    expect(authService.getUser()).toBeNull();
    expect(authService.isAuthenticated()).toBe(false);
    expect(mockStorage['@kidszone_auth_token']).toBeUndefined();
    expect(mockStorage['@kidszone_auth_user']).toBeUndefined();
    expect(mockStorage['@kidszone_auth_session']).toBeUndefined();
  });

  test('endSession terminates session and clears credentials on logout', async () => {
    mockStorage['@kidszone_auth_session'] = JSON.stringify({
      token: 'session-token-xyz',
      user: { id: 2, username: 'test_parent' },
      isActive: true,
    });
    mockStorage['@kidszone_auth_token'] = 'session-token-xyz';
    mockStorage['@kidszone_auth_user'] = JSON.stringify({ id: 2, username: 'test_parent' });

    await sessionService.endSession();

    expect(sessionService.getCurrentSession()).toBeNull();
    expect(sessionService.isSessionActive()).toBe(false);
    expect(authService.isAuthenticated()).toBe(false);
    expect(mockStorage['@kidszone_auth_session']).toBeUndefined();
    expect(mockStorage['@kidszone_auth_token']).toBeUndefined();
    expect(mockStorage['@kidszone_auth_user']).toBeUndefined();
  });

  test('deleteAccount calls /auth/delete-account/ and clears auth state on success', async () => {
    (authService as any).token = 'del-token-123';
    (authService as any).user = { id: 9, username: 'delete_me' };
    mockStorage['@kidszone_auth_token'] = 'del-token-123';
    mockStorage['@kidszone_auth_user'] = JSON.stringify({ id: 9, username: 'delete_me' });
    mockStorage['@kidszone_auth_session'] = JSON.stringify({ token: 'del-token-123', isActive: true });

    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ message: 'Your parent account and all child data have been permanently deleted.' }),
    });

    const res = await authService.deleteAccount('TestPass123!');

    expect(res.success).toBe(true);
    expect((global as any).fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/delete-account\/$/),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Token del-token-123' }),
      })
    );
    expect(authService.getToken()).toBeNull();
    expect(authService.getUser()).toBeNull();
    expect(mockStorage['@kidszone_auth_token']).toBeUndefined();
    expect(mockStorage['@kidszone_auth_user']).toBeUndefined();
    expect(mockStorage['@kidszone_auth_session']).toBeUndefined();
  });

  test('deleteAccount keeps credentials intact if server rejects deletion', async () => {
    (authService as any).token = 'keep-token-123';
    (authService as any).user = { id: 9, username: 'keep_me' };
    mockStorage['@kidszone_auth_token'] = 'keep-token-123';

    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: 'Incorrect password. Account was not deleted.' }),
    });

    const res = await authService.deleteAccount('wrong');

    expect(res.success).toBe(false);
    expect(res.error).toBe('Incorrect password. Account was not deleted.');
    expect(authService.getToken()).toBe('keep-token-123');
    expect(mockStorage['@kidszone_auth_token']).toBe('keep-token-123');
  });

  test('storageService.resetAllData purges preferences, progress, and scoped account keys', async () => {
    mockStorage['@kidszone_preferences'] = '{}';
    mockStorage['@kidszone_progress'] = '{}';
    mockStorage['@kidszone_progress_user_9_p1'] = '{}';
    mockStorage['@kidszone_child_profiles'] = '[]';
    mockStorage['@kidszone_active_profile_id'] = '1';
    mockStorage['@kidszone_daily_lock_mystery_u9_p1'] = '2026-12-03';
    mockStorage['@kidszone_pending_avatar_1'] = '1';
    mockStorage['@kidszone_pending_reset_1'] = '1';
    mockStorage['@kidszone_wordbuilder_awarded_2026-12-03'] = '[]';

    await storageService.resetAllData();

    expect(Object.keys(mockStorage)).toEqual([]);
  });
});
