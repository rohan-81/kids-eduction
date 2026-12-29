/**
 * P3 "Cloud Glass" UI kit. Tokens: src/theme/cloudTheme.ts. Mockups: design/redesign-concepts/P3/.
 *
 * Screen recipe:
 *   <View style={{ flex: 1 }}>
 *     <AppGlobalBackground />                      // lavender sky (default for every screen)
 *     <Header title="Settings" />                  // round glass back button + centered title
 *     <ScrollView contentContainerStyle={{ paddingHorizontal: cloudSpace.screen, gap: cloudSpace.card, paddingBottom: 130 }}>
 *       <HighlightHeadline before="આજે શું " highlight="શીખીશું?" />
 *       <IndigoBanner tag="Class 1-2" title="Level 4 · Explorer" progress={0.6} progressLabel="12/20" art={<Image .../>} />
 *       <GlassCard tint="peach" onPress={...}>...</GlassCard>
 *       <PeachButton label="Play" icon="play" iconCircle fullWidth onPress={...} />
 *     </ScrollView>
 *     <BottomNav activeTab="home" />               // floating navy pill (hide in lessons/games/players/parent area)
 *   </View>
 *
 * Rules: one IndigoBanner per screen; 1-2 pieces of 3D art per screen; text >= 15 for kids;
 * tap targets >= 48; one soft shadow (cloudShadow.*); use CloudText / cloudFont() for type
 * and never add fontWeight on top of a Cloud font family.
 *
 * Components & key props
 *  - CloudText            variant (h1|h2|h3|title|body|bodyStrong|small|label|button|buttonSm|number), weight, color, size, align, lang
 *  - GlassCard            tint (glass|lav|blue|peach|mint|sun|rose), radius, padding, shadow, onPress
 *  - IndigoBanner         tag, title, subtitle, progress (0..1), progressLabel, art, onPress
 *  - ProgressBar          value (0..1), tone (banner|light), height
 *  - PeachButton / NavyButton / GhostButton   label, onPress, icon, iconCircle, trailingIcon, size (md|sm), fullWidth, disabled, loading
 *  - RoundButton          icon, tone (navy|white|peach), size (md 48|lg 64|play 84), accessibilityLabel
 *  - RoundArrowButton     direction (left|right), tone, size, onPress
 *  - Chip / ChipRow       label, selected, onPress / items, selected, onSelect, scroll
 *  - Segmented            items, selected, onSelect (navy selected segment on a glass track)
 *  - CloudToggle          value, onValueChange (indigo 52x30)
 *  - ProgressRing         value, total, tone (peach|green|indigo), size, label  -> "2/5" badge
 *  - CategoryBubble       label, art, onPress, selected (72 white circle + label)
 *  - HighlightHeadline    before, highlight, after, color (peach|lav|mint|sun), size (h1|h2)
 *  - StatPill / CoinIcon  kind (coin|star|heart|custom), value, onPress
 *  - SearchBar            TextInput props + icon, right (also the standard 58px input)
 *  - ListGroup / ListRow  title / title, subtitle, icon, iconTint, value, toggle, chevron, danger, onPress
 *  - PromptPill           caption, text, highlight, onSpeak
 *  - GlassModal           visible, onClose, title, subtitle, art, dismissOnBackdrop, overlay
 *  - BottomSheet          visible, onClose, title, subtitle
 *  - RewardPopup          visible, title, subtitle, note, art, tiles[{label,value,art,tint}], primary, secondary
 *  - PlusChip             value, visible ("+10" coin chip)
 *  - GameHud / HudPill / RoundTracker   hearts{left,max}, coins, onPause, rounds[]
 *  - CloudIcon            name, size, color (Lucide-style line icons)
 *  - CloudPressable / CloudEntrance / CloudFloat / GradientFill / GlassEdge   motion & surface primitives
 *  - CloudSky             the background (used by AppGlobalBackground)
 */
export * from './primitives';
export * from './CloudIcon';
export * from './CloudText';
export * from './GlassCard';
export * from './IndigoBanner';
export * from './CloudButtons';
export * from './Chips';
export * from './Badges';
export * from './Rows';
export * from './GlassModal';
export * from './RewardPopup';
export * from './GameHud';
export * from './CloudSky';
