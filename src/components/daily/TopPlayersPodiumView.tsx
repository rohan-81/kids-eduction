import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { StarArt } from '../art3d/Art3D';
import { REWARD_ART } from '../../utils/imageHelper';
import { countryDisplay, dailyAlias, dailyBoardCopy, dailyUiCopy } from '../../data/dailyBoardCopy';
import type { BoardPeriod, DailyBoard } from '../../services/dailyGameApi';
import type { DailyResults } from '../../services/dailyGameStorage';
import type { AgeGroup, AppLanguage } from '../../types';
import type { LocalAwareWinner } from '../../utils/dailyBoardLocal';
import { formatNumberDigits } from '../../utils/languageData';
import { cloudColors, cloudFont, cloudShadow } from '../../theme/cloudTheme';
import { useCloudStyles } from '../games/useCloudStyles';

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
  const styles = useCloudStyles(baseStyles);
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

      {/* Top 3 podium */}
      <View style={styles.podiumCard}>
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

const baseStyles = StyleSheet.create({
  container: { gap: 12 },
  toggleRow: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: 1.5, borderColor: '#FFFFFF', borderRadius: 26, padding: 4 },
  togglePill: { flex: 1, minHeight: 44, justifyContent: 'center', borderRadius: 22, alignItems: 'center' },
  toggleActive: { backgroundColor: cloudColors.navy },
  toggleText: { fontSize: 15, ...cloudFont('bold'), color: cloudColors.grey },
  toggleTextActive: { color: '#FFFFFF' },
  podiumCard: { paddingTop: 8, paddingHorizontal: 4, flexDirection: 'row', alignItems: 'flex-end', gap: 8, position: 'relative' },
  pillarCol: { flex: 1, alignItems: 'center', gap: 4 },
  centerPillar: { transform: [{ translateY: 0 }] },
  podiumAvatarWrap: { alignItems: 'center', position: 'relative' },
  crownHatImg: { width: 28, height: 28, marginBottom: -8, zIndex: 2 },
  podiumAvatarCircle: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#FFFFFF', padding: 4, ...cloudShadow.small },
  podiumAvatarGold: { width: 68, height: 68, borderRadius: 34, borderWidth: 3, borderColor: '#FFFFFF' },
  podiumAvatarMine: { borderColor: cloudColors.indigo, borderWidth: 3 },
  podiumAvatarImg: { width: '100%', height: '100%', borderRadius: 26 },
  podiumNameRow: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%', justifyContent: 'center' },
  podiumName: { color: cloudColors.navy, fontSize: 15, ...cloudFont('bold'), textAlign: 'center', flexShrink: 1 },
  podiumStars: { color: cloudColors.navy, fontSize: 15, ...cloudFont('extrabold') },
  pillarBox: { width: '100%', borderTopLeftRadius: 22, borderTopRightRadius: 22, borderBottomLeftRadius: 22, borderBottomRightRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#FFFFFF' },
  pillar1: { height: 78 },
  pillar2: { height: 58 },
  pillar3: { height: 48 },
  goldBox: { backgroundColor: '#FFE9A8' },
  silverBox: { backgroundColor: '#DCEBFF' },
  bronzeBox: { backgroundColor: '#FFE1D0' },
  pillarNum: { color: cloudColors.navy, fontSize: 24, ...cloudFont('extrabold') },
  mySummaryCard: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: cloudColors.navy, borderRadius: 24, paddingHorizontal: 14, minHeight: 64, paddingVertical: 10, ...cloudShadow.navy },
  myRankNum: { fontSize: 16, ...cloudFont('extrabold'), color: cloudColors.peach, minWidth: 30 },
  myAvatarImg: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFFFFF' },
  myInfoCol: { flex: 1, minWidth: 0, gap: 1 },
  myNameText: { fontSize: 15, ...cloudFont('extrabold'), color: '#FFFFFF' },
  myGapSub: { fontSize: 14, ...cloudFont('medium'), color: 'rgba(255,255,255,0.75)' },
  myLocalSub: { fontSize: 13, ...cloudFont('medium'), color: 'rgba(255,255,255,0.75)' },
  joinBoardMiniBtn: { backgroundColor: cloudColors.peach, borderRadius: 22, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' },
  joinBoardMiniText: { color: cloudColors.navy, fontSize: 15, ...cloudFont('extrabold') },
  joinPromptCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: 1.5, borderColor: '#FFFFFF', borderRadius: 22, paddingHorizontal: 14, paddingVertical: 10 },
  joinPromptText: { flex: 1, fontSize: 15, ...cloudFont('extrabold'), color: '#1F2340' },
  deltaBadge: { borderRadius: 99, paddingHorizontal: 7, paddingVertical: 3 },
  deltaBadgeMini: { borderRadius: 99, paddingHorizontal: 5, paddingVertical: 1 },
  deltaUp: { backgroundColor: '#DAF3E8' },
  deltaDown: { backgroundColor: cloudColors.rose },
  deltaText: { fontSize: 14, ...cloudFont('extrabold'), color: '#1F2340' },
  deltaTextMini: { fontSize: 12, ...cloudFont('extrabold'), color: '#1F2340' },
  topListCard: { gap: 8 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: 1.5, borderColor: '#FFFFFF', ...cloudShadow.small },
  topRowMine: { backgroundColor: cloudColors.lav, borderColor: cloudColors.indigo },
  topRankBadge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent' },
  topRankText: { fontSize: 15, ...cloudFont('extrabold'), color: cloudColors.grey },
  whiteText: { color: cloudColors.navy },
  topRowInfo: { flex: 1, minWidth: 0, gap: 1 },
  rowGapSub: { fontSize: 13, ...cloudFont('medium'), color: cloudColors.grey },
  topRowPoints: { fontSize: 15, ...cloudFont('extrabold'), color: '#1F2340', fontVariant: ['tabular-nums'] },
  topRowPointsMine: { color: cloudColors.indigo },
  loadMoreBtn: { alignSelf: 'center', marginTop: 4, backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 22, paddingHorizontal: 18, minHeight: 44, justifyContent: 'center' },
  loadMoreText: { fontSize: 15, ...cloudFont('bold'), color: cloudColors.navy },
  myPointsPill: { backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 4 },
  myPointsText: { color: '#FFFFFF', fontSize: 15, ...cloudFont('extrabold') },
  youTag: { backgroundColor: cloudColors.peach, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
  youTagMini: { backgroundColor: cloudColors.peach, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1 },
  youTagText: { color: cloudColors.navy, fontSize: 13, ...cloudFont('extrabold') },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  sectionTitle: { fontSize: 17, ...cloudFont('extrabold'), color: cloudColors.navy },
  sectionCount: { fontSize: 14, ...cloudFont('medium'), color: cloudColors.grey },
  winnersList: { gap: 8 },
  winnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 10,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  winnerRowGolden: { backgroundColor: '#FFF0C7', borderColor: '#B86E00', borderWidth: 1.5 },
  winnerRowMine: { borderColor: '#7C79E6', borderWidth: 1.5, backgroundColor: '#E6E2FD' },
  gameIcon: { width: 38, height: 38 },
  winnerInfo: { flex: 1, gap: 2, minWidth: 0 },
  winnerTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  gameName: { fontSize: 15, ...cloudFont('extrabold') },
  goldChip: { backgroundColor: '#FFC23D', borderRadius: 99, paddingHorizontal: 6, paddingVertical: 1 },
  goldChipText: { color: '#FFFFFF', fontSize: 12, ...cloudFont('extrabold') },
  winnerRowMini: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  miniWinnerImg: { width: 38, height: 38, borderRadius: 19, backgroundColor: cloudColors.lav },
  winnerName: { fontSize: 15, ...cloudFont('extrabold'), color: '#1F2340', flexShrink: 1 },
  winnerSub: { fontSize: 14, ...cloudFont('bold'), color: '#6B6F8E' },
  myInlineScore: { fontSize: 14, ...cloudFont('extrabold'), color: '#6E6AE0' },
  playTooBtn: { borderRadius: 99, paddingHorizontal: 12, paddingVertical: 7 },
  playTooText: { color: '#FFFFFF', fontSize: 14, ...cloudFont('extrabold') },
  emptyText: {
    textAlign: 'center',
    color: '#6B6F8E',
    ...cloudFont('bold'),
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
  },
  rulesCard: { backgroundColor: '#DCEBFF', borderRadius: 22, borderWidth: 2, borderColor: '#FFFFFF', padding: 12, gap: 8 },
  rulesTitle: { fontSize: 15, ...cloudFont('extrabold'), color: '#1F2340' },
  rulesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  ruleCell: {
    flexBasis: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 8,
  },
  ruleCellCompact: { flexBasis: '100%' },
  rule3dImg: { width: 20, height: 20 },
  ruleText: { flex: 1, fontSize: 14, ...cloudFont('extrabold'), color: '#1F2340' },
  privacy: { textAlign: 'center', fontSize: 14, ...cloudFont('bold'), color: '#6B6F8E' },
});
