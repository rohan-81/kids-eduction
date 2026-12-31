import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import {
  AppLanguage,
  AgeGroup,
  ChildProfile,
  UserPreferences,
  UserProgress,
  AuthUser,
  LoginPayload,
  RegisterPayload,
  AuthResult,
  SessionData,
} from '../types';
import {
  storageService,
  DEFAULT_PREFERENCES,
  DEFAULT_PROGRESS,
  getTodayDateKey,
} from '../services/storageService';
import { authService } from '../services/authService';
import { setDailyReminder } from '../services/dailyReminders';
import { sessionService } from '../services/sessionService';
import { backendService } from '../services/backendService';
import { screenWellnessService } from '../services/screenWellnessService';
import type { CloudSyncResponse } from '../types/api';
import {
  guestCoinCarryOver,
  mergeServerProgress,
  mergeServerAvatar,
  mergeServerShopUnlocks,
  mergeServerDailyClaims,
} from '../utils/progressMerge';
import { isParentNameInChildFields } from '../utils/childName';
import { clearDailyLockForCurrentScope, saveDailyLockDate } from '../utils/dailyLocks';
import { recordDailyMissionEvent, clearDailyMissionActivity } from '../utils/dailyMissionTracker';
import { getScopedStorageKey } from '../utils/dailyLocks';
import { clearSanskritProgress } from '../utils/sanskritProgress';
import { clearMandirProgress } from '../utils/mandirProgress';
import { emojiToAvatarSlug } from '../utils/avatarHelper';
import { getTranslation } from '../localization';
import { audioService } from '../services/audioService';
import { rhymeAudioService } from '../services/rhymeAudioService';
import { soundEffects } from '../services/soundEffects';

interface AppContextValue {
  language: AppLanguage;
  ageGroup: AgeGroup;
  soundEnabled: boolean;
  hasCompletedOnboarding: boolean;
  hasSeenLanguageTutorial: boolean;
  progress: UserProgress;
  isLoading: boolean;
  currentUser: AuthUser | null;
  authToken: string | null;
  session: SessionData | null;
  isAuthenticated: boolean;
  isGuest: boolean;
  activeProfileId: number | string;
  switchProfile: (profileId: number | string, newAgeGroup?: AgeGroup, nickname?: string) => Promise<UserProgress>;
  continueAsGuest: (childName?: string, ageGroup?: AgeGroup, avatar?: string, markNameCompleted?: boolean) => Promise<void>;
  t: (key: string, vars?: Record<string, string | number>) => string;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  markLanguageTutorialSeen: () => Promise<void>;
  setAgeGroup: (group: AgeGroup) => Promise<void>;
  toggleSound: () => Promise<void>;
  finishOnboarding: (lang: AppLanguage, age: AgeGroup, childName?: string, dob?: string) => Promise<void>;
  completeLesson: (lessonId: string) => Promise<{ isFirstTime: boolean; newStars: number }>;
  /** Saves a game score locally and (signed-in parents only) reports it once to the backend. */
  recordScore: (
    gameType: string,
    score: number,
    totalQuestions?: number,
    options?: { starsEarned?: number; skipBonusCoins?: boolean }
  ) => Promise<void>;
  recordCreativeCompletion: (activity: 'drawing' | 'coloring') => Promise<void>;
  syncBadgeRewards: () => Promise<void>;
  updateProgress: (newProg: Partial<UserProgress>) => Promise<void>;
  addCoins: (amount: number) => Promise<void>;
  claimMysteryReward: (date: string, stars: number, coins: number, stickerId?: string) => Promise<boolean>;
  claimLocalCoinReward: (legacyKey: string, itemId: string, coins: number, stars?: number) => Promise<boolean>;
  unlockDailyStreakSticker: (stickerId: string) => Promise<boolean>;
  claimMissionRewards: (date: string, rewards: { id: string; coins: number }[], legacyKey: string) => Promise<boolean>;
  claimMissionChest: (date: string, reward: { coins: number; stars: number; water: number }) => Promise<boolean>;
  /** Spends coins; `grant` returns what was bought and is saved atomically with the deduction. */
  spendCoins: (amount: number, grant?: (current: UserProgress) => Partial<UserProgress>) => Promise<boolean>;
  recordWrongAnswer: (wrong: {
    id: string;
    prompt: string;
    correctOption: string;
    hint?: string;
    language?: AppLanguage;
    gameType?: import('../types').GameType;
  }) => Promise<void>;
  clearWrongAnswer: (id: string) => Promise<void>;
  voiceGender: 'male' | 'female' | 'child';
  setVoiceGender: (gender: 'male' | 'female' | 'child') => Promise<void>;
  voiceRate: number;
  setVoiceRate: (rate: number) => Promise<void>;
  voicePitch: number;
  setVoicePitch: (pitch: number) => Promise<void>;
  speak: (text: string, langOverride?: AppLanguage | (() => void), onDone?: () => void) => void;
  stopSpeaking: () => void;
  resetProgress: () => Promise<void>;
  resetAll: () => Promise<void>;
  login: (payload: LoginPayload) => Promise<AuthResult>;
  loginWithGoogle: (idToken: string) => Promise<AuthResult>;
  registerUser: (
    payload: RegisterPayload,
    options?: { carryOverGuestProgress?: boolean }
  ) => Promise<AuthResult>;
  logoutUser: (allDevices?: boolean) => Promise<void>;
  deleteAccount: (password?: string, otp?: string) => Promise<{ success: boolean; error?: string }>;
}

export const AppContext = createContext<AppContextValue | null>(null);

export type SettingsContextValue = Pick<
  AppContextValue,
  | 'language'
  | 'ageGroup'
  | 'soundEnabled'
  | 'hasCompletedOnboarding'
  | 'hasSeenLanguageTutorial'
  | 't'
  | 'setLanguage'
  | 'markLanguageTutorialSeen'
  | 'setAgeGroup'
  | 'toggleSound'
  | 'finishOnboarding'
  | 'voiceGender'
  | 'setVoiceGender'
  | 'voiceRate'
  | 'setVoiceRate'
  | 'voicePitch'
  | 'setVoicePitch'
  | 'speak'
  | 'stopSpeaking'
>;

export type AuthContextValue = Pick<
  AppContextValue,
  | 'isLoading'
  | 'currentUser'
  | 'authToken'
  | 'session'
  | 'isAuthenticated'
  | 'isGuest'
  | 'activeProfileId'
  | 'switchProfile'
  | 'continueAsGuest'
  | 'login'
  | 'loginWithGoogle'
  | 'registerUser'
  | 'logoutUser'
  | 'deleteAccount'
>;

export type ProgressContextValue = Pick<
  AppContextValue,
  | 'progress'
  | 'completeLesson'
  | 'recordScore'
  | 'recordCreativeCompletion'
  | 'syncBadgeRewards'
  | 'updateProgress'
  | 'addCoins'
  | 'claimMysteryReward'
  | 'claimLocalCoinReward'
  | 'unlockDailyStreakSticker'
  | 'claimMissionRewards'
  | 'claimMissionChest'
  | 'spendCoins'
  | 'recordWrongAnswer'
  | 'clearWrongAnswer'
  | 'resetProgress'
  | 'resetAll'
>;

export const SettingsContext = createContext<SettingsContextValue | null>(null);
export const AuthContext = createContext<AuthContextValue | null>(null);
export const ProgressContext = createContext<ProgressContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [progress, setProgress] = useState<UserProgress>(DEFAULT_PROGRESS);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const logoutUserRef = React.useRef<(() => Promise<void>) | null>(null);
  const isLoggingOutRef = React.useRef(false);
  const [session, setSession] = useState<SessionData | null>(null);
  const [isGuest, setIsGuest] = useState<boolean>(false);
  const [activeProfileId, setActiveProfileId] = useState<number | string>(1);
  const profileEpochRef = React.useRef<number>(0);
  const [voiceGender, setVoiceGenderState] = useState<'male' | 'female' | 'child'>(audioService.getVoiceGender());
  const [voiceRate, setVoiceRateState] = useState<number>(audioService.getVoiceRate());
  const [voicePitch, setVoicePitchState] = useState<number>(audioService.getVoicePitch());
  const [isLoading, setIsLoading] = useState(true);

  const reconcileServerSync = async (
    syncEpoch: number,
    expectedProfileId: number,
    serverState: CloudSyncResponse | null,
    options?: { pullAvatar?: boolean; fallbackProfileAvatar?: string | null; adoptServerCoinsWhenFresh?: boolean }
  ) => {
    if (syncEpoch !== profileEpochRef.current || !serverState) return;
    const remappedId = serverState?.child_profile_id;
    if (typeof remappedId === 'number' && Number.isFinite(remappedId) && remappedId !== expectedProfileId) {
      await storageService.flushSaveQueue();
      if (syncEpoch !== profileEpochRef.current) return;
      setActiveProfileId(remappedId);
      storageService.setProfile(remappedId);
    }
    // Run merge + save atomically inside storageService.saveQueue so concurrent addCoins / spendCoins / lesson writes are never clobbered.
    const { progress: saved, result: didUpdate } = await storageService.mutateProgress<boolean>((latestLocal) => {
      const progressUpdate = mergeServerProgress(latestLocal, serverState, {
        adoptServerCoinsWhenFresh: options?.adoptServerCoinsWhenFresh,
      });
      const avatarUpdate =
        options?.pullAvatar === false
          ? null
          : mergeServerAvatar(latestLocal, serverState, options?.fallbackProfileAvatar);
      const shopUpdate = mergeServerShopUnlocks(latestLocal, serverState);
      const dailyClaimsUpdate = mergeServerDailyClaims(latestLocal, serverState);
      if (dailyClaimsUpdate?.lastMysteryClaimDate) {
        void saveDailyLockDate('mystery', dailyClaimsUpdate.lastMysteryClaimDate);
      }
      if (dailyClaimsUpdate?.lastChallengeDate) {
        void saveDailyLockDate('challenge', dailyClaimsUpdate.lastChallengeDate);
      }
      const combinedUpdate =
        progressUpdate || avatarUpdate || shopUpdate || dailyClaimsUpdate
          ? {
              ...(progressUpdate || {}),
              ...(avatarUpdate || {}),
              ...(shopUpdate || {}),
              ...(dailyClaimsUpdate || {}),
            }
          : null;
      return { patch: combinedUpdate, result: combinedUpdate !== null };
    });
    if (didUpdate && syncEpoch === profileEpochRef.current) {
      setProgress(saved);
    }
  };

  // Accounts created before the fix carry the parent's name in the child's first/last name.
  useEffect(() => {
    if (isLoading || !isParentNameInChildFields(progress, currentUser)) return;
    void storageService.saveProgress({ firstName: '', lastName: '' });
    setProgress((prev) => ({ ...prev, firstName: '', lastName: '' }));
  }, [isLoading, progress, currentUser]);

  // Keep the remote-TTS name mask current: the child's and parent's names are replaced with a
  // neutral placeholder before any text is sent to the TTS proxy / Google (audit P1-6).
  useEffect(() => {
    audioService.setPrivateNames([
      progress.childName,
      progress.firstName,
      progress.lastName,
      currentUser?.first_name,
      currentUser?.last_name,
      currentUser?.username,
    ]);
  }, [progress.childName, progress.firstName, progress.lastName, currentUser?.first_name, currentUser?.last_name, currentUser?.username]);

  useEffect(() => {
    async function loadData() {
      try {
        const activeSession = await sessionService.init();
        if (activeSession && activeSession.token && activeSession.user) {
          setSession(activeSession);
          setAuthToken(activeSession.token);
          setCurrentUser(activeSession.user);
          setIsGuest(false);
          storageService.setUser(activeSession.user.id || activeSession.user.username);
        } else {
          setSession(null);
          setAuthToken(null);
          setCurrentUser(null);
          storageService.setUser(null);
        }

        // 1. Initialize child profiles and determine primary & active child profile safely
        const [profiles, storedActiveId] = await Promise.all([
          backendService.getProfiles(),
          backendService.getActiveProfileId(),
        ]);

        const resolvedPrimaryId = await storageService.reconcilePrimaryProfile(profiles || []);

        let resolvedActiveId: string | number = storedActiveId || resolvedPrimaryId;
        if (profiles && profiles.length > 0) {
          const match = profiles.find((p) => String(p.id) === String(resolvedActiveId));
          if (!match) {
            resolvedActiveId = profiles[0].id;
          }
        }
        setActiveProfileId(resolvedActiveId);
        storageService.setProfile(resolvedActiveId);
        if (String(resolvedActiveId) !== String(storedActiveId)) {
          const numericId =
            typeof resolvedActiveId === 'number'
              ? resolvedActiveId
              : parseInt(String(resolvedActiveId), 10) || 1;
          backendService.setActiveProfileId(numericId).catch(() => {});
        }
        await screenWellnessService.setScope(
          activeSession?.user?.id || activeSession?.user?.username || 'guest',
          resolvedActiveId
        );

        // 2. Load preferences & progress for this active child profile
        const [savedPrefs, savedProg] = await Promise.all([
          storageService.getPreferences(),
          storageService.getProgress(),
        ]);

        let activeProg = savedProg;
        // Purge any stale legacy test profile names ('aa', 'bb')
        if (!activeProg.hasCompletedFirstTimeName && (activeProg.childName === 'aa' || activeProg.childName === 'bb')) {
          activeProg = await storageService.saveProgress({
            childName: 'Little Star',
            hasCompletedFirstTimeName: false,
          });
        }

        const currentActiveProfile = profiles?.find((p) => String(p.id) === String(resolvedActiveId));
        if (
          currentActiveProfile?.nickname &&
          currentActiveProfile.nickname !== 'aa' &&
          currentActiveProfile.nickname !== 'bb' &&
          (!activeProg.childName || activeProg.childName === 'Little' || activeProg.childName === 'Little Star')
        ) {
          activeProg = await storageService.saveProgress({
            childName: currentActiveProfile.nickname,
            hasCompletedFirstTimeName: true,
          });
        }
        if (currentActiveProfile?.age_group && (!savedPrefs.ageGroup || savedPrefs.ageGroup !== currentActiveProfile.age_group)) {
          savedPrefs.ageGroup = currentActiveProfile.age_group;
          storageService.savePreferences({ ageGroup: currentActiveProfile.age_group }).catch(() => {});
        }

        setPreferences(savedPrefs);
        if (!activeSession?.token && savedPrefs.isGuest !== true) {
          setProgress(DEFAULT_PROGRESS);
        } else {
          setProgress(activeProg);
        }
        soundEffects.setSoundEnabled(savedPrefs.soundEnabled);
        audioService.setSoundEnabled(savedPrefs.soundEnabled);
        rhymeAudioService.setSoundEnabled(savedPrefs.soundEnabled);

        const [, storedRate, storedPitch] = await Promise.all([
          audioService.setVoiceGender('female'),
          audioService.initVoiceRate(),
          audioService.initVoicePitch(),
        ]);
        setVoiceGenderState('female');
        setVoiceRateState(storedRate);
        setVoicePitchState(storedPitch);

        if (activeSession && activeSession.token && activeSession.user) {
          // Verify session freshness with backend in background
          sessionService.verifyBackendSession().then(async (verification) => {
            if (verification.user) {
              setCurrentUser(verification.user);
            } else if (!verification.isValid) {
              // The server revoked the token (logout elsewhere, password reset, account removed).
              // sessionService already cleared storage; without this the UI stayed "signed in"
              // while every sync silently failed with 401.
              await logoutUserRef.current?.();
              router.replace('/login');
            }
          }).catch(() => {});
        } else {
          // Only enter guest mode if user explicitly selected guest mode!
          // When logged out, isGuest is false, allowing splash screen to route to /login.
          if (savedPrefs.isGuest === true) {
            setIsGuest(true);
          } else {
            setIsGuest(false);
          }
        }

        // Trigger background cloud synchronization with Django backend
        if (activeSession && activeSession.token && activeSession.user) {
          const syncEpoch = profileEpochRef.current;
          const expectedProfileId = Number(resolvedActiveId);
          const hasPendingAvatar = await backendService.hasPendingAvatarSync(expectedProfileId);
          backendService
            .syncAllProgressWithCloud(activeProg, false, expectedProfileId, { includeAvatar: hasPendingAvatar })
            .then((serverState) =>
              reconcileServerSync(syncEpoch, expectedProfileId, serverState, {
                pullAvatar: !hasPendingAvatar,
              })
            )
            .catch(() => {});
        }
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
    const unsubscribeLogout = authService.onLogout?.(() => {
      if (isLoggingOutRef.current) return;
      logoutUserRef.current?.().then(() => {
        router.replace('/login');
      }).catch(() => {});
    });
    return () => {
      unsubscribeLogout?.();
    };
  }, []);

  const continueAsGuest = async (
    childName?: string,
    ageGroupOption?: AgeGroup,
    avatarChoice?: string,
    markNameCompleted?: boolean
  ) => {
    const chosenName = (childName && childName.trim().length > 0) ? childName.trim() : 'Little Star';
    const chosenAge = ageGroupOption || preferences.ageGroup || '2-4';
    const chosenAvatar = avatarChoice || 'avatar_3d_boy';

    // 1. Establish dedicated clean guest profile (never pollutes parent accounts)
    await storageService.flushSaveQueue();
    const guestProfile = await backendService.setGuestProfile(chosenName, chosenAge, chosenAvatar);
    setActiveProfileId(guestProfile.id);
    storageService.setUser(null);
    storageService.setProfile(guestProfile.id);
    storageService.setPrimaryProfileId(guestProfile.id);

    // 2. Persist guest preferences & progress cleanly
    const hasName =
      Boolean(markNameCompleted) ||
      (chosenName !== 'Little Star' && chosenName !== 'Little' && chosenName !== 'aa' && chosenName !== 'bb');
    const [updatedPrefs, updatedProg] = await Promise.all([
      storageService.savePreferences({
        hasCompletedOnboarding: true,
        isGuest: true,
        ageGroup: chosenAge,
      }),
      storageService.saveProgress({
        childName: chosenName,
        currentAvatar: { character: chosenAvatar },
        hasCompletedFirstTimeName: hasName,
      }),
    ]);

    setPreferences(updatedPrefs);
    setProgress(updatedProg);
    setIsGuest(true);
  };

  const t = (key: string, vars?: Record<string, string | number>): string => {
    return getTranslation(preferences.language, key, vars);
  };

  const setLanguage = async (lang: AppLanguage) => {
    const updated = await storageService.savePreferences({ language: lang });
    setPreferences(updated);
  };

  const markLanguageTutorialSeen = async () => {
    if (prefsRef.current.hasSeenLanguageTutorial) return;
    const updated = await storageService.savePreferences({ hasSeenLanguageTutorial: true });
    setPreferences(updated);
  };

  const setAgeGroup = async (group: AgeGroup) => {
    const updated = await storageService.savePreferences({ ageGroup: group });
    setPreferences(updated);
    try {
      const activeId = activeProfileId || (await backendService.getActiveProfileId()) || 1;
      await backendService.updateProfileAgeGroup(activeId, group);
    } catch {}
  };

  const toggleSound = async () => {
    const nextSoundEnabled = !preferences.soundEnabled;
    const updated = await storageService.savePreferences({
      soundEnabled: nextSoundEnabled,
    });
    setPreferences(updated);
    soundEffects.setSoundEnabled(nextSoundEnabled);
    audioService.setSoundEnabled(nextSoundEnabled);
    rhymeAudioService.setSoundEnabled(nextSoundEnabled);
    if (!nextSoundEnabled) {
      audioService.stop();
      soundEffects.stopAnimalSound();
      soundEffects.stopBgm();
    } else {
      soundEffects.playBubblePop();
    }
  };

  const finishOnboarding = async (
    lang: AppLanguage,
    age: AgeGroup,
    childName?: string,
    dob?: string
  ) => {
    const updated = await storageService.savePreferences({
      language: lang,
      ageGroup: age,
      hasCompletedOnboarding: true,
    });
    setPreferences(updated);
    try {
      const activeId = activeProfileId || (await backendService.getActiveProfileId()) || 1;
      await backendService.updateProfileAgeGroup(activeId, age);
    } catch {}

    const updatedProg = await storageService.saveProgress({
      ...(childName !== undefined ? { childName: childName.trim() } : {}),
      hasCompletedFirstTimeName: true,
      ...(dob ? { dob } : {}),
    });
    setProgress(updatedProg);
  };

  const completeLesson = async (lessonId: string) => {
    const epoch = profileEpochRef.current;
    const targetProfileId = activeProfileId;
    const res = await storageService.markLessonCompleted(lessonId);
    const updatedProg = await storageService.getProgress();
    if (epoch === profileEpochRef.current) setProgress(updatedProg);
    // Guest progress stays on the device; only a signed-in parent's child syncs (audit P0-2).
    if (authToken && !isGuest) {
      backendService.syncLessonProgress(lessonId, true, targetProfileId).catch(() => {});
    }
    return res;
  };

  const recordScore = async (
    gameType: string,
    score: number,
    totalQuestions?: number,
    options?: { starsEarned?: number; skipBonusCoins?: boolean }
  ) => {
    const epoch = profileEpochRef.current;
    const targetProfileId = activeProfileId;
    await storageService.recordGameScore(gameType, score, options);
    void recordDailyMissionEvent('game', getTodayDateKey());
    const updatedProg = await storageService.getProgress();
    if (epoch === profileEpochRef.current) setProgress(updatedProg);
    if (authToken && !isGuest) {
      // Single reporting path (games used to post a second, duplicate result with total=5).
      const total = Math.max(score, totalQuestions ?? score);
      backendService.syncGameResult(gameType, score, total, targetProfileId).catch(() => {});
    }
  };

  const recordCreativeCompletion = async (activity: 'drawing' | 'coloring') => {
    const epoch = profileEpochRef.current;
    const targetProfileId = activeProfileId;
    await storageService.recordCreativeCompletion(activity);
    const updatedProg = await storageService.getProgress();
    if (epoch === profileEpochRef.current) setProgress(updatedProg);
    if (authToken && !isGuest && targetProfileId) {
      backendService.syncAllProgressWithCloud(updatedProg, false, Number(targetProfileId)).catch(() => {});
    }
  };

  const syncBadgeRewards = async () => {
    const epoch = profileEpochRef.current;
    const targetProfileId = activeProfileId;
    await storageService.syncBadgeRewards();
    const updatedProg = await storageService.getProgress();
    if (epoch === profileEpochRef.current) setProgress(updatedProg);
    if (authToken && !isGuest && targetProfileId) {
      backendService.syncAllProgressWithCloud(updatedProg, false, Number(targetProfileId)).catch(() => {});
    }
  };

  const updateProgress = async (newProg: Partial<UserProgress>) => {
    const epoch = profileEpochRef.current;
    const targetProfileId = activeProfileId;
    const updated = await storageService.saveProgress(newProg);
    if (epoch === profileEpochRef.current) setProgress(updated);
    if (authToken && !isGuest && targetProfileId) {
      backendService.syncAllProgressWithCloud(updated, false, Number(targetProfileId)).catch(() => {});
    }
  };

  const applyLocalReward = async (
    claim: () => Promise<{ result: boolean; progress: UserProgress }>,
  ): Promise<boolean> => {
    const epoch = profileEpochRef.current;
    const targetProfileId = activeProfileId;
    const scope = storageService.getProgressKey();
    const { result, progress: updated } = await claim();
    if (!result || epoch !== profileEpochRef.current || storageService.getProgressKey() !== scope) return false;
    setProgress(updated);
    if (authToken && !isGuest && targetProfileId) {
      backendService.syncAllProgressWithCloud(updated, false, Number(targetProfileId)).catch(() => {});
    }
    return true;
  };

  const claimMysteryReward: AppContextValue['claimMysteryReward'] = (date, stars, coins, stickerId) =>
    applyLocalReward(() => storageService.claimMysteryReward(date, stars, coins, stickerId));

  const claimLocalCoinReward: AppContextValue['claimLocalCoinReward'] = (legacyKey, itemId, coins, stars = 0) =>
    applyLocalReward(() => storageService.claimLocalCoinReward(legacyKey, itemId, coins, stars)).catch(() => false);

  const unlockDailyStreakSticker: AppContextValue['unlockDailyStreakSticker'] = stickerId =>
    applyLocalReward(() => storageService.unlockDailyStreakSticker(stickerId)).catch(() => false);

  const claimMissionRewards: AppContextValue['claimMissionRewards'] = (date, rewards, legacyKey) =>
    applyLocalReward(() =>
      storageService.claimMissionRewards(
        date, rewards, legacyKey,
        authToken && !isGuest
          ? (ids) => backendService.authorizeMissionRewards(Number(activeProfileId), date, ids)
          : undefined,
      )
    );

  const claimMissionChest: AppContextValue['claimMissionChest'] = (date, reward) =>
    applyLocalReward(() => storageService.claimMissionChest(date, reward));

  const addCoins = async (amount: number) => {
    const epoch = profileEpochRef.current;
    const targetProfileId = activeProfileId;
    const updated = await storageService.addCoins(amount);
    if (epoch === profileEpochRef.current) setProgress(updated);
    if (authToken && !isGuest && targetProfileId) {
      backendService.syncAllProgressWithCloud(updated, false, Number(targetProfileId)).catch(() => {});
    }
  };

  const spendCoins = async (
    amount: number,
    grant?: (current: UserProgress) => Partial<UserProgress>
  ): Promise<boolean> => {
    const epoch = profileEpochRef.current;
    const targetProfileId = activeProfileId;
    const success = await storageService.spendCoins(amount, grant);
    if (success) {
      const updated = await storageService.getProgress();
      if (epoch === profileEpochRef.current) setProgress(updated);
      if (authToken && !isGuest && targetProfileId) {
        backendService.syncAllProgressWithCloud(updated, false, Number(targetProfileId)).catch(() => {});
      }
    }
    return success;
  };

  const recordWrongAnswer = async (wrong: {
    id: string;
    prompt: string;
    correctOption: string;
    hint?: string;
    language?: AppLanguage;
    gameType?: import('../types').GameType;
  }) => {
    const epoch = profileEpochRef.current;
    setProgress((prev) => {
      const existing = prev.wrongAnswers || [];
      const prevTomb = prev.wrongAnswerTombstones?.[wrong.id] ?? 0;
      const now = Math.max(Date.now(), prevTomb + 1);
      const entry = { ...wrong, updatedAt: now };
      const idx = existing.findIndex((w) => w.id === wrong.id);
      const nextWrong = idx >= 0 ? existing.map((w, i) => (i === idx ? entry : w)) : [...existing, entry];
      return { ...prev, wrongAnswers: nextWrong };
    });
    await storageService.recordWrongAnswer(wrong);
    const updated = await storageService.getProgress();
    if (epoch === profileEpochRef.current) setProgress(updated);
    void backendService.syncAllProgressWithCloud(updated);
  };

  const clearWrongAnswer = async (id: string) => {
    const epoch = profileEpochRef.current;
    setProgress((prev) => {
      const removed = (prev.wrongAnswers || []).find((w) => w.id === id);
      const clearedAt = Math.max(Date.now(), (removed?.updatedAt ?? 0) + 1, (prev.wrongAnswerTombstones?.[id] ?? 0) + 1);
      return {
        ...prev,
        wrongAnswers: (prev.wrongAnswers || []).filter((w) => w.id !== id),
        wrongAnswerTombstones: { ...(prev.wrongAnswerTombstones || {}), [id]: clearedAt },
      };
    });
    await storageService.clearWrongAnswer(id);
    const updated = await storageService.getProgress();
    if (epoch === profileEpochRef.current) setProgress(updated);
    void backendService.syncAllProgressWithCloud(updated);
  };

  const prefsRef = React.useRef(preferences);
  prefsRef.current = preferences;

  const speak = React.useCallback((text: string, langOverride?: AppLanguage | (() => void), onDone?: () => void) => {
    const curPrefs = prefsRef.current;
    let effectiveLang: AppLanguage = curPrefs.language;
    let doneCb: (() => void) | undefined = onDone;
    if (typeof langOverride === 'function') {
      doneCb = langOverride;
    } else if (typeof langOverride === 'string') {
      effectiveLang = langOverride;
    }
    audioService.speak(text, effectiveLang, curPrefs.soundEnabled, doneCb);
  }, []);

  const setVoiceGender = async (gender: 'male' | 'female' | 'child'): Promise<void> => {
    setVoiceGenderState(gender);
    await audioService.setVoiceGender(gender);
  };

  const setVoiceRate = async (rate: number): Promise<void> => {
    setVoiceRateState(rate);
    await audioService.setVoiceRate(rate);
  };

  const setVoicePitch = async (pitch: number): Promise<void> => {
    setVoicePitchState(pitch);
    await audioService.setVoicePitch(pitch);
  };

  const stopSpeaking = React.useCallback(() => {
    audioService.stop();
  }, []);

  const resetProgress = async () => {
    const current = await storageService.getProgress();
    const cleanProgress: UserProgress = {
      ...DEFAULT_PROGRESS,
      childName: current.childName || '',
      firstName: current.firstName || '',
      lastName: current.lastName || '',
      dob: current.dob || '',
      hasCompletedFirstTimeName: true,
      streakDays: 1,
      lastStreakDate: getTodayDateKey(),
      completedLessons: [],
      stars: 0,
      coins: 50,
      seeds: 5,
      water: 10,
      adventureLevel: 1,
      earnedBadges: ['badge-welcome'],
      gameStats: {},
      wrongAnswers: [],
      lastActive: new Date().toISOString(),
    };
    profileEpochRef.current += 1;
    await storageService.resetUserProgress(cleanProgress.childName, {
      firstName: cleanProgress.firstName,
      lastName: cleanProgress.lastName,
      dob: cleanProgress.dob,
      hasCompletedFirstTimeName: cleanProgress.hasCompletedFirstTimeName,
    });
    const todayKey = getTodayDateKey();
    await Promise.all([
      clearDailyLockForCurrentScope('mystery'),
      clearDailyLockForCurrentScope('challenge'),
      clearDailyMissionActivity(todayKey),
      AsyncStorage.removeItem(getScopedStorageKey('@kidszone_wordbuilder_awarded', todayKey)).catch(() => {}),
      clearSanskritProgress(),
      clearMandirProgress(),
      screenWellnessService.resetAllUsageForCurrentScope(),
    ]);
    setProgress(cleanProgress);
    if (authToken && !isGuest) {
      // backendService persists a pending-reset flag and re-sends `is_reset: true` on every
      // later sync until the server acknowledges it, so an offline reset is not undone (P1-3).
      backendService.syncAllProgressWithCloud(cleanProgress, true, Number(activeProfileId)).catch(() => {});
    }
  };

  const resetAll = async () => {
    profileEpochRef.current += 1;
    await storageService.flushSaveQueue();
    const todayKey = getTodayDateKey();
    await Promise.all([
      clearDailyLockForCurrentScope('mystery'),
      clearDailyLockForCurrentScope('challenge'),
      clearDailyMissionActivity(todayKey),
      AsyncStorage.removeItem(getScopedStorageKey('@kidszone_wordbuilder_awarded', todayKey)).catch(() => {}),
      clearSanskritProgress(),
      clearMandirProgress(),
      screenWellnessService.resetAllUsageForCurrentScope(),
    ]);
    await storageService.resetAllData();
    await setDailyReminder(false, preferences.language).catch(() => {});
    await sessionService.endSession();
    await backendService.clearLocalProfiles();
    await backendService.clearGuestProfiles();
    storageService.setUser(null);
    storageService.setProfile(null);
    storageService.setPrimaryProfileId(null);
    await screenWellnessService.setScope('guest', 1);
    setActiveProfileId(1);
    setPreferences(DEFAULT_PREFERENCES);
    setProgress(DEFAULT_PROGRESS);
    setCurrentUser(null);
    setAuthToken(null);
    setSession(null);
    setIsGuest(false);
  };

  const deleteAccount = async (password?: string, otp?: string): Promise<{ success: boolean; error?: string }> => {
    const result = await authService.deleteAccount(password || '', otp);
    if (result.success) {
      await resetAll();
    }
    return result;
  };

  const completeAuthenticatedLogin = async (result: AuthResult): Promise<AuthResult> => {
    if (result.success && result.user && result.token) {
      await storageService.flushSaveQueue();
      const activeSession = await sessionService.startSession(result.token, result.user);
      await backendService.clearLocalProfiles();
      storageService.setUser(result.user.id || result.user.username);
      const updatedPrefs = await storageService.savePreferences({
        hasCompletedOnboarding: true,
        isGuest: false,
      });
      setPreferences(updatedPrefs);

      if (result.user.child_profiles && result.user.child_profiles.length > 0) {
        const normalizedProfiles: ChildProfile[] = result.user.child_profiles.map((child) => ({
          ...child,
          avatar: emojiToAvatarSlug(child.avatar),
        }));
        await AsyncStorage.setItem('@kidszone_child_profiles', JSON.stringify(normalizedProfiles)).catch(() => {});
        const firstChild = normalizedProfiles[0];
        storageService.setPrimaryProfileId(firstChild.id);
        storageService.setProfile(firstChild.id);
        setActiveProfileId(firstChild.id);
        await backendService.setActiveProfileId(firstChild.id);
      } else {
        storageService.setPrimaryProfileId(1);
        storageService.setProfile(1);
        setActiveProfileId(1);
        await backendService.setActiveProfileId(1);
      }
      await screenWellnessService.setScope(
        result.user.id || result.user.username,
        result.user.child_profiles?.[0]?.id || 1
      );

      let userProg = await storageService.getProgress();
      let firstChildAvatar: string | null = null;

      if (result.user.child_profiles && result.user.child_profiles.length > 0) {
        const firstChild = result.user.child_profiles[0];
        firstChildAvatar = firstChild.avatar || null;
        if (firstChild.nickname && (!userProg.childName || userProg.childName === 'Little' || userProg.childName === 'Little Star')) {
          userProg = await storageService.saveProgress({ childName: firstChild.nickname, hasCompletedFirstTimeName: true });
        }
        const initialAvatarUpdate = mergeServerAvatar(userProg, null, firstChildAvatar);
        if (initialAvatarUpdate) {
          userProg = await storageService.saveProgress(initialAvatarUpdate);
        }
        if (firstChild.age_group) {
          const prefsWithAge = await storageService.savePreferences({ ageGroup: firstChild.age_group });
          setPreferences(prefsWithAge);
        }
      }
      setProgress(userProg);
      // Set auth state only after profile, preferences, and progress are populated so /home never renders stale data.
      setIsGuest(false);
      setSession(activeSession);
      setCurrentUser(result.user);
      setAuthToken(result.token);

      profileEpochRef.current += 1;
      const syncEpoch = profileEpochRef.current;
      const targetChildId = result.user.child_profiles?.[0]?.id;
      const expectedProfileId = Number(targetChildId || 1);
      backendService
        .syncAllProgressWithCloud(userProg, false, targetChildId, { includeAvatar: false })
        .then((serverState) =>
          reconcileServerSync(syncEpoch, expectedProfileId, serverState, {
            pullAvatar: true,
            fallbackProfileAvatar: firstChildAvatar,
            adoptServerCoinsWhenFresh: true,
          })
        )
        .catch(() => {});
    }
    return result;
  };

  const login = async (payload: LoginPayload): Promise<AuthResult> => {
    const result = await authService.login(payload);
    return completeAuthenticatedLogin(result);
  };

  const loginWithGoogle = async (idToken: string): Promise<AuthResult> => {
    // The sign-in screen states the parental consent next to the Google button.
    const result = await authService.loginWithGoogle(idToken, true);
    return completeAuthenticatedLogin(result);
  };

  const registerUser = async (
    payload: RegisterPayload,
    options?: { carryOverGuestProgress?: boolean }
  ): Promise<AuthResult> => {
    const wasGuest = isGuest;
    const shouldCarryGuest = wasGuest && (options?.carryOverGuestProgress ?? true);
    const result = await authService.register(payload);
    if (result.success && result.user && result.token) {
      await storageService.flushSaveQueue();
      if (shouldCarryGuest) {
        // Move guest progress once into the new account so it never leaks back into future guest or new-user sessions.
        await Promise.all([
          clearDailyLockForCurrentScope('mystery'),
          clearDailyLockForCurrentScope('challenge'),
          AsyncStorage.removeItem('@kidszone_progress').catch(() => {}),
          backendService.clearGuestProfiles(),
        ]);
      }
      const activeSession = await sessionService.startSession(result.token, result.user);
      await backendService.clearLocalProfiles();
      storageService.setUser(result.user.id || result.user.username);
      const updatedPrefs = await storageService.savePreferences({
        hasCompletedOnboarding: true,
        isGuest: false,
      });
      setPreferences(updatedPrefs);

      // Bind the real ChildProfile ID created by the backend
      let activeChildId: number | string = 1;
      if (result.user.child_profiles && result.user.child_profiles.length > 0) {
        const firstChild = result.user.child_profiles[0];
        activeChildId = firstChild.id;
        storageService.setPrimaryProfileId(firstChild.id);
        storageService.setProfile(firstChild.id);
        setActiveProfileId(firstChild.id);
        await backendService.setActiveProfileId(firstChild.id);
      } else {
        storageService.setPrimaryProfileId(1);
        storageService.setProfile(1);
        setActiveProfileId(1);
        await backendService.setActiveProfileId(1);
      }
      await screenWellnessService.setScope(result.user.id || result.user.username, activeChildId);
      if (!shouldCarryGuest) {
        await screenWellnessService.resetAllUsageForCurrentScope();
      }

      // Carry over guest progress only when the user opted to keep their active guest session
      const guestStars = shouldCarryGuest && progress?.stars ? progress.stars : 0;
      const guestAdventure = shouldCarryGuest && progress?.adventureLevel ? progress.adventureLevel : 1;
      const guestLessons = shouldCarryGuest && progress?.completedLessons ? progress.completedLessons : [];
      const guestBadges = shouldCarryGuest && progress?.earnedBadges?.length ? progress.earnedBadges : ['badge-welcome'];
      const guestAvatar = shouldCarryGuest && progress?.currentAvatar ? progress.currentAvatar : DEFAULT_PROGRESS.currentAvatar;
      const guestUnlockedAvatar =
        shouldCarryGuest && progress?.unlockedAvatarItems?.length
          ? progress.unlockedAvatarItems
          : DEFAULT_PROGRESS.unlockedAvatarItems;
      const freshProgress: UserProgress = {
        ...DEFAULT_PROGRESS,
        // The child's name only: the parent's account name never belongs in these fields.
        childName: payload.child_nickname?.trim() || 'Little Star',
        firstName: payload.child_nickname?.trim() || '',
        lastName: '',
        dob: '',
        hasCompletedFirstTimeName: true,
        streakDays: shouldCarryGuest && progress?.streakDays ? progress.streakDays : 1,
        lastStreakDate: getTodayDateKey(),
        completedLessons: guestLessons,
        stars: guestStars,
        ...guestCoinCarryOver(shouldCarryGuest ? progress : null),
        seeds: shouldCarryGuest && typeof progress?.seeds === 'number' ? progress.seeds : 5,
        water: shouldCarryGuest && typeof progress?.water === 'number' ? progress.water : 10,
        adventureLevel: guestAdventure,
        earnedBadges: guestBadges,
        currentAvatar: guestAvatar,
        unlockedAvatarItems: guestUnlockedAvatar,
        unlockedStickers:
          shouldCarryGuest && progress?.unlockedStickers?.length
            ? progress.unlockedStickers
            : DEFAULT_PROGRESS.unlockedStickers,
        placedStickers:
          shouldCarryGuest && progress?.placedStickers?.length
            ? progress.placedStickers
            : DEFAULT_PROGRESS.placedStickers,
        // Coin-shop purchases were paid for (the coins carry over above), so they carry over too.
        unlockedSceneBackdrops:
          shouldCarryGuest && progress?.unlockedSceneBackdrops?.length
            ? progress.unlockedSceneBackdrops
            : DEFAULT_PROGRESS.unlockedSceneBackdrops,
        gardenDecorations:
          shouldCarryGuest && progress?.gardenDecorations?.length
            ? progress.gardenDecorations
            : DEFAULT_PROGRESS.gardenDecorations,
        gardenPlants:
          shouldCarryGuest && progress?.gardenPlants?.length
            ? progress.gardenPlants
            : DEFAULT_PROGRESS.gardenPlants,
        lastMysteryClaimDate: shouldCarryGuest ? progress?.lastMysteryClaimDate : undefined,
        mysteryRewardsClaimedCount: shouldCarryGuest ? progress?.mysteryRewardsClaimedCount : 0,
        lastChallengeDate: shouldCarryGuest ? progress?.lastChallengeDate : undefined,
        lastChallengeScore: shouldCarryGuest ? progress?.lastChallengeScore : undefined,
        lastChallengeTotal: shouldCarryGuest ? progress?.lastChallengeTotal : undefined,
        lastMissionChestDate: shouldCarryGuest ? progress?.lastMissionChestDate : undefined,
        lastSpinDate: shouldCarryGuest ? progress?.lastSpinDate : '',
        gameStats: shouldCarryGuest && progress?.gameStats ? progress.gameStats : {},
        wrongAnswers: [],
        lastActive: new Date().toISOString(),
      };
      await storageService.overwriteProgress(freshProgress);
      setProgress(freshProgress);

      const initialProfile: ChildProfile = {
        id: typeof activeChildId === 'number' ? activeChildId : parseInt(String(activeChildId), 10) || 1,
        nickname: payload.child_nickname || freshProgress.childName || 'Little Star',
        age_group: (payload.child_age_group as AgeGroup) || '2-4',
        avatar: emojiToAvatarSlug(DEFAULT_PROGRESS.currentAvatar?.character),
        created_at: new Date().toISOString(),
      };
      await Promise.all([
        AsyncStorage.setItem('@kidszone_child_profiles', JSON.stringify([initialProfile])).catch(() => {}),
        AsyncStorage.setItem('@kidszone_active_profile_id', String(activeChildId)).catch(() => {}),
      ]);

      if (payload.child_age_group) {
        const group: AgeGroup = payload.child_age_group;
        const prefsWithAge = await storageService.savePreferences({ ageGroup: group });
        setPreferences(prefsWithAge);
      }

      setIsGuest(false);
      setSession(activeSession);
      setCurrentUser(result.user);
      setAuthToken(result.token);

      // Immediately sync initial progress to cloud with the bound profile ID
      backendService.syncAllProgressWithCloud(freshProgress, false, Number(activeChildId)).catch(() => {});
    }
    return result;
  };

  const switchProfile = async (
    profileId: number | string,
    newAgeGroup?: AgeGroup,
    nickname?: string
  ): Promise<UserProgress> => {
    profileEpochRef.current += 1;
    const syncEpoch = profileEpochRef.current;
    await storageService.flushSaveQueue();
    setActiveProfileId(profileId);
    storageService.setProfile(profileId);
    await screenWellnessService.setScope(currentUser?.id || currentUser?.username || 'guest', profileId);
    await backendService.setActiveProfileId(
      typeof profileId === 'number' ? profileId : parseInt(String(profileId), 10) || 1
    );

    if (newAgeGroup) {
      await storageService.savePreferences({ ageGroup: newAgeGroup });
      setPreferences((prev) => ({ ...prev, ageGroup: newAgeGroup }));
    }

    let profProgress = await storageService.getProgress();
    if ((!profProgress.childName || profProgress.childName === 'Little' || profProgress.childName === 'Little Star') && nickname) {
      profProgress = await storageService.saveProgress({
        childName: nickname,
        hasCompletedFirstTimeName: true,
      });
    }
    setProgress(profProgress);
    const expectedProfileId = Number(profileId);
    if (authToken && !isGuest && Number.isFinite(expectedProfileId) && expectedProfileId > 0) {
      const hasPendingAvatar = await backendService.hasPendingAvatarSync(expectedProfileId);
      backendService
        .syncAllProgressWithCloud(profProgress, false, expectedProfileId, { includeAvatar: hasPendingAvatar })
        .then((serverState) =>
          reconcileServerSync(syncEpoch, expectedProfileId, serverState, {
            pullAvatar: !hasPendingAvatar,
          })
        )
        .catch(() => {});
    }
    return profProgress;
  };

  const logoutUser = async (allDevices: boolean = false): Promise<void> => {
    if (isLoggingOutRef.current) return;
    isLoggingOutRef.current = true;
    try {
      profileEpochRef.current += 1;
      await storageService.flushSaveQueue();
      // Best-effort flush of offline child profile outbox before invalidating auth tokens.
      try {
        await Promise.race([
          backendService.flushOutbox(),
          new Promise<void>((resolve) => setTimeout(resolve, 3500)),
        ]);
      } catch {}
      await sessionService.endSession(allDevices);
      await backendService.clearLocalProfiles();
      await backendService.clearGuestProfiles();
      storageService.setUser(null);
      storageService.setProfile(null);
      storageService.setPrimaryProfileId(null);
      await screenWellnessService.setScope('guest', 1);
      setActiveProfileId(1);
      setCurrentUser(null);
      setAuthToken(null);
      setSession(null);
      setIsGuest(false);
      setProgress(DEFAULT_PROGRESS);
      try {
        await storageService.savePreferences({ isGuest: false });
      } catch {}
    } finally {
      isLoggingOutRef.current = false;
    }
  };

  logoutUserRef.current = logoutUser;

  const settingsContextValue = React.useMemo<SettingsContextValue>(
    () => ({
      language: preferences.language,
      ageGroup: preferences.ageGroup,
      soundEnabled: preferences.soundEnabled,
      hasCompletedOnboarding: preferences.hasCompletedOnboarding,
      hasSeenLanguageTutorial: Boolean(preferences.hasSeenLanguageTutorial),
      t,
      setLanguage,
      markLanguageTutorialSeen,
      setAgeGroup,
      toggleSound,
      finishOnboarding,
      voiceGender,
      setVoiceGender,
      voiceRate,
      setVoiceRate,
      voicePitch,
      setVoicePitch,
      speak,
      stopSpeaking,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      preferences.language,
      preferences.ageGroup,
      preferences.soundEnabled,
      preferences.hasCompletedOnboarding,
      preferences.hasSeenLanguageTutorial,
      voiceGender,
      voiceRate,
      voicePitch,
    ]
  );

  const authContextValue = React.useMemo<AuthContextValue>(
    () => ({
      isLoading,
      currentUser,
      authToken,
      session,
      isAuthenticated: !!authToken,
      isGuest,
      activeProfileId,
      switchProfile,
      continueAsGuest,
      login,
      loginWithGoogle,
      registerUser,
      logoutUser,
      deleteAccount,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isLoading, currentUser, authToken, session, isGuest, activeProfileId]
  );

  const progressContextValue = React.useMemo<ProgressContextValue>(
    () => ({
      progress,
      completeLesson,
      recordScore,
      recordCreativeCompletion,
      syncBadgeRewards,
      updateProgress,
      addCoins,
      claimMysteryReward,
      claimLocalCoinReward,
      unlockDailyStreakSticker,
      claimMissionRewards,
      claimMissionChest,
      spendCoins,
      recordWrongAnswer,
      clearWrongAnswer,
      resetProgress,
      resetAll,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [progress]
  );

  const contextValue = React.useMemo<AppContextValue>(
    () => ({
      ...settingsContextValue,
      ...authContextValue,
      ...progressContextValue,
    }),
    [settingsContextValue, authContextValue, progressContextValue]
  );

  return (
    <AuthContext.Provider value={authContextValue}>
      <SettingsContext.Provider value={settingsContextValue}>
        <ProgressContext.Provider value={progressContextValue}>
          <AppContext.Provider value={contextValue}>
            {children}
          </AppContext.Provider>
        </ProgressContext.Provider>
      </SettingsContext.Provider>
    </AuthContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('useSettings must be used within an AppProvider');
  return context;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AppProvider');
  return context;
};

export const useProgress = () => {
  const context = useContext(ProgressContext);
  if (!context) throw new Error('useProgress must be used within an AppProvider');
  return context;
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
