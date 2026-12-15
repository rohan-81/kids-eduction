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
        <ActivityIndicator color="#6D28D9" style={styles.loaderPad} />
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
                    style={[styles.actionBtn, { backgroundColor: entry?.is_mine ? '#F59E0B' : hasAttempt || subTab === 'yesterday' ? '#6D28D9' : dailyGameTheme[game].cta }]}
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
    backgroundColor: '#5B21B6', borderRadius: 24, padding: 16, flexDirection: 'row', overflow: 'hidden', position: 'relative',
    alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: '#C4B5FD',
  },
  heroCardCompact: { padding: 12, gap: 8 },
  heroTrophy: { width: 58, height: 58 },
  heroTrophyCompact: { width: 44, height: 44 },
  heroCenter: { flex: 1, alignItems: 'center', gap: 6 },
  heroLabel: { color: '#F3E8FF', fontSize: 13, fontWeight: '800' },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  timerGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  timerBox: { backgroundColor: '#FFFFFF', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 5 },
  timerText: { color: '#2E1065', fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  colon: { color: '#FDE047', fontSize: 18, fontWeight: '900' },
  tomorrowBannerPill: { backgroundColor: '#8B5CF6', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 },
  tomorrowBannerText: { color: '#FEF08A', fontSize: 11, fontWeight: '900' },
  tabBar: { flexDirection: 'row', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 5, borderWidth: 1, borderColor: '#E5D8F6' },
  tabPill: { flex: 1, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center' },
  tabPillActive: { backgroundColor: '#6D28D9' },
  tabText: { fontSize: 11, fontWeight: '800', color: '#4B306D' },
  tabTextActive: { color: '#FFFFFF' },
  list: { gap: 10 },
  gameCard: {
    backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1.5, borderColor: '#E8DCF5',
    padding: 12, gap: 8,
  },
  goldenCard: { backgroundColor: '#FFFDF2', borderColor: '#F59E0B' },
  mineCard: { borderColor: '#F59E0B', borderWidth: 2, backgroundColor: '#FFFBEB' },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  gameArt: { width: 24, height: 24 },
  gameTitle: { fontSize: 14, fontWeight: '900', flexShrink: 1 },
  ageTag: { backgroundColor: '#F1F5F9', borderRadius: 99, paddingHorizontal: 7, paddingVertical: 2 },
  ageTagText: { fontSize: 10, fontWeight: '800', color: '#475569' },
  goldTag: { backgroundColor: '#F59E0B', borderRadius: 99, paddingHorizontal: 6, paddingVertical: 2 },
  goldTagText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  playersBadge: { marginLeft: 'auto', backgroundColor: '#EEF2FF', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 },
  playersBadgeText: { color: '#3730A3', fontSize: 11, fontWeight: '800' },
  promptPreview: { fontSize: 15, fontWeight: '900', color: '#1E1B4B' },
  winnerFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  winnerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  winnerAvatarImg: { width: 28, height: 28, borderRadius: 14 },
  winnerNameLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  youTagMini: { backgroundColor: '#E11D62', borderRadius: 99, paddingHorizontal: 6, paddingVertical: 1 },
  youTagMiniText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  myAttemptStrip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFF1F5',
    borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: '#FECDD3',
  },
  myAttemptText: { fontSize: 12, fontWeight: '800', color: '#9D174D', flexShrink: 1 },
  winnerAlias: { fontSize: 13, fontWeight: '900', color: '#312E81' },
  winnerMeta: { fontSize: 12, fontWeight: '800', color: '#B45309' },
  noWinnerText: { fontSize: 13, fontWeight: '700', color: '#64748B' },
  actionBtn: { borderRadius: 99, paddingHorizontal: 14, paddingVertical: 8 },
  actionBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  medalIcon: { width: 28, height: 28 },
  emptyBox: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, textAlign: 'center', color: '#58447A', fontWeight: '700' },
  tomorrowCard: {
    backgroundColor: '#F5F3FF', borderRadius: 22, borderWidth: 1.5, borderColor: '#DDD6FE',
    padding: 14, gap: 10,
  },
  tomorrowHeadingRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  tomorrowHeading: { fontSize: 16, fontWeight: '900', color: '#3B0764' },
  mysteryRow: { flexDirection: 'row', gap: 8 },
  mysteryTile: {
    flex: 1, height: 74, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
    position: 'relative', overflow: 'hidden', borderBottomWidth: 4,
  },
  mysteryShine: {
    position: 'absolute', top: -18, left: -12, width: '65%', height: '140%',
    backgroundColor: '#FFFFFF24', transform: [{ rotate: '18deg' }],
  },
  lockDot: { position: 'absolute', top: 6, right: 6, backgroundColor: '#0F172A55', borderRadius: 99, paddingHorizontal: 4 },
  lockGlyph: { fontSize: 10 },
  questionMark: { color: '#FFFFFF', fontSize: 28, fontWeight: '900' },
  tomorrowGoldenLine: { fontSize: 13, fontWeight: '800', color: '#78350F', textAlign: 'center' },
  tomorrowGoldenGame: { color: '#D97706', fontWeight: '900' },
  giftRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 10, borderWidth: 1, borderColor: '#E9D5FF',
  },
  gift3dImg: { width: 22, height: 22 },
  giftText: { color: '#581C87', fontSize: 13, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
  remindRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8,
    borderWidth: 1, borderColor: '#DDD6FE',
  },
  remindLabel: { fontSize: 13, fontWeight: '800', color: '#33224D', flex: 1 },
  loaderPad: { paddingVertical: 20 },
  errorCard: { backgroundColor: '#FFF1F2', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#FECDD3' },
  errorCardText: { color: '#B91C1C', fontWeight: '800', textAlign: 'center', fontSize: 13 },
  sectionSubTitle: { fontSize: 14, fontWeight: '900', color: '#3B0764', paddingHorizontal: 2 },
  emptyBannerHint: { fontSize: 12, fontWeight: '700', color: '#64748B', paddingHorizontal: 2 },
  statusBadge: { backgroundColor: '#E0F2FE', borderRadius: 99, paddingHorizontal: 7, paddingVertical: 2 },
  statusBadgeDone: { backgroundColor: '#DCFCE7' },
  statusBadgeText: { fontSize: 10, fontWeight: '800', color: '#0369A1' },
  statusBadgeTextDone: { color: '#15803D' },
  detailDrawer: {
    backgroundColor: '#F5F3FF', borderRadius: 14, padding: 10, gap: 6,
    borderWidth: 1, borderColor: '#DDD6FE',
  },
  detailLine: { fontSize: 11, fontWeight: '900', color: '#5B21B6' },
  detailMeta: { fontSize: 12, fontWeight: '800', color: '#1E1B4B' },
  drawerOpenBtn: { alignSelf: 'flex-start', backgroundColor: '#6D28D9', borderRadius: 99, paddingHorizontal: 12, paddingVertical: 5 },
  drawerOpenText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  historyBlock: { gap: 8, marginTop: 4 },
  historyRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF',
    borderRadius: 16, padding: 10, borderWidth: 1, borderColor: '#E5D8F6',
  },
  historyMeta: { fontSize: 11, fontWeight: '700', color: '#475569' },
});

