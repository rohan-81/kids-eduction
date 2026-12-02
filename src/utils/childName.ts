import type { UserProgress } from '../types';

type NameFields = Partial<Pick<UserProgress, 'childName' | 'firstName' | 'lastName'>>;

/** Names the app fills in by itself; a real profile nickname always beats them. */
const PLACEHOLDER_NAMES = new Set(['little', 'little star', 'little learner', 'little champion']);

const isRealName = (name: string) => name.length > 0 && !PLACEHOLDER_NAMES.has(name.toLowerCase());

/**
 * The child's name for greetings, the avatar studio and certificates.
 * `childName` is what every rename updates, so it comes first; then the account's profile nickname;
 * then the first/last name typed in the avatar studio. The parent's account name is never used.
 */
export function resolveChildName(progress: NameFields, profileNickname?: string | null): string {
  const childName = progress.childName?.trim() ?? '';
  const nickname = profileNickname?.trim() ?? '';
  const typedName = [progress.firstName, progress.lastName].map((n) => n?.trim()).filter(Boolean).join(' ');
  return [childName, nickname, typedName].find(isRealName) ?? (childName || nickname || typedName);
}

/**
 * Sign-up used to store the parent's name in the child's first/last name. True when that happened
 * and the child's own name is known, so the two fields can safely be cleared.
 */
export function isParentNameInChildFields(
  progress: NameFields,
  parent: { first_name?: string | null } | null | undefined
): boolean {
  const parentName = parent?.first_name?.trim().toLowerCase();
  const childName = progress.childName?.trim().toLowerCase() ?? '';
  return (
    Boolean(parentName) &&
    progress.firstName?.trim().toLowerCase() === parentName &&
    isRealName(childName) &&
    !childName.startsWith(parentName as string)
  );
}
