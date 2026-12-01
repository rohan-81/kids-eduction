import type { EarnedCertificateRecord, UserProgress } from '../types';
import type { CloudSyncResponse } from '../types/api';
import { normalizeAvatarEmoji } from './avatarHelper';
import { evaluateEarnedCertificates } from '../data/certificatesData';

export type ServerMergedFields = Pick<
  UserProgress,
  'coins' | 'stars' | 'adventureLevel' | 'completedLessons' | 'coinsSpentTotal'
> & { earnedCertificates?: EarnedCertificateRecord[] };

/**
 * Merges the authoritative state returned by POST /api/sync/ into local progress, using the
 * same monotonic rules as the server (max for counters, union for completed lessons).
 * Returns the fields to save, or null when nothing changed (or there is no server state).
 */
export function mergeServerProgress(
  local: Pick<UserProgress, 'coins' | 'stars' | 'adventureLevel' | 'completedLessons' | 'coinsSpentTotal'> &
    Partial<Pick<UserProgress, 'earnedCertificates' | 'gameStats'>>,
  server: CloudSyncResponse | null | undefined,
  options?: { adoptServerCoinsWhenFresh?: boolean }
): ServerMergedFields | null {
  if (!server?.wallet) return null;
  const localLessons = local.completedLessons || [];
  const serverLessons = (server.lessons || []).map((l) => l.lesson_slug).filter((s): s is string => !!s);
  const localSpent = local.coinsSpentTotal || 0;
  const serverSpent = Number(server.coins_spent_total) || 0;
  const coinsSpentTotal = Math.max(localSpent, serverSpent);
  const serverCoins = Number(server.wallet.total_coins) || 0;
  const isFreshUntouched =
    Boolean(options?.adoptServerCoinsWhenFresh) &&
    (local.coins ?? 50) === 50 &&
    localSpent === 0 &&
    localLessons.length === 0;

  const localCerts = Array.isArray(local.earnedCertificates) ? local.earnedCertificates : [];
  const serverCerts: EarnedCertificateRecord[] = Array.isArray(server.certificates)
    ? server.certificates
        .filter((c) => c && typeof c.id === 'string' && c.id)
        .map((c) => ({
          id: c.id,
          earnedAt: c.earned_at || new Date().toISOString(),
          serialNumber: c.serial_number || '',
        }))
    : [];

  const certById = new Map<string, EarnedCertificateRecord>();
  for (const c of serverCerts) {
    certById.set(c.id, c);
  }
  for (const c of localCerts) {
    if (!certById.has(c.id)) {
      certById.set(c.id, c);
    }
  }

  const mergedBase = {
    coins: isFreshUntouched ? serverCoins : Math.max(local.coins || 0, serverCoins),
    stars: Math.max(local.stars || 0, Number(server.wallet.total_stars) || 0),
    adventureLevel: Math.max(local.adventureLevel || 1, Number(server.adventure_level) || 1),
    completedLessons: Array.from(new Set([...localLessons, ...serverLessons])),
    // Another device's purchases raise the shared lifetime counter; adopt it so this device's
    // next spend is counted on top of it rather than ignored.
    coinsSpentTotal,
  };

  const mergedCerts =
    server.certificates !== undefined || localCerts.length > 0
      ? evaluateEarnedCertificates(
          { ...mergedBase, gameStats: local.gameStats },
          Array.from(certById.values()),
          server.child_profile_id || '01'
        )
      : undefined;

  const merged: ServerMergedFields = {
    ...mergedBase,
    ...(mergedCerts !== undefined ? { earnedCertificates: mergedCerts } : {}),
  };

  const certsChanged =
    mergedCerts !== undefined &&
    (mergedCerts.length !== localCerts.length ||
      mergedCerts.some((c, idx) => localCerts[idx]?.id !== c.id || localCerts[idx]?.serialNumber !== c.serialNumber));

  const changed =
    merged.coins !== local.coins ||
    merged.stars !== local.stars ||
    merged.adventureLevel !== local.adventureLevel ||
    merged.coinsSpentTotal !== localSpent ||
    merged.completedLessons.length !== localLessons.length ||
    certsChanged;
  return changed ? merged : null;
}

/**
 * Merges the child's persisted server avatar and unlocked Avatar Studio items
 * into local progress without letting a fresh device default overwrite them.
 */
export function mergeServerAvatar(
  local: Partial<UserProgress>,
  server: CloudSyncResponse | null | undefined,
  fallbackProfileAvatar?: string | null
): Partial<UserProgress> | null {
  const sv = server?.avatar;
  const serverBase = typeof sv?.base_avatar === 'string' ? sv.base_avatar.trim() : '';
  const serverHat = typeof sv?.equipped_hat === 'string' ? sv.equipped_hat : '';
  const serverAcc = typeof sv?.equipped_backpack === 'string' ? sv.equipped_backpack : '';
  const serverUnlocked = Array.isArray(sv?.unlocked_items)
    ? sv.unlocked_items.filter((x): x is string => typeof x === 'string' && x.length > 0)
    : [];

  const fallbackClean = typeof fallbackProfileAvatar === 'string' ? fallbackProfileAvatar.trim() : '';
  const hasFallbackAvatar = fallbackClean.length > 0 && fallbackClean !== 'fox';
  const serverIsExplicitFox = serverBase === '🦊' || (serverBase === 'fox' && Boolean(sv?.updated_at) && !hasFallbackAvatar);

  const hasAuthoritativeServerAvatar = Boolean(
    sv &&
      ((serverBase.length > 0 && serverBase !== 'fox') ||
        serverIsExplicitFox ||
        serverHat.length > 0 ||
        serverAcc.length > 0 ||
        serverUnlocked.length > 0)
  );

  if (!hasAuthoritativeServerAvatar && !hasFallbackAvatar) return null;

  const localChar = local.currentAvatar?.character || '🦁';
  const localHat = local.currentAvatar?.hat || '';
  const localAcc = local.currentAvatar?.accessory || '';

  const nextChar =
    serverBase.length > 0 && (serverBase !== 'fox' || serverIsExplicitFox || !hasFallbackAvatar)
      ? normalizeAvatarEmoji(serverBase)
      : hasFallbackAvatar
        ? normalizeAvatarEmoji(fallbackClean)
        : localChar;
  const nextHat = hasAuthoritativeServerAvatar ? serverHat : localHat;
  const nextAcc = hasAuthoritativeServerAvatar ? serverAcc : localAcc;

  const localUnlocked = Array.isArray(local.unlockedAvatarItems) ? local.unlockedAvatarItems : [];
  const mergedUnlocked =
    serverUnlocked.length > 0
      ? Array.from(new Set([...localUnlocked, ...serverUnlocked]))
      : localUnlocked;

  const avatarChanged = nextChar !== localChar || nextHat !== localHat || nextAcc !== localAcc;
  const unlockedChanged = mergedUnlocked.length !== localUnlocked.length;
  if (!avatarChanged && !unlockedChanged) return null;

  return {
    currentAvatar: {
      character: nextChar,
      hat: nextHat,
      accessory: nextAcc,
    },
    ...(unlockedChanged ? { unlockedAvatarItems: mergedUnlocked } : {}),
  };
}
