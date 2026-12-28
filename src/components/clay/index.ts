/**
 * Toy-box Clay UI kit (A2 redesign). How to apply it consistently:
 *
 * - Colours: import `clayTones`, `clayInk` from src/theme/clayTheme. Text is clayInk.ink (headings)
 *   or clayInk.sub (secondary), never pure black. Minimum text 15 dp; headings 20-24 dp, weight 900.
 * - Background: <AppGlobalBackground /> is the clay sky by default; screens add nothing else.
 * - Surfaces: ClayBlock (any tile/card, pressable or not), ClayCard (legacy tinted bubble card),
 *   ClayStatPill (icon + number), ClayChip (tags/filters/tabs), ClayModal (dialogs),
 *   ClayRewardModal (level complete / reward).
 * - Buttons: ClayButton (pill; tone 'green' = go/next, 'orange'/'button' = play, 'sky' = info,
 *   'purple' = stories/extra, 'coral' = listen/attention, 'white' = secondary), ClayIconButton (round).
 * - Game HUD: ClayProgressBar, ClayHeartRow, ClayStatPill.
 * - Motion: everything presses in (squash 0.96 + lip) and springs back. Use ClayEntrance for a one-shot
 *   staggered fade-rise; ClaySparkle for twinkles. Idle loops must stop when useReduceMotion() is true
 *   or the screen is not active (useScreenActive).
 * - Android performance: one shadow layer per block (or a darker bottom lip view); no blur, no
 *   elevation stacks, gradients via a single react-native-svg Rect.
 * - Plain TouchableOpacity buttons can use clayButtonFace(tone) + clayButtonText(tone); modal sheets
 *   can use clayModal.overlay / clayModal.card.
 */
export { ClayButton, resolveClayButtonTone } from './ClayButton';
export type { ClayButtonProps } from './ClayButton';
export { ClayCard } from './ClayCard';
export type { ClayCardProps } from './ClayCard';
export { ImageFrame } from './ImageFrame';
export type { ImageFrameProps } from './ImageFrame';
export { ProgressRing } from './ProgressRing';
export type { ProgressRingProps } from './ProgressRing';
export { ClayBlock } from './ClayBlock';
export type { ClayBlockProps } from './ClayBlock';
export { ClaySky } from './ClaySky';
export type { ClaySkyProps } from './ClaySky';
export { ClaySparkle } from './ClaySparkle';
export type { ClaySparkleProps } from './ClaySparkle';
export { ClayEntrance } from './ClayEntrance';
export type { ClayEntranceProps } from './ClayEntrance';
export { ClayStatPill } from './ClayStatPill';
export type { ClayStatPillProps } from './ClayStatPill';
export { ClayIconButton } from './ClayIconButton';
export type { ClayIconButtonProps } from './ClayIconButton';
export { ClayChip } from './ClayChip';
export type { ClayChipProps } from './ClayChip';
export { ClayProgressBar } from './ClayProgressBar';
export type { ClayProgressBarProps } from './ClayProgressBar';
export { ClayHeartRow } from './ClayHeartRow';
export type { ClayHeartRowProps } from './ClayHeartRow';
export { ClayModal } from './ClayModal';
export type { ClayModalProps } from './ClayModal';
export { ClayRewardModal } from './ClayRewardModal';
export type { ClayRewardModalProps, ClayRewardItem } from './ClayRewardModal';
