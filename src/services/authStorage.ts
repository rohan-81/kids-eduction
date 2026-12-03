import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { SessionData } from '../types';

const LEGACY_TOKEN_KEY = '@kidszone_auth_token';
const SECURE_TOKEN_KEY = 'kidszone_auth_token';
export const USER_KEY = '@kidszone_auth_user';
export const SESSION_KEY = '@kidszone_auth_session';

let pending: Promise<unknown> = Promise.resolve();

function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = pending.then(operation);
  pending = result.catch(() => {});
  return result;
}

export function readCredentials() {
  return serialize(async () => {
    const user = await AsyncStorage.getItem(USER_KEY);
    if (Platform.OS === 'web') {
      return { token: await AsyncStorage.getItem(LEGACY_TOKEN_KEY), user };
    }

    const secureStore = await import('expo-secure-store');
    const [secureToken, legacyToken, storedSession] = await Promise.all([
      secureStore.getItemAsync(SECURE_TOKEN_KEY),
      AsyncStorage.getItem(LEGACY_TOKEN_KEY),
      AsyncStorage.getItem(SESSION_KEY),
    ]);
    let session: Partial<SessionData> | null = null;
    if (storedSession) {
      try {
        session = JSON.parse(storedSession);
      } catch {
        await AsyncStorage.removeItem(SESSION_KEY);
      }
    }

    const sessionToken = session?.isActive && session.user ? session.token : null;
    const token = secureToken ?? legacyToken ?? sessionToken ?? null;
    const storedUser = user ?? (session?.user && token ? JSON.stringify(session.user) : null);
    if (storedUser && !user) await AsyncStorage.setItem(USER_KEY, storedUser);
    if (token && !secureToken) await secureStore.setItemAsync(SECURE_TOKEN_KEY, token);
    if (legacyToken !== null) await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
    if (session && Object.prototype.hasOwnProperty.call(session, 'token')) {
      const { token: _legacyToken, ...metadata } = session;
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(metadata));
    }

    return { token, user: storedUser };
  });
}

export function writeToken(token: string) {
  return serialize(async () => {
    if (Platform.OS === 'web') {
      await AsyncStorage.setItem(LEGACY_TOKEN_KEY, token);
    } else {
      const secureStore = await import('expo-secure-store');
      await secureStore.setItemAsync(SECURE_TOKEN_KEY, token);
    }
  });
}

export function clearCredentials() {
  return serialize(async () => {
    const removals = [
      AsyncStorage.removeItem(LEGACY_TOKEN_KEY),
      AsyncStorage.removeItem(USER_KEY),
      AsyncStorage.removeItem(SESSION_KEY),
    ];
    if (Platform.OS !== 'web') {
      removals.push(import('expo-secure-store').then(store => store.deleteItemAsync(SECURE_TOKEN_KEY)));
    }
    const results = await Promise.allSettled(removals);
    const failure = results.find(result => result.status === 'rejected');
    if (failure?.status === 'rejected') throw failure.reason;
  });
}
