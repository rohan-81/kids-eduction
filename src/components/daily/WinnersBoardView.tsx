import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
import { dailyAlias, dailyBoardCopy, dailyLeagueLevels, dailyUiCopy } from '../../data/dailyBoardCopy';
import { dailyGameTitle, dailyQuestion } from '../../data/dailyGameContent';
import type { DailyAward, DailyHistoryItem, DailyTrophy } from '../../services/dailyGameApi';
import type { DailyResults } from '../../services/dailyGameStorage';
import type { LocalAwareWinner } from '../../utils/dailyBoardLocal';
import { dailyGameTheme, goldenGameTheme } from '../../theme/dailyGameTheme';
import type { AgeGroup, AppLanguage } from '../../types';
import { availableDailyGames, dailyClock, goldenGame, type DailyGame } from '../../utils/dailyGames';
import { CalendarArt } from '../art3d/Art3D';
import { REWARD_ART } from '../../utils/imageHelper';
import { formatNumberDigits } from '../../utils/languageData';

const DISPLAY_ORDER: DailyGame[] = ['scale', 'count', 'picture', 'riddle', 'story', 'map', 'festival'];

interface Props {
  language: AppLanguage;
  ageGroup: AgeGroup;
  subTab: 'today' | 'yesterday' | 'trophies';
  onSelectSubTab: (tab: 'today' | 'yesterday' | 'trophies') => void;
  winners?: LocalAwareWinner[];
  myDisplayName?: string;
  trophies?: DailyTrophy[];
  awards?: DailyAward[];
  history?: DailyHistoryItem[];
  todayResults?: DailyResults;
  winnersLoading?: boolean;
  winnersError?: boolean;
  onRetryWinners?: () => void;
  reminderEnabled: boolean;
  reminderAvailable?: boolean;
  reminderError?: string;
  onToggleReminder: (val: boolean) => void;
  countdown: { hours: string; minutes: string; seconds: string };
}

export function WinnersBoardView({
  language, ageGroup, subTab, onSelectSubTab, winners = [], myDisplayName, trophies = [], awards = [], history = [], todayResults = {}, winnersLoading, winnersError, onRetryWinners, reminderEnabled, reminderAvailable = true, reminderError, onToggleReminder, countdown,
}: Props) {
  const router = useRouter();
  const compact = useWindowDimensions().width < 380;
  const [expandedGame, setExpandedGame] = useState<string | null>(null);
  const copy = dailyBoardCopy[language];
  const ui = dailyUiCopy[language];
  const clock = dailyClock();
  const allowed = availableDailyGames(ageGroup);
  const games = DISPLAY_ORDER.filter(item => allowed.includes(item));
  const targetDay = subTab === 'yesterday' ? clock.day - 1 : clock.day;
  const winnerMap = new Map(winners.map(item => [item.game, item]));
  const tomorrowGolden = goldenGame(clock.day + 1, ageGroup);

  return (
    <View style={styles.container}>
      {/* Purple Countdown Hero (Solid deep purple + layered SVG waves, safe across all browsers) */}
      <View style={[styles.heroCard, compact && styles.heroCardCompact]}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 150">
            <Path d="M0,90 Q140,45 280,105 T400,75 L400,150 L0,150 Z" fill="#3B0764" opacity="0.6" />
            <Circle cx="355" cy="30" r="54" fill="#FDE047" opacity="0.16" />
            <Circle cx="46" cy="126" r="46" fill="#C4B5FD" opacity="0.18" />
          </Svg>
        </View>
        <Image source={REWARD_ART.trophy} style={[styles.heroTrophy, compact && styles.heroTrophyCompact]} contentFit="contain" />
        <View style={styles.heroCenter}>
          <Text style={styles.heroLabel}>{ui.gamesEndIn}</Text>
          <View style={styles.timerRow}>
            {[countdown.hours, countdown.minutes, countdown.seconds].map((part, idx) => (
              <View key={idx} style={styles.timerGroup}>
                <View style={styles.timerBox}>
                  <Text style={styles.timerText}>{formatNumberDigits(part, language)}</Text>
                </View>
                {idx < 2 && <Text style={styles.colon}>:</Text>}
              </View>
            ))}
          </View>
          <View style={styles.tomorrowBannerPill}>
            <Text style={styles.tomorrowBannerText}>{ui.newWinnersTomorrow}</Text>
          </View>
        </View>
      </View>

      {/* 3 Sub-Tabs (Img 6) */}
      <View style={styles.tabBar}>
        {([
          ['today', `${ui.todayWinners} (${formatNumberDigits(games.length, language)})`],
          ['yesterday', `${ui.yesterdayWinners} (${formatNumberDigits(games.length, language)})`],
          ['trophies', ui.myRewards],
        ] as const).map(([key, label]) => (
          <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: subTab === key }}
            style={[styles.tabPill, subTab === key && styles.tabPillActive]}
            onPress={() => onSelectSubTab(key)}>
            <Text style={[styles.tabText, subTab === key && styles.tabTextActive]} numberOfLines={1}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {subTab === 'trophies' ? (
        <View style={styles.list}>
          {awards.map(item => {
            const titles = {
              win_badge: { gu: 'જીતનું બૅજ', hi: 'जीत का बैज', en: 'Win badge' },
              league_badge: { gu: 'લીગ પ્રમોશન', hi: 'लीग में प्रमोशन', en: 'League promotion' },
              league_trophy: { gu: 'સાપ્તાહિક લીગ ટ્રોફી', hi: 'साप्ताहिक लीग ट्रॉफ़ी', en: 'Weekly league trophy' },
            };
            if (!(item.kind in titles)) return null;
            const detail = item.kind === 'win_badge' ? formatNumberDigits(item.points, language) : dailyLeagueLevels[language][item.level];
            return <View key={item.kind + ':' + item.day + ':' + item.points} style={[styles.gameCard, styles.mineCard]}>
              <Image source={item.kind === 'league_trophy' ? REWARD_ART.trophy : REWARD_ART.medal} style={styles.medalIcon} contentFit="contain" />
              <View style={styles.flexOne}>
                <Text style={styles.gameTitle}>{titles[item.kind][language]}</Text>
                <Text style={styles.winnerMeta}>{detail}</Text>
              </View>
            </View>;
          })}
          {trophies.length ? trophies.map(item => (
            <View key={`${item.day}:${item.game}`} style={[styles.gameCard, styles.mineCard]}>
              <Image source={REWARD_ART.medal} style={styles.medalIcon} contentFit="contain" />
              <View style={styles.flexOne}>
                <Text style={styles.gameTitle}>{dailyGameTitle(item.game, language)}</Text>
                <Text style={styles.winnerMeta}>⭐ {formatNumberDigits(item.points, language)} {copy.points}</Text>
              </View>
            </View>
          )) : winners.filter(w => w.is_mine).length ? winners.filter(w => w.is_mine).map(item => (
            <View key={item.game} style={[styles.gameCard, styles.mineCard]}>
              <Image source={REWARD_ART.trophy} style={styles.medalIcon} contentFit="contain" />
              <View style={styles.flexOne}>
                <Text style={styles.gameTitle}>{dailyGameTitle(item.game, language)}</Text>
                <Text style={styles.winnerMeta}>
                  {ui.youBadge} · ⭐ {formatNumberDigits(item.winner?.points ?? 0, language)} {copy.points}
                </Text>
              </View>
            </View>
          )) : awards.length || history.length ? null : <Text style={styles.emptyBox}>{copy.empty}</Text>}

          {history.length > 0 && (
            <View style={styles.historyBlock}>
              <Text style={styles.sectionSubTitle}>{ui.recentHistoryTitle}</Text>
              {history.slice(0, 12).map(h => (
                <View key={`${h.day}:${h.game}`} style={styles.historyRow}>
                  <Image source={dailyGameTheme[h.game].art} style={styles.gameArt} contentFit="contain" />
                  <View style={styles.flexOne}>
                    <Text style={styles.winnerAlias}>{dailyGameTitle(h.game, language)}</Text>
                    <Text style={styles.historyMeta}>
                      ★ {formatNumberDigits(h.points, language)} {copy.points} · {formatNumberDigits(h.stars, language)} ⭐ · +{formatNumberDigits(h.coins, language)} {ui.coinsLabel}
                      {h.time_ms ? ` · ${formatNumberDigits((h.time_ms / 1000).toFixed(1), language)} ${copy.seconds}` : ''}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      ) : winnersLoading ? (
        <ActivityIndicator color="#CF4232" style={styles.loaderPad} />
      ) : winnersError ? (
        <Pressable accessibilityRole="button" style={styles.errorCard} onPress={onRetryWinners}>
          <Text style={styles.errorCardText}>{ui.loadErrorHint} {ui.retryLoad}</Text>
        </Pressable>
      ) : (
        <View style={styles.list}>
          <Text style={styles.sectionSubTitle}>
            {winners.some(w => !!w.winner) ? `${ui.todayWinners} (${formatNumberDigits(winners.filter(w => !!w.winner).length, language)})` : ui.availableGamesTitle}
          </Text>
          {!winners.some(w => !!w.winner) && (
            <Text style={styles.emptyBannerHint}>{ui.noWinnerSection}</Text>
          )}
          {games.map(game => {
            const entry = winnerMap.get(game);
            const isGolden = entry ? entry.golden : goldenGame(targetDay, ageGroup) === game;
            const tone = isGolden ? goldenGameTheme : dailyGameTheme[game];
            const question = dailyQuestion(game, targetDay, language, ageGroup);
            const winnerAlias = entry?.winner ? dailyAlias(entry.winner.alias, language) : undefined;
            const playedToday = todayResults[clock.day]?.[game] !== undefined;
            const hasAttempt = !!entry?.myAttempt || (subTab === 'today' && playedToday);
            const isExpanded = expandedGame === game;
            const ctaLabel = subTab === 'yesterday'
              ? (isExpanded ? ui.hideResults : ui.viewResults)
              : entry?.is_mine
                ? `🏆 ${ui.youWin}`
                : hasAttempt
                  ? (isExpanded ? ui.hideResults : ui.viewResults)
                  : winnerAlias
                    ? ui.beatRecord
                    : ui.beFirst;

            return (
              <View key={game} style={[styles.gameCard, isGolden && styles.goldenCard, entry?.is_mine && styles.mineCard]}>
                <View style={styles.cardTopRow}>
                  <Image source={dailyGameTheme[game].art} style={styles.gameArt} contentFit="contain" />
                  <Text style={[styles.gameTitle, { color: tone.ink }]} numberOfLines={1}>
                    {dailyGameTitle(game, language)}
                  </Text>
                  <View style={styles.ageTag}><Text style={styles.ageTagText}>{ui.ageLabels[ageGroup]}</Text></View>
                  {isGolden && <View style={styles.goldTag}><Text style={styles.goldTagText}>2×</Text></View>}
                  <View style={[styles.statusBadge, hasAttempt && styles.statusBadgeDone]}>
                    <Text style={[styles.statusBadgeText, hasAttempt && styles.statusBadgeTextDone]}>
                      {hasAttempt ? `✓ ${ui.completed}` : ui.play}
                    </Text>
                  </View>
                  <View style={styles.playersBadge}>
                    <Text style={styles.playersBadgeText}>👥 {formatNumberDigits(entry?.players ?? 0, language)}</Text>
                  </View>
                </View>

                <Text style={styles.promptPreview} numberOfLines={2}>{question.storyTitle ?? question.prompt}</Text>

                <View style={styles.winnerFooter}>
                  <View style={styles.winnerLeft}>
                    {winnerAlias && entry?.winner ? (
                      <>
                        <Image source={winnerAlias.art} style={styles.winnerAvatarImg} contentFit="contain" />
                        <View style={styles.flexOne}>
                          <View style={styles.winnerNameLine}>
                            {entry.is_mine && <View style={styles.youTagMini}><Text style={styles.youTagMiniText}>{ui.youBadge}</Text></View>}
                            <Text style={styles.winnerAlias} numberOfLines={1}>
                              {(entry.is_mine && myDisplayName) || entry.winner.display_name || winnerAlias.name}
                            </Text>
                          </View>
                          <Text style={styles.winnerMeta}>
                            ⭐ {formatNumberDigits(entry.winner.points, language)}
                            {(entry.winner.time_ms ?? entry.winner.duration_ms) != null
                              ? `  •  ⏱ ${formatNumberDigits((((entry.winner.time_ms ?? entry.winner.duration_ms) || 0) / 1000).toFixed(1), language)} ${copy.seconds}`
                              : ''}
                          </Text>
                        </View>
                      </>
                    ) : (
                      <Text style={styles.noWinnerText}>🕒 {ui.noOneYet}</Text>
                    )}
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    style={[styles.actionBtn, { backgroundColor: entry?.is_mine ? '#F59E0B' : hasAttempt || subTab === 'yesterday' ? '#2D93D6' : dailyGameTheme[game].cta }]}
                    onPress={() => {
                      if (hasAttempt || subTab === 'yesterday') {
                        setExpandedGame(prev => (prev === game ? null : game));
                      } else {
                        router.push({ pathname: '/daily/[game]', params: { game } });
                      }
                    }}
                  >
                    <Text style={styles.actionBtnText}>{ctaLabel}</Text>
                  </Pressable>
                </View>

                {entry?.myAttempt && !entry.is_mine && (
                  <View style={styles.myAttemptStrip}>
                    <View style={styles.youTagMini}><Text style={styles.youTagMiniText}>{ui.youBadge}</Text></View>
                    <Text style={styles.myAttemptText}>
                      {ui.yourScore}: ★ {formatNumberDigits(entry.myAttempt.points, language)} {copy.points} ({formatNumberDigits(entry.myAttempt.stars, language)} ⭐)
                      {entry.myAttempt.time_ms != null ? ` • ${formatNumberDigits((entry.myAttempt.time_ms / 1000).toFixed(1), language)} ${copy.seconds}` : ''}
                    </Text>
                  </View>
                )}

                {isExpanded && (
                  <View style={styles.detailDrawer}>
                    <Text style={styles.detailLine}>
                      {ui.attemptLabel} · {formatNumberDigits(entry?.question_count ?? 1, language)} Q
                    </Text>
                    {entry?.myAttempt ? (
                      <Text style={styles.detailMeta}>
                        ★ {formatNumberDigits(entry.myAttempt.points, language)} {copy.points} · {formatNumberDigits(entry.myAttempt.stars, language)} ⭐ · +{formatNumberDigits(entry.myAttempt.coins ?? entry.myAttempt.stars * 5, language)} {ui.coinsLabel}
                        {entry.myAttempt.time_ms != null ? ` · ⏱ ${formatNumberDigits((entry.myAttempt.time_ms / 1000).toFixed(1), language)} ${copy.seconds}` : ''}
                        {entry.myAttempt.hints !== undefined ? ` · 💡 ${formatNumberDigits(entry.myAttempt.hints, language)}` : ''}
                      </Text>
                    ) : entry?.winner ? (
                      <Text style={styles.detailMeta}>
                        {entry.winner.display_name || winnerAlias?.name}: ★ {formatNumberDigits(entry.winner.points, language)} {copy.points}
                        {(entry.winner.duration_ms ?? entry.winner.time_ms) != null
                          ? ` · ⏱ ${formatNumberDigits((((entry.winner.duration_ms ?? entry.winner.time_ms) || 0) / 1000).toFixed(1), language)} ${copy.seconds}`
                          : ''}
                      </Text>
                    ) : (
                      <Text style={styles.detailMeta}>{ui.noOneYet}</Text>
                    )}
                    <Pressable accessibilityRole="button" style={styles.drawerOpenBtn}
                      onPress={() => router.push({ pathname: '/daily/[game]', params: { game } })}>
                      <Text style={styles.drawerOpenText}>{copy.view}</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}

      {/* Tomorrow Preview Section: "કાલે શું છે?" (Img 6) */}
      <View style={styles.tomorrowCard}>
        <View style={styles.tomorrowHeadingRow}>
          <CalendarArt size={24} />
          <Text style={styles.tomorrowHeading}>{ui.tomorrowTitle}</Text>
        </View>
        <View style={styles.mysteryRow}>
          {([['#F43F5E', '#E11D48'], ['#F59E0B', '#D97706'], ['#14B8A6', '#0D9488']] as const).map(([bg, lip], idx) => (
            <View key={idx} style={[styles.mysteryTile, { backgroundColor: bg, borderBottomColor: lip }]}>
              <View style={styles.mysteryShine} pointerEvents="none" />
              <View style={styles.lockDot}><Text style={styles.lockGlyph}>🔒</Text></View>
              <Text style={styles.questionMark}>?</Text>
            </View>
          ))}
        </View>
        <Text style={styles.tomorrowGoldenLine}>
          ⭐ {ui.tomorrowGolden} <Text style={styles.tomorrowGoldenGame}>{dailyGameTitle(tomorrowGolden, language)}</Text>
        </Text>
        <View style={styles.giftRow}>
          <Image source={REWARD_ART.gift} style={styles.gift3dImg} contentFit="contain" />
          <Text style={styles.giftText}>{ui.streakGiftBanner}</Text>
        </View>
        {reminderAvailable && <View style={styles.remindRow}>
          <Text style={styles.remindLabel}>🔔 {ui.remindTomorrow}</Text>
          <Switch
            accessibilityLabel={ui.remindTomorrow}
            value={reminderEnabled}
            onValueChange={onToggleReminder}
            trackColor={{ false: '#CBD5E1', true: '#10B981' }}
            thumbColor="#FFFFFF"
          />
        </View>}
        {!!reminderError && <Text accessibilityRole="alert" style={styles.remindLabel}>{reminderError}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  flexOne: { flex: 1 },
  heroCard: {
    backgroundColor: '#FF7563', borderBottomWidth: 8, borderBottomColor: '#CF4232', borderRadius: 28, padding: 16, flexDirection: 'row', overflow: 'hidden', position: 'relative',
    alignItems: 'center', gap: 12, borderTopWidth: 2, borderTopColor: '#FF9F91',
  },
  heroCardCompact: { padding: 12, gap: 8 },
  heroTrophy: { width: 58, height: 58 },
  heroTrophyCompact: { width: 44, height: 44 },
  heroCenter: { flex: 1, alignItems: 'center', gap: 6 },
  heroLabel: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  timerGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  timerBox: { backgroundColor: '#FFFFFF', borderRadius: 16, paddingHorizontal: 9, paddingVertical: 5, borderBottomWidth: 4, borderBottomColor: '#E6DCF2' },
  timerText: { color: '#2B2757', fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  colon: { color: '#FDE047', fontSize: 18, fontWeight: '900' },
  tomorrowBannerPill: { backgroundColor: '#FFD84A', borderBottomWidth: 3, borderBottomColor: '#D9A000', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 },
  tomorrowBannerText: { color: '#6B3300', fontSize: 14, fontWeight: '900' },
  tabBar: { flexDirection: 'row', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 5, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: '#E6DCF2', },
  tabPill: { flex: 1, borderRadius: 16, paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center', borderBottomWidth: 4, borderBottomColor: 'transparent' },
  tabPillActive: { backgroundColor: '#FF7563', borderBottomWidth: 4, borderBottomColor: '#CF4232' },
  tabText: { fontSize: 14, fontWeight: '800', color: '#2B2757' },
  tabTextActive: { color: '#FFFFFF' },
  list: { gap: 10 },
  gameCard: {
    backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: '#E6DCF2',
    padding: 12, gap: 8,
  },
  goldenCard: { backgroundColor: '#FFFBEA', borderColor: '#FFE88A', borderBottomColor: '#D9A000' },
  mineCard: { borderColor: '#FFCE85', borderWidth: 2, backgroundColor: '#FFF3C6', borderBottomColor: '#D98318' },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  gameArt: { width: 24, height: 24 },
  gameTitle: { fontSize: 15, fontWeight: '900', flexShrink: 1 },
  ageTag: { backgroundColor: '#EFE9FA', borderRadius: 99, paddingHorizontal: 7, paddingVertical: 2 },
  ageTagText: { fontSize: 12, fontWeight: '800', color: '#5F5A8E' },
  goldTag: { backgroundColor: '#F5A623', borderRadius: 99, paddingHorizontal: 6, paddingVertical: 2 },
  goldTagText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  playersBadge: { marginLeft: 'auto', backgroundColor: '#F1ECFF', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 },
  playersBadgeText: { color: '#2D93D6', fontSize: 14, fontWeight: '800' },
  promptPreview: { fontSize: 15, fontWeight: '900', color: '#2B2757' },
  winnerFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  winnerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  winnerAvatarImg: { width: 28, height: 28, borderRadius: 18 },
  winnerNameLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  youTagMini: { backgroundColor: '#FF7563', borderRadius: 99, paddingHorizontal: 6, paddingVertical: 1 },
  youTagMiniText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  myAttemptStrip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFE0DA',
    borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: '#FFB3A8',
  },
  myAttemptText: { fontSize: 14, fontWeight: '800', color: '#CF4232', flexShrink: 1 },
  winnerAlias: { fontSize: 15, fontWeight: '900', color: '#2B2757' },
  winnerMeta: { fontSize: 14, fontWeight: '800', color: '#B45309' },
  noWinnerText: { fontSize: 15, fontWeight: '700', color: '#5F5A8E' },
  actionBtn: { borderRadius: 99, paddingHorizontal: 14, paddingVertical: 8 },
  actionBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  medalIcon: { width: 28, height: 28 },
  emptyBox: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, textAlign: 'center', color: '#5F5A8E', fontWeight: '700' },
  tomorrowCard: {
    backgroundColor: '#F1ECFF', borderRadius: 22, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: '#E6DCF2',
    padding: 14, gap: 10,
  },
  tomorrowHeadingRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  tomorrowHeading: { fontSize: 16, fontWeight: '900', color: '#2B2757' },
  mysteryRow: { flexDirection: 'row', gap: 8 },
  mysteryTile: {
    flex: 1, height: 74, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
    position: 'relative', overflow: 'hidden', borderBottomWidth: 6,
  },
  mysteryShine: {
    position: 'absolute', top: -18, left: -12, width: '65%', height: '140%',
    backgroundColor: '#FFFFFF24', transform: [{ rotate: '18deg' }],
  },
  lockDot: { position: 'absolute', top: 6, right: 6, backgroundColor: 'rgba(43,39,87,0.35)', borderRadius: 99, paddingHorizontal: 4 },
  lockGlyph: { fontSize: 12 },
  questionMark: { color: '#FFFFFF', fontSize: 28, fontWeight: '900' },
  tomorrowGoldenLine: { fontSize: 15, fontWeight: '800', color: '#78350F', textAlign: 'center' },
  tomorrowGoldenGame: { color: '#D97706', fontWeight: '900' },
  giftRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#FFFFFF', borderRadius: 18, padding: 10, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: '#E6DCF2',
  },
  gift3dImg: { width: 22, height: 22 },
  giftText: { color: '#2B2757', fontSize: 15, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
  remindRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#FFFFFF', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8,
    borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: '#E6DCF2',
  },
  remindLabel: { fontSize: 15, fontWeight: '800', color: '#2B2757', flex: 1 },
  loaderPad: { paddingVertical: 20 },
  errorCard: { backgroundColor: '#FFE0DA', borderRadius: 20, padding: 14, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 5, borderBottomColor: '#FF9F91' },
  errorCardText: { color: '#B91C1C', fontWeight: '800', textAlign: 'center', fontSize: 15 },
  sectionSubTitle: { fontSize: 15, fontWeight: '900', color: '#2B2757', paddingHorizontal: 2 },
  emptyBannerHint: { fontSize: 14, fontWeight: '700', color: '#5F5A8E', paddingHorizontal: 2 },
  statusBadge: { backgroundColor: '#E4F5FF', borderRadius: 99, paddingHorizontal: 7, paddingVertical: 2 },
  statusBadgeDone: { backgroundColor: '#E3F7DE' },
  statusBadgeText: { fontSize: 12, fontWeight: '800', color: '#0B4A75' },
  statusBadgeTextDone: { color: '#2F7F22' },
  detailDrawer: {
    backgroundColor: '#F1ECFF', borderRadius: 18, padding: 10, gap: 6,
    borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: '#E6DCF2',
  },
  detailLine: { fontSize: 14, fontWeight: '900', color: '#2D93D6' },
  detailMeta: { fontSize: 14, fontWeight: '800', color: '#2B2757' },
  drawerOpenBtn: { alignSelf: 'flex-start', backgroundColor: '#7FD86C', borderTopWidth: 2, borderTopColor: '#A5E496', borderBottomWidth: 4, borderBottomColor: '#46A835', borderRadius: 99, paddingHorizontal: 12, paddingVertical: 6},
  drawerOpenText: { color: '#1F5A14', fontSize: 15, fontWeight: '900' },
  historyBlock: { gap: 8, marginTop: 4 },
  historyRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF',
    borderRadius: 20, padding: 10, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: '#E6DCF2',
  },
  historyMeta: { fontSize: 14, fontWeight: '700', color: '#5F5A8E' },
});

