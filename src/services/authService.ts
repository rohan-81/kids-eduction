import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthUser, RegisterPayload, LoginPayload, AuthResult } from '../types';

import { safeGetApiBaseUrl } from './apiConfig';
import { unrefTimer, isAbortError } from '../utils/runtime';
import { clearCredentials, readCredentials, USER_KEY, writeToken } from './authStorage';

const REGISTRATION_OTP_PATH = '/auth/register/send-otp/';

class AuthService {
  private token: string | null = null;
  private user: AuthUser | null = null;
  private initialized: boolean = false;
  private logoutInFlight: Promise<void> | null = null;
  private logoutListeners: Set<() => void> = new Set();

  onLogout(listener: () => void): () => void {
    this.logoutListeners.add(listener);
    return () => {
      this.logoutListeners.delete(listener);
    };
  }

  async init(): Promise<{ token: string | null; user: AuthUser | null }> {
    if (this.logoutInFlight) {
      await this.logoutInFlight;
    }
    if (this.initialized) {
      return { token: this.token, user: this.user };
    }
    try {
      const { token: storedToken, user: storedUser } = await readCredentials();
      if (this.initialized) return { token: this.token, user: this.user };
      this.token = storedToken;
      this.user = storedUser ? JSON.parse(storedUser) : null;
      this.initialized = true;
    } catch {
      // Retry storage on the next init if a read or migration failed.
    }
    return { token: this.token, user: this.user };
  }

  setSessionCredentials(token: string | null, user: AuthUser | null): void {
    this.token = token;
    this.user = user;
    this.initialized = true;
  }

  getToken(): string | null {
    return this.token;
  }

  getUser(): AuthUser | null {
    return this.user;
  }

  isAuthenticated(): boolean {
    return !!this.token;
  }

  getAuthHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.token) {
      headers['Authorization'] = `Token ${this.token}`;
    }
    return headers;
  }

  async warmRegistrationOtp(signal: AbortSignal): Promise<void> {
    // Start waking the backend while the parent fills out the form.
    await fetch(`${safeGetApiBaseUrl()}${REGISTRATION_OTP_PATH}`, { method: 'OPTIONS', signal });
  }

  async sendRegistrationOtp(
    email: string,
    extra?: { username?: string; password?: string }
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 40000);
    unrefTimer(timeoutId);
    try {
      const bodyPayload: Record<string, string> = { email: email.trim().toLowerCase() };
      if (extra?.username) bodyPayload.username = extra.username.trim();
      if (extra?.password) bodyPayload.password = extra.password;
      const res = await fetch(`${safeGetApiBaseUrl()}${REGISTRATION_OTP_PATH}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });
      if (res.status === 502 || res.status === 503) {
        return { success: false, error: 'registration_otp_unavailable' };
      }
      const data = await res.json().catch(() => null);
      if (res.ok) {
        return {
          success: true,
          message: data?.message || 'Verification OTP sent to your email.',
        };
      }
      let errMsg = data?.error || data?.detail || 'Failed to send verification OTP.';
      if (!data?.error && data && typeof data === 'object') {
        const entries = Object.entries(data);
        if (entries.length > 0) {
          const [, val] = entries[0];
          errMsg = Array.isArray(val) ? String(val[0]) : String(val);
        }
      }
      return { success: false, error: errMsg };
    } catch (error) {
      if (isAbortError(error)) {
        return { success: false, error: 'Verification code request timed out.' };
      }
      return { success: false, error: 'Unable to reach server to send verification OTP.' };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async register(payload: RegisterPayload): Promise<AuthResult> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 40000);
    unrefTimer(timeoutId);
    try {
      const res = await fetch(`${safeGetApiBaseUrl()}/auth/register/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const data = await res.json().catch(() => null);

      if (res.ok && data?.token) {
        this.token = data.token;
        this.user = data.user;
        await Promise.all([
          writeToken(data.token),
          AsyncStorage.setItem(USER_KEY, JSON.stringify(data.user)),
        ]);
        return {
          success: true,
          token: data.token,
          user: data.user,
          message: data.message || 'Account created successfully!',
        };
      }

      // Format validation errors cleanly
      let errorMsg = res.status >= 500
        ? 'Authentication server is temporarily unavailable. Please try again.'
        : 'Registration failed. Please check your inputs.';
      if (data && typeof data === 'object') {
        const errorEntries = Object.entries(data);
        if (errorEntries.length > 0) {
          const [field, errors] = errorEntries[0];
          const text = Array.isArray(errors) ? errors[0] : String(errors);
          errorMsg = `${field.replace('_', ' ')}: ${text}`;
        }
      }

      return { success: false, error: errorMsg };
    } catch (err: unknown) {
      if (isAbortError(err)) {
        // If server woke up and created the account right as the client timed out, recover via login once.
        try {
          const recovered = await this.login({ username: payload.username, password: payload.password });
          if (recovered.success) {
            return recovered;
          }
        } catch {}
        return { success: false, error: 'Connection timed out while server was waking up. Please try signing in or try again.' };
      }
      return {
        success: false,
        error: 'Unable to connect to the authentication server. Please try again.',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async login(payload: LoginPayload): Promise<AuthResult> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 40000);
    unrefTimer(timeoutId);
    try {
      const res = await fetch(`${safeGetApiBaseUrl()}/auth/login/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const data = await res.json().catch(() => null);

      if (res.ok && data?.token) {
        this.token = data.token;
        this.user = data.user;
        await Promise.all([
          writeToken(data.token),
          AsyncStorage.setItem(USER_KEY, JSON.stringify(data.user)),
        ]);
        return {
          success: true,
          token: data.token,
          user: data.user,
          message: data.message || 'Signed in successfully!',
        };
      }

      let errorMsg = res.status >= 500
        ? 'Authentication server is temporarily unavailable. Please try again.'
        : 'Invalid username/email or password.';
      if (data?.non_field_errors) {
        errorMsg = Array.isArray(data.non_field_errors)
          ? data.non_field_errors[0]
          : String(data.non_field_errors);
      } else if (data && typeof data === 'object') {
        const errorEntries = Object.entries(data);
        if (errorEntries.length > 0) {
          const [field, errors] = errorEntries[0];
          const text = Array.isArray(errors) ? errors[0] : String(errors);
          errorMsg = `${field.replace('_', ' ')}: ${text}`;
        }
      }

      return { success: false, error: errorMsg };
    } catch (err: unknown) {
      if (isAbortError(err)) {
        return { success: false, error: 'Connection timed out. Please check your server or internet.' };
      }
      return {
        success: false,
        error: 'Unable to reach the authentication service. Please verify your connection.',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async loginWithGoogle(idToken: string, parentalConsent = false): Promise<AuthResult> {
    const cleanToken = (idToken || '').trim();
    if (!cleanToken) {
      return { success: false, error: 'Google ID token is required.' };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 40000);
    unrefTimer(timeoutId);
    try {
      const res = await fetch(`${safeGetApiBaseUrl()}/auth/google/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_token: cleanToken, parental_consent: parentalConsent }),
        signal: controller.signal,
      });

      const data = await res.json().catch(() => null);
      if (res.ok && data?.token) {
        this.token = data.token;
        this.user = data.user;
        await Promise.all([
          writeToken(data.token),
          AsyncStorage.setItem(USER_KEY, JSON.stringify(data.user)),
        ]);
        return {
          success: true,
          token: data.token,
          user: data.user,
          message: data.message || 'Signed in with Google successfully!',
        };
      }

      const errorMsg =
        data?.error ||
        (res.status >= 500
          ? 'Authentication server is temporarily unavailable. Please try again.'
          : 'Google sign-in failed. Please try again.');
      return { success: false, error: String(errorMsg) };
    } catch (err: unknown) {
      if (isAbortError(err)) {
        return { success: false, error: 'Connection timed out. Please check your server or internet.' };
      }
      return {
        success: false,
        error: 'Unable to reach the authentication service. Please verify your connection.',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async logout(allDevices: boolean = false): Promise<void> {
    const tokenToInvalidate = this.token;
    this.token = null;
    this.user = null;
    this.initialized = true;

    const clearStorage = (async () => {
      try {
        await clearCredentials();
      } catch {}
    })();
    this.logoutInFlight = clearStorage;
    try {
      await clearStorage;
    } finally {
      if (this.logoutInFlight === clearStorage) {
        this.logoutInFlight = null;
      }
    }

    this.logoutListeners.forEach((cb) => {
      try {
        cb();
      } catch {}
    });

    if (tokenToInvalidate) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 1000);
        unrefTimer(timeoutId);
        fetch(`${safeGetApiBaseUrl()}/auth/logout/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Token ${tokenToInvalidate}`,
          },
          body: JSON.stringify({ all_devices: allDevices }),
          signal: controller.signal,
        })
          .then(() => clearTimeout(timeoutId))
          .catch(() => {});
      } catch {
        // Non-blocking fire-and-forget
      }
    }
  }

  async fetchCurrentUser(): Promise<AuthUser | null> {
    if (!this.token) return null;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(`${safeGetApiBaseUrl()}/auth/me/`, {
        headers: this.getAuthHeaders(),
        signal: controller.signal,
      });

      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          this.user = data.user;
          await AsyncStorage.setItem(USER_KEY, JSON.stringify(data.user));
          return data.user;
        }
      } else if (res.status === 401) {
        // Token expired or invalid
        await this.logout();
      }
    } catch {
      // Offline fallback: return existing cached user
    } finally {
      clearTimeout(timeoutId);
    }
    return this.user;
  }

  private extractApiError(data: Record<string, unknown> | null, fallback: string): string {
    if (!data) return fallback;
    if (typeof data.error === 'string' && data.error) return data.error;
    if (typeof data.detail === 'string' && data.detail) return data.detail;
    const firstKey = Object.keys(data)[0];
    if (firstKey) {
      const val = data[firstKey];
      if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
      if (typeof val === 'string') return val;
    }
    return fallback;
  }

  async requestDeleteCode(): Promise<{ success: boolean; error?: string }> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);
    unrefTimer(timeoutId);
    try {
      const res = await fetch(`${safeGetApiBaseUrl()}/auth/delete-account/`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ action: 'send_code' }),
        signal: controller.signal,
      });
      if (res.ok) return { success: true };
      const data = await res.json().catch(() => null);
      return { success: false, error: this.extractApiError(data, 'Could not send deletion code.') };
    } catch {
      return { success: false, error: 'Could not send deletion code. Please try again.' };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async deleteAccount(password: string, otp?: string): Promise<{ success: boolean; error?: string }> {
    if (!this.token) {
      return { success: false, error: 'You are not signed in.' };
    }
    if (!password.trim() && !otp) {
      return { success: false, error: 'Please enter your password to confirm account deletion.' };
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    unrefTimer(timeoutId);
    try {
      const res = await fetch(`${safeGetApiBaseUrl()}/auth/delete-account/`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(otp ? { otp } : { password }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return {
          success: false,
          error: this.extractApiError(data, 'Could not delete account.'),
        };
      }
      this.token = null;
      this.user = null;
      this.initialized = true;
      await clearCredentials().catch(() => {});
      return { success: true };
    } catch (err: unknown) {
      return {
        success: false,
        error: isAbortError(err) ? 'Request timed out. Please try again.' : 'Network error. Please check your connection.',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async requestPasswordReset(
    identifier: string
  ): Promise<{
    success: boolean;
    message?: string;
    error?: string;
  }> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 40000);
    unrefTimer(timeoutId);
    try {
      const res = await fetch(`${safeGetApiBaseUrl()}/auth/forgot-password/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim() }),
        signal: controller.signal,
      });
      if (res.status === 502 || res.status === 503) {
        return { success: false, error: 'registration_otp_unavailable' };
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return {
          success: false,
          error: this.extractApiError(data, 'Could not request password reset OTP.'),
        };
      }
      return {
        success: true,
        message: typeof data?.message === 'string' ? data.message : 'If an account with a registered email exists, a 6-digit OTP has been sent.',
      };
    } catch (err: unknown) {
      return {
        success: false,
        error: isAbortError(err) ? 'Request timed out. Please try again.' : 'Network error. Please check your connection.',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async verifyPasswordResetOtp(params: {
    otp: string;
    identifier: string;
  }): Promise<{ success: boolean; message?: string; error?: string }> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    unrefTimer(timeoutId);
    try {
      const res = await fetch(`${safeGetApiBaseUrl()}/auth/verify-reset-otp/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          otp: params.otp.trim(),
          identifier: params.identifier.trim(),
        }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return {
          success: false,
          error: this.extractApiError(data, 'Invalid or expired OTP.'),
        };
      }
      return {
        success: true,
        message: typeof data?.message === 'string' ? data.message : 'OTP verified.',
      };
    } catch (err: unknown) {
      return {
        success: false,
        error: isAbortError(err) ? 'Request timed out. Please try again.' : 'Network error. Please check your connection.',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async confirmPasswordReset(params: {
    otp: string;
    newPassword: string;
    identifier: string;
  }): Promise<{ success: boolean; message?: string; error?: string }> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    unrefTimer(timeoutId);
    try {
      const res = await fetch(`${safeGetApiBaseUrl()}/auth/reset-password/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          otp: params.otp.trim(),
          new_password: params.newPassword,
          identifier: params.identifier.trim(),
        }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return {
          success: false,
          error: this.extractApiError(data, 'Could not reset password.'),
        };
      }
      return {
        success: true,
        message: typeof data?.message === 'string' ? data.message : 'Password reset successfully.',
      };
    } catch (err: unknown) {
      return {
        success: false,
        error: isAbortError(err) ? 'Request timed out. Please try again.' : 'Network error. Please check your connection.',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    if (!this.token) {
      return { success: false, error: 'You are not signed in.' };
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    unrefTimer(timeoutId);
    try {
      const res = await fetch(`${safeGetApiBaseUrl()}/auth/change-password/`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return {
          success: false,
          error: this.extractApiError(data, 'Could not change password.'),
        };
      }
      if (typeof data?.token === 'string' && data.token) {
        this.token = data.token;
        await writeToken(data.token).catch(() => {});
      }
      return {
        success: true,
        message: typeof data?.message === 'string' ? data.message : 'Password changed successfully.',
      };
    } catch (err: unknown) {
      return {
        success: false,
        error: isAbortError(err) ? 'Request timed out. Please try again.' : 'Network error. Please check your connection.',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

export const authService = new AuthService();

