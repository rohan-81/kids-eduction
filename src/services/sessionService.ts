import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { AuthUser, SessionData } from '../types';
import { authService } from './authService';
import { SESSION_KEY, USER_KEY, writeToken } from './authStorage';
import { safeGetApiBaseUrl } from './apiConfig';

class SessionService {
  private currentSession: SessionData | null = null;
  private initialized: boolean = false;

  constructor() {
    authService.onLogout?.(() => {
      this.currentSession = null;
      this.initialized = false;
      AsyncStorage.removeItem(SESSION_KEY).catch(() => {});
    });
  }

  async init(): Promise<SessionData | null> {
    if (this.initialized) {
      return this.currentSession;
    }

    try {
      const auth = await authService.init();
      const stored = await AsyncStorage.getItem(SESSION_KEY);
      if (stored) {
        const parsed: SessionData = JSON.parse(stored);
        const token = auth.token ?? (Platform.OS === 'web' ? parsed.token : null);
        if (token && parsed.user && parsed.isActive) {
          const user = auth.user?.id === parsed.user.id ? parsed.user : auth.user ?? parsed.user;
          authService.setSessionCredentials(token, user);
          this.currentSession = {
            ...parsed,
            token,
            user,
            lastActiveAt: new Date().toISOString(),
          };
          await this.saveSessionToStorage(this.currentSession);
        } else {
          this.currentSession = null;
        }
      } else {
        // Fallback: check if authService already has credentials stored
        if (auth.token && auth.user) {
          this.currentSession = {
            token: auth.token,
            user: auth.user,
            createdAt: new Date().toISOString(),
            lastActiveAt: new Date().toISOString(),
            isActive: true,
          };
          await this.saveSessionToStorage(this.currentSession);
        }
      }
    } catch {
      this.currentSession = null;
    } finally {
      this.initialized = true;
    }

    return this.currentSession;
  }

  getCurrentSession(): SessionData | null {
    return this.currentSession;
  }

  isSessionActive(): boolean {
    return !!(this.currentSession && this.currentSession.isActive && this.currentSession.token);
  }

  async startSession(token: string, user: AuthUser): Promise<SessionData> {
    if (Platform.OS !== 'web' && authService.getToken() !== token) {
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
      await writeToken(token);
    }
    authService.setSessionCredentials(token, user);
    const now = new Date().toISOString();
    const session: SessionData = {
      token,
      user,
      createdAt: now,
      lastActiveAt: now,
      isActive: true,
    };
    this.currentSession = session;
    this.initialized = true;
    await this.saveSessionToStorage(session);
    return session;
  }

  async updateActivity(): Promise<void> {
    if (!this.currentSession || !this.currentSession.isActive) return;
    this.currentSession.lastActiveAt = new Date().toISOString();
    await this.saveSessionToStorage(this.currentSession);
  }

  async endSession(allDevices: boolean = false): Promise<void> {
    this.currentSession = null;
    this.initialized = false;
    try {
      await AsyncStorage.removeItem(SESSION_KEY);
    } catch {}
    try {
      await authService.logout(allDevices);
    } catch {}
  }

  async verifyBackendSession(): Promise<{ isValid: boolean; user?: AuthUser }> {
    const sessionSnapshot = this.currentSession;
    const token = authService.getToken();
    if (!sessionSnapshot || !token) {
      return { isValid: false };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(`${safeGetApiBaseUrl()}/auth/session/`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Token ${token}`,
        },
        signal: controller.signal,
      });

      const data = res.ok ? await res.json() : null;
      if (this.currentSession !== sessionSnapshot || authService.getToken() !== token) {
        const current = this.currentSession;
        return current ? { isValid: true, user: current.user } : { isValid: false };
      }

      if (res.ok) {
        if (data.is_active === false) {
          await this.endSession();
          return { isValid: false };
        }
        if (data.is_active && data.user) {
          this.currentSession.token = token;
          this.currentSession.user = data.user;
          authService.setSessionCredentials(token, data.user);
          this.currentSession.lastActiveAt = new Date().toISOString();
          await this.saveSessionToStorage(this.currentSession);
          return { isValid: true, user: data.user };
        }
      } else if (res.status === 401) {
        // Backend revoked token
        await this.endSession();
        return { isValid: false };
      }
    } catch {
      if (!this.currentSession) return { isValid: false };
      // In offline mode, treat local active session as valid
      return { isValid: true, user: this.currentSession.user };
    } finally {
      clearTimeout(timeoutId);
    }

    if (!this.currentSession) return { isValid: false };
    return { isValid: true, user: this.currentSession.user };
  }

  private async saveSessionToStorage(session: SessionData): Promise<void> {
    try {
      if (Platform.OS === 'web') {
        await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        const { token: _token, ...metadata } = session;
        await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(metadata));
      }
    } catch {}
  }
}

export const sessionService = new SessionService();
