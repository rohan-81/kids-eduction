import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';
import { StarArt } from '../art3d/Art3D';
import { REWARD_ART } from '../../utils/imageHelper';
import { dailyAlias, dailyBoardCopy, dailyUiCopy } from '../../data/dailyBoardCopy';
import { dailyGameTitle } from '../../data/dailyGameContent';
import type { BoardPeriod, DailyBoard } from '../../services/dailyGameApi';
import type { DailyResults } from '../../services/dailyGameStorage';
import { dailyGameTheme } from '../../theme/dailyGameTheme';
import type { AgeGroup, AppLanguage } from '../../types';
import { dailyClock } from '../../utils/dailyGames';
import type { LocalAwareWinner } from '../../utils/dailyBoardLocal';
import { countryDisplay } from '../../data/dailyBoardCopy';
import { formatNumberDigits } from '../../utils/languageData';

const CROWN_3D = require('../../../assets/images/magic/ui_crown.webp');
const BULB_3D = require('../../../assets/images/3d_style/new_icon_bulb.webp');

interface Props {
  language: AppLanguage;
  ageGroup: AgeGroup;
  period: BoardPeriod;
  onSelectPeriod: (period: BoardPeriod) => void;
  board?: DailyBoard;
  myAliasKey?: string;
  myDisplayName?: string;
  isLocalPreview?: boolean;
  winners?: LocalAwareWinner[];
  todayResults?: DailyResults;
  onLoadMore?: () => void;
  loadingMore?: boolean;
}

export function TopPlayersPodiumView({
  language, period, onSelectPeriod, board, myAliasKey, myDisplayName, isLocalPreview, winners = [], todayResults = {}, onLoadMore, loadingMore,
}: Props) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const copy = dailyBoardCopy[language];
  const ui = dailyUiCopy[language];
  const entries = board?.entries ?? [];
  const first = entries[0];
  const second = entries[1];
  const third = entries[2];
  const myEntry = board?.my_entry;
  const myAlias = myEntry ? dailyAlias(myEntry.alias, language) : undefined;
  const shownWinners = winners;
  const day = dailyClock().day;
  const topRows = entries.slice(0, Math.max(10, entries.length));
  const nextRankGap = board?.next_rank_gap;
  const gapLabel = myEntry
    ? myEntry.rank === 1
      ? ui.leadingFirst
      : nextRankGap != null && nextRankGap > 0
        ? `+${formatNumberDigits(nextRankGap, language)} ${copy.points} ${ui.ptsToNext} #${formatNumberDigits(myEntry.rank - 1, language)}`
        : undefined
    : undefined;

  const renderPillar = (entry: typeof first, place: 1 | 2 | 3) => {
    const alias = entry ? dailyAlias(entry.alias, language) : undefined;
    const isMine = !!entry && !!myAliasKey && entry.alias === myAliasKey;
    const displayName = isMine && myDisplayName ? myDisplayName : alias?.name;
    const heightStyle = place === 1 ? styles.pillar1 : place === 2 ? styles.pillar2 : styles.pillar3;
    const boxStyle = place === 1 ? styles.goldBox : place === 2 ? styles.silverBox : styles.bronzeBox;
    return (
      <View key={place} style={[styles.pillarCol, place === 1 && styles.centerPillar]}>
        <View style={styles.podiumAvatarWrap}>
          {place === 1 && <Image source={CROWN_3D} style={styles.crownHatImg} contentFit="contain" />}
          <View style={[styles.podiumAvatarCircle, place === 1 && styles.podiumAvatarGold, isMine && styles.podiumAvatarMine]}>
            {alias ? (
              <Image source={alias.art} style={styles.podiumAvatarImg} contentFit="contain" />
            ) : (
              <StarArt size={place === 1 ? 34 : 26} />
            )}
          </View>
        </View>
        <View style={styles.podiumNameRow}>
          {isMine && <View style={styles.youTagMini}><Text style={styles.youTagText}>{ui.youBadge}</Text></View>}
          <Text style={styles.podiumName} numberOfLines={1}>{displayName || '—'}</Text>
        </View>
        <Text style={styles.podiumStars}>
          ★ {entry ? formatNumberDigits(entry.points, language) : formatNumberDigits(0, language)}
        </Text>
        <View style={[styles.pillarBox, boxStyle, heightStyle]}>
          <Text style={styles.pillarNum}>{formatNumberDigits(place, language)}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* 3-Tab Period Toggle Pill: Today | This Week | All Time */}
      <View style={styles.toggleRow}>
        {([
          ['today', ui.todayWinnersTab],
          ['week', ui.thisWeekTab],
          ['all_time', ui.allTimeTab],
        ] as const).map(([key, label]) => (
          <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: period === key }}
            style={[styles.togglePill, period === key && styles.toggleActive]}
            onPress={() => onSelectPeriod(key)}>
            <Text style={[styles.toggleText, period === key && styles.toggleTextActive]} numberOfLines={1}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {/* Purple Top 3 Podium Card */}
      <View style={styles.podiumCard}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 210">
            <Path d="M0,125 Q130,85 260,140 T400,110 L400,210 L0,210 Z" fill="#2E1065" opacity="0.6" />
            <Polygon points="200,72 130,0 165,0" fill="#FFFFFF" opacity="0.09" />
            <Polygon points="200,72 184,0 216,0" fill="#FDE047" opacity="0.18" />
            <Polygon points="200,72 235,0 270,0" fill="#FFFFFF" opacity="0.09" />
            <Circle cx="200" cy="48" r="88" fill="#8B5CF6" opacity="0.28" />
            <Circle cx="52" cy="36" r="18" fill="#FDE047" opacity="0.18" />
            <Circle cx="348" cy="48" r="22" fill="#38BDF8" opacity="0.18" />
            <Rect x="72" y="24" width="8" height="4" rx="2" fill="#F472B6" opacity="0.85" />
            <Rect x="318" y="34" width="8" height="4" rx="2" fill="#34D399" opacity="0.85" />
            <Rect x="128" y="42" width="7" height="4" rx="2" fill="#FDE047" opacity="0.85" />
            <Rect x="272" y="22" width="7" height="4" rx="2" fill="#60A5FA" opacity="0.85" />
          </Svg>
        </View>
        {renderPillar(second, 2)}
        {renderPillar(first, 1)}
        {renderPillar(third, 3)}
      </View>

      {/* Dedicated "You" Score Card right below Podium when player has points */}
      {myEntry && myAlias && (
        <View style={styles.mySummaryCard}>
          <Text style={styles.myRankNum}>#{formatNumberDigits(myEntry.rank, language)}</Text>
          <Image source={myAlias.art} style={styles.myAvatarImg} contentFit="contain" />
          <View style={styles.youTag}><Text style={styles.youTagText}>{ui.youBadge}</Text></View>
          <View style={styles.myInfoCol}>
            <Text style={styles.myNameText} numberOfLines={1}>{myDisplayName || myAlias.name}</Text>
            {gapLabel && <Text style={styles.myGapSub} numberOfLines={1}>{gapLabel}</Text>}
            {isLocalPreview && <Text style={styles.myLocalSub} numberOfLines={1}>{ui.localScoreHint}</Text>}
          </View>
          {typeof myEntry.rank_delta === 'number' && myEntry.rank_delta !== 0 && (
            <View style={[styles.deltaBadge, myEntry.rank_delta > 0 ? styles.deltaUp : styles.deltaDown]}>
              <Text style={styles.deltaText}>
                {myEntry.rank_delta > 0 ? `▲${formatNumberDigits(myEntry.rank_delta, language)}` : `▼${formatNumberDigits(Math.abs(myEntry.rank_delta), language)}`}
              </Text>
            </View>
          )}
          <View style={styles.myPointsPill}>
            <Text style={styles.myPointsText}>★ {formatNumberDigits(myEntry.points, language)}</Text>
          </View>
        </View>
      )}

      {/* Top 10 Leaderboard Rows */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{ui.topTenTitle}</Text>
        <Text style={styles.sectionCount}>
          {formatNumberDigits(board?.players ?? topRows.length, language)} {ui.outOfKids}
        </Text>
      </View>
      <View style={styles.topListCard}>
        {topRows.length ? (
          <>
            {topRows.slice(0, 10).map((entry, idx) => {
              const alias = dailyAlias(entry.alias, language);
              const isMine = !!myAliasKey && entry.alias === myAliasKey;
              const cInfo = entry.country ? countryDisplay(entry.country, language) : undefined;
              const prevEntry = idx > 0 ? topRows[idx - 1] : undefined;
              const gapToAbove = prevEntry ? prevEntry.points - entry.points : 0;
              return (
                <View key={`${entry.rank}:${entry.alias}`} style={[styles.topRow, isMine && styles.topRowMine]}>
                  <View style={[
                    styles.topRankBadge,
                    entry.rank === 1 && styles.goldBox,
                    entry.rank === 2 && styles.silverBox,
                    entry.rank === 3 && styles.bronzeBox,
                  ]}>
                    <Text style={[styles.topRankText, entry.rank <= 3 && styles.whiteText]}>
                      {formatNumberDigits(entry.rank, language)}
                    </Text>
                  </View>
                  <Image source={alias.art} style={styles.miniWinnerImg} contentFit="contain" />
                  <View style={styles.topRowInfo}>
                    <View style={styles.winnerRowMini}>
                      {isMine && <View style={styles.youTagMini}><Text style={styles.youTagText}>{ui.youBadge}</Text></View>}
                      <Text style={styles.winnerName} numberOfLines={1}>
                        {isMine && myDisplayName ? myDisplayName : alias.name}
                        {cInfo?.code ? ` ${cInfo.flag}` : ''}
                      </Text>
                    </View>
                    {idx > 0 && gapToAbove > 0 && (
                      <Text style={styles.rowGapSub}>
                        -{formatNumberDigits(gapToAbove, language)} {copy.points}
                      </Text>
                    )}
                  </View>
                  {typeof entry.rank_delta === 'number' && entry.rank_delta !== 0 && (
                    <View style={[styles.deltaBadgeMini, entry.rank_delta > 0 ? styles.deltaUp : styles.deltaDown]}>
                      <Text style={styles.deltaTextMini}>
                        {entry.rank_delta > 0 ? `▲${formatNumberDigits(entry.rank_delta, language)}` : `▼${formatNumberDigits(Math.abs(entry.rank_delta), language)}`}
                      </Text>
                    </View>
                  )}
                  <Text style={[styles.topRowPoints, isMine && styles.topRowPointsMine]}>
                    ★ {formatNumberDigits(entry.points, language)}
                  </Text>
                </View>
              );
            })}
            {topRows.length > 10 && topRows.slice(10).map(entry => {
              const alias = dailyAlias(entry.alias, language);
              const isMine = !!myAliasKey && entry.alias === myAliasKey;
              return (
                <View key={`${entry.rank}:${entry.alias}`} style={[styles.topRow, isMine && styles.topRowMine]}>
                  <View style={styles.topRankBadge}>
                    <Text style={styles.topRankText}>{formatNumberDigits(entry.rank, language)}</Text>
                  </View>
                  <Image source={alias.art} style={styles.miniWinnerImg} contentFit="contain" />
                  <Text style={[styles.winnerName, { flex: 1 }]} numberOfLines={1}>
                    {isMine && myDisplayName ? myDisplayName : alias.name}
                  </Text>
                  <Text style={[styles.topRowPoints, isMine && styles.topRowPointsMine]}>
                    ★ {formatNumberDigits(entry.points, language)}
                  </Text>
                </View>
              );
            })}
            {board?.has_more && onLoadMore && (
              <Pressable accessibilityRole="button" style={styles.loadMoreBtn} onPress={onLoadMore} disabled={loadingMore}>
                <Text style={styles.loadMoreText}>{loadingMore ? '...' : ui.loadMore}</Text>
              </Pressable>
            )}
          </>
        ) : (
          <Text style={styles.emptyText}>{copy.empty}</Text>
        )}
      </View>

      {/* Today's Winners Quick List */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{ui.todayWinners}</Text>
        <Text style={styles.sectionCount}>
          {formatNumberDigits(shownWinners.length, language)} {ui.gamesTodayChip}
        </Text>
      </View>

      <View style={styles.winnersList}>
        {shownWinners.length ? shownWinners.map(item => {
          const winner = item.winner ? dailyAlias(item.winner.alias, language) : undefined;
          const played = todayResults[day]?.[item.game] !== undefined;
          const tone = dailyGameTheme[item.game];
          const winnerName = item.is_mine && myDisplayName ? myDisplayName : winner?.name;
          return (
            <View key={item.game} style={[styles.winnerRow, item.golden && styles.winnerRowGolden, item.is_mine && styles.winnerRowMine]}>
              <Image source={tone.art} style={styles.gameIcon} contentFit="contain" />
              <View style={styles.winnerInfo}>
                <View style={styles.winnerTitleLine}>
                  <Text style={[styles.gameName, { color: tone.ink }]}>{dailyGameTitle(item.game, language)}</Text>
                  {item.golden && <View style={styles.goldChip}><Text style={styles.goldChipText}>2×</Text></View>}
                </View>
                {winner && item.winner ? (
                  <>
                    <View style={styles.winnerRowMini}>
                      <Image source={winner.art} style={styles.miniWinnerImg} contentFit="contain" />
                      {item.is_mine && <View style={styles.youTagMini}><Text style={styles.youTagText}>{ui.youBadge}</Text></View>}
                      <Text style={styles.winnerName} numberOfLines={1}>{winnerName}</Text>
                    </View>
                    <Text style={styles.winnerSub}>
                      {formatNumberDigits(item.winner.points, language)} {copy.points}
                      {item.winner.time_ms != null ? ` • ${formatNumberDigits((item.winner.time_ms / 1000).toFixed(1), language)} ${copy.seconds}` : ''}
                    </Text>
                    {!item.is_mine && item.myAttempt && (
                      <Text style={styles.myInlineScore}>
                        {ui.youBadge}: {formatNumberDigits(item.myAttempt.points, language)} {copy.points}
                      </Text>
                    )}
                  </>
                ) : (
                  <Text style={styles.winnerSub}>{ui.noOneYet}</Text>
                )}
              </View>
              <Pressable accessibilityRole="button"
                style={[styles.playTooBtn, { backgroundColor: played ? '#10B981' : tone.cta }]}
                onPress={() => router.push({ pathname: '/daily/[game]', params: { game: item.game } })}>
                <Text style={styles.playTooText}>{played ? `✓ ${ui.completed}` : ui.playToo}</Text>
              </Pressable>
            </View>
          );
        }) : <Text style={styles.emptyText}>{copy.empty}</Text>}
      </View>

      {/* "વિજેતા કેવી રીતે?" 4-Rule Card with 3D Icons */}
      <View style={styles.rulesCard}>
        <Text style={styles.rulesTitle}>{ui.howToWinTitle}</Text>
        <View style={styles.rulesGrid}>
          {[
            <Image key="r0" source={REWARD_ART.trophy} style={styles.rule3dImg} contentFit="contain" />,
            <Image key="r1" source={BULB_3D} style={styles.rule3dImg} contentFit="contain" />,
            <StarArt key="r2" size={20} />,
            <Image key="r3" source={REWARD_ART.medal} style={styles.rule3dImg} contentFit="contain" />,
          ].map((iconEl, idx) => (
            <View key={idx} style={[styles.ruleCell, compact && styles.ruleCellCompact]}>
              {iconEl}
              <Text style={styles.ruleText}>{ui.howToWinRules[idx]}</Text>
            </View>
          ))}
        </View>
      </View>

      <Text style={styles.privacy}>🔒 {ui.privacyConsentNote}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  toggleRow: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 99, padding: 4, borderWidth: 1, borderColor: '#E5D8F6' },
  togglePill: { flex: 1, paddingVertical: 9, borderRadius: 99, alignItems: 'center' },
  toggleActive: { backgroundColor: '#6D28D9' },
  toggleText: { fontSize: 13, fontWeight: '800', color: '#4B306D' },
  toggleTextActive: { color: '#FFFFFF' },
  podiumCard: {
    backgroundColor: '#431987', borderRadius: 24, paddingTop: 18, paddingHorizontal: 10, paddingBottom: 0,
    flexDirection: 'row', alignItems: 'flex-end', gap: 8, overflow: 'hidden', position: 'relative',
  },
  pillarCol: { flex: 1, alignItems: 'center', gap: 4 },
  centerPillar: { transform: [{ translateY: 0 }] },
  podiumAvatarWrap: { alignItems: 'center', position: 'relative' },
  crownHatImg: { width: 28, height: 28, marginBottom: -8, zIndex: 2 },
  podiumAvatarCircle: {
    width: 50, height: 50, borderRadius: 25, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#C4B5FD', padding: 4,
  },
  podiumAvatarGold: { width: 62, height: 62, borderRadius: 31, borderWidth: 3, borderColor: '#FACC15' },
  podiumAvatarMine: { borderColor: '#F43F5E', borderWidth: 3 },
  podiumAvatarImg: { width: '100%', height: '100%', borderRadius: 26 },
  podiumNameRow: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%', justifyContent: 'center' },
  podiumName: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
  podiumStars: { color: '#FDE047', fontSize: 12, fontWeight: '900' },
  pillarBox: { width: '100%', borderTopLeftRadius: 14, borderTopRightRadius: 14, alignItems: 'center', justifyContent: 'center' },
  pillar1: { height: 74 },
  pillar2: { height: 54 },
  pillar3: { height: 44 },
  goldBox: { backgroundColor: '#F59E0B' },
  silverBox: { backgroundColor: '#CBD5E1' },
  bronzeBox: { backgroundColor: '#EA580C' },
  pillarNum: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  mySummaryCard: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFF1F5',
    borderRadius: 18, borderWidth: 2, borderColor: '#E11D62', paddingHorizontal: 12, paddingVertical: 10,
  },
  myRankNum: { fontSize: 16, fontWeight: '900', color: '#E11D62', minWidth: 30 },
  myAvatarImg: { width: 32, height: 32, borderRadius: 16 },
  myInfoCol: { flex: 1, minWidth: 0, gap: 1 },
  myNameText: { fontSize: 14, fontWeight: '900', color: '#33224D' },
  myGapSub: { fontSize: 11, fontWeight: '800', color: '#6D28D9' },
  myLocalSub: { fontSize: 10, fontWeight: '700', color: '#9D174D' },
  deltaBadge: { borderRadius: 99, paddingHorizontal: 7, paddingVertical: 3 },
  deltaBadgeMini: { borderRadius: 99, paddingHorizontal: 5, paddingVertical: 1 },
  deltaUp: { backgroundColor: '#DCFCE7' },
  deltaDown: { backgroundColor: '#FEE2E2' },
  deltaText: { fontSize: 11, fontWeight: '900', color: '#1E293B' },
  deltaTextMini: { fontSize: 10, fontWeight: '900', color: '#1E293B' },
  topListCard: {
    backgroundColor: '#FFFFFF', borderRadius: 20, padding: 10, gap: 6,
    borderWidth: 1, borderColor: '#E5D8F6',
  },
  topRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, paddingHorizontal: 9,
    borderRadius: 14, backgroundColor: '#FAF7FF',
  },
  topRowMine: { backgroundColor: '#FFF1F5', borderWidth: 1.5, borderColor: '#E11D62' },
  topRankBadge: {
    width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E2E8F0',
  },
  topRankText: { fontSize: 11, fontWeight: '900', color: '#334155' },
  whiteText: { color: '#FFFFFF' },
  topRowInfo: { flex: 1, minWidth: 0, gap: 1 },
  rowGapSub: { fontSize: 10, fontWeight: '700', color: '#64748B' },
  topRowPoints: { fontSize: 13, fontWeight: '900', color: '#4C1D95', fontVariant: ['tabular-nums'] },
  topRowPointsMine: { color: '#E11D62' },
  loadMoreBtn: {
    alignSelf: 'center', marginTop: 4, backgroundColor: '#F3E8FF', borderRadius: 99,
    paddingHorizontal: 16, paddingVertical: 7, borderWidth: 1, borderColor: '#D8B4FE',
  },
  loadMoreText: { fontSize: 12, fontWeight: '900', color: '#5B21B6' },
  myPointsPill: { backgroundColor: '#E11D62', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 },
  myPointsText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  youTag: { backgroundColor: '#E11D62', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 },
  youTagMini: { backgroundColor: '#E11D62', borderRadius: 99, paddingHorizontal: 6, paddingVertical: 1 },
  youTagText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  sectionTitle: { fontSize: 17, fontWeight: '900', color: '#2F1B4E' },
  sectionCount: { fontSize: 12, fontWeight: '800', color: '#6E5A91' },
  winnersList: { gap: 8 },
  winnerRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF',
    borderRadius: 18, padding: 10, borderWidth: 1, borderColor: '#E5D8F6',
  },
  winnerRowGolden: { backgroundColor: '#FFFBEB', borderColor: '#F59E0B', borderWidth: 1.5 },
  winnerRowMine: { borderColor: '#E11D62', borderWidth: 1.5, backgroundColor: '#FFF5F7' },
  gameIcon: { width: 38, height: 38 },
  winnerInfo: { flex: 1, gap: 2, minWidth: 0 },
  winnerTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  gameName: { fontSize: 13, fontWeight: '900' },
  goldChip: { backgroundColor: '#F59E0B', borderRadius: 99, paddingHorizontal: 6, paddingVertical: 1 },
  goldChipText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  winnerRowMini: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  miniWinnerImg: { width: 20, height: 20, borderRadius: 10 },
  winnerName: { fontSize: 13, fontWeight: '800', color: '#1E1B4B', flexShrink: 1 },
  winnerSub: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  myInlineScore: { fontSize: 11, fontWeight: '900', color: '#E11D62' },
  playTooBtn: { borderRadius: 99, paddingHorizontal: 12, paddingVertical: 7 },
  playTooText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  emptyText: { textAlign: 'center', color: '#644F82', fontWeight: '700', padding: 14, backgroundColor: '#FFFFFF', borderRadius: 16 },
  rulesCard: { backgroundColor: '#EEF6FF', borderRadius: 18, borderWidth: 1, borderColor: '#BFDBFE', padding: 12, gap: 8 },
  rulesTitle: { fontSize: 14, fontWeight: '900', color: '#1E3A8A' },
  rulesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  ruleCell: {
    flexBasis: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#FFFFFF', borderRadius: 12, padding: 8,
  },
  ruleCellCompact: { flexBasis: '100%' },
  rule3dImg: { width: 20, height: 20 },
  ruleText: { flex: 1, fontSize: 11, fontWeight: '800', color: '#1E293B' },
  privacy: { textAlign: 'center', fontSize: 11, fontWeight: '700', color: '#6E5A91' },
});
