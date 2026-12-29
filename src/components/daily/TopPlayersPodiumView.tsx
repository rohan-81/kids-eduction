import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';
import { StarArt } from '../art3d/Art3D';
import { REWARD_ART } from '../../utils/imageHelper';
import { countryDisplay, dailyAlias, dailyBoardCopy, dailyUiCopy } from '../../data/dailyBoardCopy';
import type { BoardPeriod, DailyBoard } from '../../services/dailyGameApi';
import type { DailyResults } from '../../services/dailyGameStorage';
import type { AgeGroup, AppLanguage } from '../../types';
import type { LocalAwareWinner } from '../../utils/dailyBoardLocal';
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
  knownConsent?: { child: number; optedIn: boolean };
  onRequestConsent?: (stateCode: string) => void;
  onLoadMore?: () => void;
  loadingMore?: boolean;
}

export function TopPlayersPodiumView({
  language, period, onSelectPeriod, board, myAliasKey, myDisplayName, isLocalPreview, knownConsent, onRequestConsent, onLoadMore, loadingMore,
}: Props) {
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
    const displayName = (isMine && myDisplayName) || entry?.display_name || alias?.name;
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
          ['today', ui.todayTab],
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

      {/* Sky clay Top 3 podium card */}
      <View style={styles.podiumCard}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 210">
            <Path d="M0,125 Q130,85 260,140 T400,110 L400,210 L0,210 Z" fill="#FFFFFF" opacity="0.16" />
            <Polygon points="200,72 130,0 165,0" fill="#FFFFFF" opacity="0.09" />
            <Polygon points="200,72 184,0 216,0" fill="#FDE047" opacity="0.18" />
            <Polygon points="200,72 235,0 270,0" fill="#FFFFFF" opacity="0.09" />
            <Circle cx="200" cy="48" r="88" fill="#FFE08A" opacity="0.35" />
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
      {!myEntry && knownConsent && !knownConsent.optedIn && onRequestConsent && (
        <View style={styles.joinPromptCard}>
          <Text style={styles.joinPromptText}>{ui.joinToSeeRank}</Text>
          <Pressable accessibilityRole="button" style={styles.joinBoardMiniBtn} onPress={() => onRequestConsent('')}>
            <Text style={styles.joinBoardMiniText}>{copy.join}</Text>
          </Pressable>
        </View>
      )}
      {myEntry && myAlias && (
        <View style={styles.mySummaryCard}>
          <Text style={styles.myRankNum}>#{formatNumberDigits(myEntry.rank, language)}</Text>
          <Image source={myAlias.art} style={styles.myAvatarImg} contentFit="contain" />
          <View style={styles.youTag}><Text style={styles.youTagText}>{ui.youBadge}</Text></View>
          <View style={styles.myInfoCol}>
            <Text style={styles.myNameText} numberOfLines={1}>{myDisplayName || myEntry.display_name || myAlias.name}</Text>
            {gapLabel && <Text style={styles.myGapSub} numberOfLines={1}>{gapLabel}</Text>}
            {isLocalPreview && (
              <Text style={styles.myLocalSub} numberOfLines={2}>
                {knownConsent ? ui.privateScoreHint : ui.localScoreHint}
              </Text>
            )}
          </View>
          {knownConsent && !knownConsent.optedIn && onRequestConsent && (
            <Pressable accessibilityRole="button" style={styles.joinBoardMiniBtn} onPress={() => onRequestConsent('')}>
              <Text style={styles.joinBoardMiniText}>{copy.join}</Text>
            </Pressable>
          )}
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
                        {(isMine && myDisplayName) || entry.display_name || alias.name}
                        {cInfo?.code ? (Platform.OS === 'web' ? ` · ${cInfo.name}` : ` ${cInfo.flag}`) : ''}
                      </Text>
                    </View>
                    {idx > 0 && gapToAbove > 0 && (
                      <Text style={styles.rowGapSub}>
                        {formatNumberDigits(gapToAbove, language)} {copy.points} {ui.ptsBehind}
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
                    {(isMine && myDisplayName) || entry.display_name || alias.name}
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
  toggleRow: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 99, padding: 4, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: '#E6DCF2', },
  togglePill: { flex: 1, paddingVertical: 9, borderRadius: 99, alignItems: 'center', borderBottomWidth: 4, borderBottomColor: 'transparent' },
  toggleActive: { backgroundColor: '#FF7563', borderBottomWidth: 4, borderBottomColor: '#CF4232' },
  toggleText: { fontSize: 15, fontWeight: '800', color: '#2B2757' },
  toggleTextActive: { color: '#FFFFFF' },
  podiumCard: {
    backgroundColor: '#5CC6FF', borderRadius: 28, paddingTop: 18, paddingHorizontal: 10, paddingBottom: 0,
    flexDirection: 'row', alignItems: 'flex-end', gap: 8, overflow: 'hidden', position: 'relative', borderWidth: 0, borderTopWidth: 2, borderTopColor: '#8ED7FF', borderBottomWidth: 0 },
  pillarCol: { flex: 1, alignItems: 'center', gap: 4 },
  centerPillar: { transform: [{ translateY: 0 }] },
  podiumAvatarWrap: { alignItems: 'center', position: 'relative' },
  crownHatImg: { width: 28, height: 28, marginBottom: -8, zIndex: 2 },
  podiumAvatarCircle: {
    width: 50, height: 50, borderRadius: 25, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#FFFFFF', padding: 4,
  },
  podiumAvatarGold: { width: 62, height: 62, borderRadius: 31, borderWidth: 3, borderColor: '#FFD84A'},
  podiumAvatarMine: { borderColor: '#FF7563', borderWidth: 3 },
  podiumAvatarImg: { width: '100%', height: '100%', borderRadius: 26 },
  podiumNameRow: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%', justifyContent: 'center' },
  podiumName: { color: '#FFFFFF', textShadowColor: '#2D93D6', textShadowOffset: { width: 0, height: 1.5 }, textShadowRadius: 1, fontSize: 15, fontWeight: '900', textAlign: 'center', flexShrink: 1 },
  podiumStars: { color: '#FFF3B0', fontSize: 15, fontWeight: '900' },
  pillarBox: { width: '100%', borderTopLeftRadius: 18, borderTopRightRadius: 18, alignItems: 'center', justifyContent: 'center' },
  pillar1: { height: 74 },
  pillar2: { height: 54 },
  pillar3: { height: 44 },
  goldBox: { backgroundColor: '#FFD84A', borderTopWidth: 3, borderTopColor: '#FFE88A' },
  silverBox: { backgroundColor: '#C9D6E8', borderTopWidth: 3, borderTopColor: '#E6EDF7' },
  bronzeBox: { backgroundColor: '#FFB547', borderTopWidth: 3, borderTopColor: '#FFCE85' },
  pillarNum: { color: '#FFFFFF', fontSize: 26, fontWeight: '900', textShadowColor: 'rgba(43,39,87,0.35)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 1 },
  mySummaryCard: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFE0DA',
    borderRadius: 24, borderWidth: 2, borderColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 6, borderBottomColor: '#FF9F91' },
  myRankNum: { fontSize: 16, fontWeight: '900', color: '#CF4232', minWidth: 30 },
  myAvatarImg: { width: 32, height: 32, borderRadius: 20 },
  myInfoCol: { flex: 1, minWidth: 0, gap: 1 },
  myNameText: { fontSize: 15, fontWeight: '900', color: '#2B2757' },
  myGapSub: { fontSize: 14, fontWeight: '800', color: '#CF4232' },
  myLocalSub: { fontSize: 12, fontWeight: '700', color: '#CF4232' },
  joinBoardMiniBtn: { backgroundColor: '#7FD86C', borderTopWidth: 2, borderTopColor: '#A5E496', borderBottomWidth: 4, borderBottomColor: '#46A835', borderRadius: 99, paddingHorizontal: 12, paddingVertical: 7},
  joinBoardMiniText: { color: '#1F5A14', fontSize: 15, fontWeight: '900' },
  joinPromptCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
    backgroundColor: '#FFFFFF', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: '#E6DCF2',
  },
  joinPromptText: { flex: 1, fontSize: 15, fontWeight: '800', color: '#2B2757' },
  deltaBadge: { borderRadius: 99, paddingHorizontal: 7, paddingVertical: 3 },
  deltaBadgeMini: { borderRadius: 99, paddingHorizontal: 5, paddingVertical: 1 },
  deltaUp: { backgroundColor: '#E3F7DE' },
  deltaDown: { backgroundColor: '#FEE2E2' },
  deltaText: { fontSize: 14, fontWeight: '900', color: '#2B2757' },
  deltaTextMini: { fontSize: 12, fontWeight: '900', color: '#2B2757' },
  topListCard: {
    backgroundColor: '#FFFFFF', borderRadius: 20, padding: 10, gap: 6,
    borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: '#E6DCF2',
  },
  topRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, paddingHorizontal: 9,
    borderRadius: 18, backgroundColor: '#F1ECFF',
  },
  topRowMine: { backgroundColor: '#FFE0DA', borderWidth: 2, borderColor: '#FF9F91'},
  topRankBadge: {
    width: 24, height: 24, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFE9FA',
  },
  topRankText: { fontSize: 14, fontWeight: '900', color: '#2B2757' },
  whiteText: { color: '#FFFFFF' },
  topRowInfo: { flex: 1, minWidth: 0, gap: 1 },
  rowGapSub: { fontSize: 12, fontWeight: '700', color: '#5F5A8E' },
  topRowPoints: { fontSize: 15, fontWeight: '900', color: '#2B2757', fontVariant: ['tabular-nums'] },
  topRowPointsMine: { color: '#CF4232' },
  loadMoreBtn: {
    alignSelf: 'center', marginTop: 4, backgroundColor: '#F1ECFF', borderRadius: 99,
    paddingHorizontal: 16, paddingVertical: 7, borderWidth: 1, borderColor: '#D8B4FE',
  },
  loadMoreText: { fontSize: 14, fontWeight: '900', color: '#2D93D6' },
  myPointsPill: { backgroundColor: '#FF7563', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4, borderBottomWidth: 3, borderBottomColor: '#CF4232' },
  myPointsText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  youTag: { backgroundColor: '#FF7563', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 },
  youTagMini: { backgroundColor: '#FF7563', borderRadius: 99, paddingHorizontal: 6, paddingVertical: 1 },
  youTagText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  sectionTitle: { fontSize: 17, fontWeight: '900', color: '#2B2757' },
  sectionCount: { fontSize: 14, fontWeight: '800', color: '#5F5A8E' },
  winnersList: { gap: 8 },
  winnerRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF',
    borderRadius: 22, padding: 10, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 5, borderBottomColor: '#E6DCF2',
  },
  winnerRowGolden: { backgroundColor: '#FFF3C6', borderColor: '#D98318', borderWidth: 1.5 },
  winnerRowMine: { borderColor: '#FF7563', borderWidth: 1.5, backgroundColor: '#FFE0DA' },
  gameIcon: { width: 38, height: 38 },
  winnerInfo: { flex: 1, gap: 2, minWidth: 0 },
  winnerTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  gameName: { fontSize: 15, fontWeight: '900' },
  goldChip: { backgroundColor: '#F5A623', borderRadius: 99, paddingHorizontal: 6, paddingVertical: 1 },
  goldChipText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  winnerRowMini: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  miniWinnerImg: { width: 20, height: 20, borderRadius: 14 },
  winnerName: { fontSize: 15, fontWeight: '800', color: '#2B2757', flexShrink: 1 },
  winnerSub: { fontSize: 14, fontWeight: '700', color: '#5F5A8E' },
  myInlineScore: { fontSize: 14, fontWeight: '900', color: '#CF4232' },
  playTooBtn: { borderRadius: 99, paddingHorizontal: 12, paddingVertical: 7 },
  playTooText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  emptyText: { textAlign: 'center', color: '#5F5A8E', fontWeight: '700', padding: 14, backgroundColor: '#FFFFFF', borderRadius: 20 },
  rulesCard: { backgroundColor: '#E4F5FF', borderRadius: 22, borderWidth: 2, borderColor: '#FFFFFF', padding: 12, gap: 8, borderBottomWidth: 5, borderBottomColor: '#8ED7FF' },
  rulesTitle: { fontSize: 15, fontWeight: '900', color: '#0B4A75'},
  rulesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  ruleCell: {
    flexBasis: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 8,
  },
  ruleCellCompact: { flexBasis: '100%' },
  rule3dImg: { width: 20, height: 20 },
  ruleText: { flex: 1, fontSize: 14, fontWeight: '800', color: '#2B2757' },
  privacy: { textAlign: 'center', fontSize: 14, fontWeight: '700', color: '#5F5A8E' },
});
