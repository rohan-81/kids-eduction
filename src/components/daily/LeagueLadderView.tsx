import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { DiamondArt, MoonArt, SphereArt, StarArt, SunArt } from '../art3d/Art3D';
import { dailyAlias, dailyBoardCopy, dailyLeagueLevels, dailyUiCopy } from '../../data/dailyBoardCopy';
import type { DailyBoard } from '../../services/dailyGameApi';
import type { DailyResults } from '../../services/dailyGameStorage';
import type { AgeGroup, AppLanguage } from '../../types';
import { dailyClock, nextDailyGame } from '../../utils/dailyGames';
import { formatNumberDigits } from '../../utils/languageData';
import { cloudFont } from '../../theme/cloudTheme';
import { useCloudStyles } from '../games/useCloudStyles';

const TIER_COLORS = ['#38BDF8', '#8B5CF6', '#F59E0B', '#94A3B8', '#06B6D4', '#EAB308'];
const CROWN_3D = require('../../../assets/images/magic/ui_crown.webp');

function renderTier3dIcon(idx: number, size: number) {
  switch (idx) {
    case 0: return <StarArt size={size} />;
    case 1: return <MoonArt size={size} />;
    case 2: return <SunArt size={size} />;
    case 3: return <SphereArt size={size} />;
    case 4: return <DiamondArt size={size} />;
    default: return <Image source={CROWN_3D} style={{ width: size, height: size }} contentFit="contain" />;
  }
}

interface Props {
  language: AppLanguage;
  ageGroup: AgeGroup;
  board?: DailyBoard;
  myAliasKey?: string;
  myDisplayName?: string;
  todayResults?: DailyResults;
  knownConsent?: { child: number; optedIn: boolean };
  onRequestConsent: (stateCode: string) => void;
  onLoadMore?: () => void;
  loadingMore?: boolean;
}

export function LeagueLadderView({ language, ageGroup, board, myAliasKey, myDisplayName, todayResults = {}, knownConsent, onRequestConsent, onLoadMore, loadingMore }: Props) {
  const styles = useCloudStyles(baseStyles);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const copy = dailyBoardCopy[language];
  const ui = dailyUiCopy[language];
  const levels = dailyLeagueLevels[language];
  const currentLevel = board?.level ?? 0;
  const nextLevelName = currentLevel < levels.length - 1 ? levels[currentLevel + 1] : undefined;
  const daysLeft = board?.days_left ?? 3;
  const entries = board?.entries ?? [];
  const totalPlayers = board?.players ?? entries.length;
  const demotionStartRank = board?.demotion_start_rank ?? (ageGroup !== '2-4' && totalPlayers > 5 ? Math.max(6, totalPlayers - 4) : null);
  const promoEntries = entries.slice(0, 5);
  const safeEntries = entries.slice(5).filter(e => !demotionStartRank || e.rank < demotionStartRank);
  const demotionEntries = demotionStartRank ? entries.slice(5).filter(e => e.rank >= demotionStartRank) : [];
  const myAlias = board?.my_entry ? dailyAlias(board.my_entry.alias, language) : undefined;
  const effectiveMyKey = myAliasKey ?? board?.my_entry?.alias;
  const fifthPoints = entries[4]?.points;
  const myPlace = board?.my_place ?? null;
  const myPoints = board?.my_entry?.points ?? board?.my_points ?? 0;
  const isInTopFive = myPlace != null && myPlace <= 5;
  const isInDemotion = !!(demotionStartRank && myPlace != null && myPlace >= demotionStartRank);
  const pointsGap = myPlace != null && myPlace > 5 && fifthPoints != null
    ? Math.max(1, fifthPoints - myPoints + 1)
    : 0;
  const progressPct = isInTopFive
    ? 100
    : fifthPoints && fifthPoints > 0
      ? Math.max(6, Math.min(99, Math.round((myPoints / fifthPoints) * 100)))
      : myPoints > 0 ? 50 : 0;
  const nextUnplayed = nextDailyGame('count', todayResults[dailyClock().day] ?? {}, ageGroup);

  return (
    <View style={styles.container}>
      {/* Top League Title + Days Left Pill (Img 7) */}
      <View style={styles.topRow}>
        <Text style={styles.leagueHeading}>{levels[currentLevel]} {ui.leagueSuffix}</Text>
        <View style={styles.daysLeftPill}>
          <Text style={styles.daysLeftText}>⏱ {formatNumberDigits(daysLeft, language)} {ui.daysLeft}</Text>
        </View>
      </View>

      {/* 6-Tier Heraldic SVG Shield Ladder (Direct fills so it renders crisply on every device) */}
      <View style={styles.ladderStrip}>
        {levels.map((label, idx) => {
          const active = idx === currentLevel;
          const locked = idx > currentLevel;
          const fill = locked ? '#CBD5E1' : TIER_COLORS[idx];
          const w = active ? (compact ? 44 : 52) : (compact ? 35 : 42);
          const h = active ? (compact ? 49 : 58) : (compact ? 39 : 46);
          return (
            <View key={label} style={[styles.tierItem, active && styles.tierActive]}>
              <View style={[styles.shieldWrap, { width: w, height: h }]}>
                <Svg width={w} height={h} viewBox="0 0 48 54" style={StyleSheet.absoluteFill}>
                  <Path
                    d="M24,3 L43,10 L43,26 C43,39 34,47 24,51 C14,47 5,39 5,26 L5,10 Z"
                    fill={fill}
                    stroke={active ? '#FEF08A' : '#FFFFFF'}
                    strokeWidth={active ? '3' : '2'}
                  />
                  <Path d="M24,6 L40,12 L40,24 L8,24 L8,12 Z" fill="#FFFFFF" opacity="0.22" />
                </Svg>
                {renderTier3dIcon(idx, active ? (compact ? 22 : 27) : (compact ? 17 : 21))}
                {locked && (
                  <View style={styles.lockOverlay}><Text style={styles.lockMini}>🔒</Text></View>
                )}
              </View>
              <Text style={[styles.tierName, active && styles.tierNameActive]} numberOfLines={1}>{label}</Text>
            </View>
          );
        })}
      </View>

      {/* League Progress Bar & Weekly Reset Cycle */}
      <View style={styles.progressCard}>
        <View style={styles.progressTop}>
          <Text style={styles.progressTitle}>
            {ui.leagueProgress}{nextLevelName ? ` → ${nextLevelName}` : ''}
          </Text>
          <Text style={styles.progressPct}>{formatNumberDigits(progressPct, language)}%</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
        </View>
        <View style={styles.progressFoot}>
          <Text style={styles.resetNote}>🔄 {ui.weeklyResetNote}</Text>
          {myPlace != null && (
            <Text style={[styles.zoneBadge, isInTopFive ? styles.zonePromo : isInDemotion ? styles.zoneDemo : styles.zoneSafe]}>
              {isInTopFive ? ui.promoZone : isInDemotion ? ui.demotionZone : ui.safeZone}
            </Text>
          )}
        </View>
      </View>

      {/* Promotion Info Pill (Img 7) */}
      <View style={styles.promoHintPill}>
        <Text style={styles.promoHintText}>⬆ {ui.topFivePromote}</Text>
      </View>

      {knownConsent && !knownConsent.optedIn && !myAlias ? (
        <View style={styles.optInCard}>
          <Text style={styles.optInText}>{ui.joinToSeeRank}</Text>
          <Pressable accessibilityRole="button" style={styles.optInBtn} onPress={() => onRequestConsent('')}>
            <Text style={styles.optInBtnText}>{copy.join}</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {/* Promotion Zone Container (Ranks 1–5) (Img 7) */}
          <View style={styles.promoZoneBox}>
            <View style={styles.promoZoneHeader}>
              <Text style={styles.promoZoneLabel}>⬆ {ui.promoZone}</Text>
            </View>
            {promoEntries.length ? promoEntries.map(entry => {
              const alias = dailyAlias(entry.alias, language);
              const isMine = !!effectiveMyKey && entry.alias === effectiveMyKey;
              return (
                <View key={`${entry.rank}:${entry.alias}`} style={[styles.rankRow, isMine && styles.mineRow]}>
                  <View style={[
                    styles.rankNumCircle,
                    entry.rank === 1 && styles.goldCircle,
                    entry.rank === 2 && styles.silverCircle,
                    entry.rank === 3 && styles.bronzeCircle,
                  ]}>
                    <Text style={[styles.rankNumText, entry.rank <= 3 && styles.whiteText]}>
                      {formatNumberDigits(entry.rank, language)}
                    </Text>
                  </View>
                  <Image source={alias.art} style={styles.rowAvatarImg} contentFit="contain" />
                  {isMine && <View style={styles.youTag}><Text style={styles.youTagText}>{ui.youBadge}</Text></View>}
                  <Text style={styles.rowAlias} numberOfLines={1}>{(isMine && myDisplayName) || entry.display_name || alias.name}</Text>
                  {typeof entry.rank_delta === 'number' && entry.rank_delta !== 0 && (
                    <Text style={[styles.deltaMini, entry.rank_delta > 0 ? styles.deltaUp : styles.deltaDown]}>
                      {entry.rank_delta > 0 ? `▲${formatNumberDigits(entry.rank_delta, language)}` : `▼${formatNumberDigits(Math.abs(entry.rank_delta), language)}`}
                    </Text>
                  )}
                  <Text style={[styles.rowPts, isMine && styles.minePts]}>{formatNumberDigits(entry.points, language)} {copy.points}</Text>
                </View>
              );
            }) : <Text style={styles.emptyText}>{copy.empty}</Text>}
          </View>

          {/* Safe Zone (Ranks 6 .. demotion-1) */}
          {safeEntries.length > 0 && (
            <View style={styles.lowerList}>
              <Text style={styles.zoneSectionLabel}>• {ui.safeZone}</Text>
              {safeEntries.map(entry => {
                const alias = dailyAlias(entry.alias, language);
                const isMine = !!effectiveMyKey && entry.alias === effectiveMyKey;
                return (
                  <View key={`${entry.rank}:${entry.alias}`} style={[styles.rankRow, isMine && styles.mineRow]}>
                    <Text style={[styles.lowerRankNum, isMine && styles.mineRankNum]}>
                      {formatNumberDigits(entry.rank, language)}
                    </Text>
                    <Image source={alias.art} style={styles.rowAvatarImg} contentFit="contain" />
                    {isMine && <View style={styles.youTag}><Text style={styles.youTagText}>{ui.youBadge}</Text></View>}
                    <Text style={styles.rowAlias} numberOfLines={1}>{(isMine && myDisplayName) || entry.display_name || alias.name}</Text>
                    {typeof entry.rank_delta === 'number' && entry.rank_delta !== 0 && (
                      <Text style={[styles.deltaMini, entry.rank_delta > 0 ? styles.deltaUp : styles.deltaDown]}>
                        {entry.rank_delta > 0 ? `▲${formatNumberDigits(entry.rank_delta, language)}` : `▼${formatNumberDigits(Math.abs(entry.rank_delta), language)}`}
                      </Text>
                    )}
                    <Text style={[styles.rowPts, isMine && styles.minePts]}>
                      {formatNumberDigits(entry.points, language)} {copy.points}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* Demotion Zone (Bottom 5 for Grades 1-5) */}
          {demotionEntries.length > 0 && (
            <View style={styles.demoZoneBox}>
              <View style={styles.demoZoneHeader}>
                <Text style={styles.promoZoneLabel}>⬇ {ui.demotionZone}</Text>
              </View>
              {demotionEntries.map(entry => {
                const alias = dailyAlias(entry.alias, language);
                const isMine = !!effectiveMyKey && entry.alias === effectiveMyKey;
                return (
                  <View key={`${entry.rank}:${entry.alias}`} style={[styles.rankRow, isMine && styles.mineRow]}>
                    <Text style={[styles.lowerRankNum, isMine && styles.mineRankNum]}>
                      {formatNumberDigits(entry.rank, language)}
                    </Text>
                    <Image source={alias.art} style={styles.rowAvatarImg} contentFit="contain" />
                    {isMine && <View style={styles.youTag}><Text style={styles.youTagText}>{ui.youBadge}</Text></View>}
                    <Text style={styles.rowAlias} numberOfLines={1}>{(isMine && myDisplayName) || entry.display_name || alias.name}</Text>
                    {typeof entry.rank_delta === 'number' && entry.rank_delta !== 0 && (
                      <Text style={[styles.deltaMini, entry.rank_delta > 0 ? styles.deltaUp : styles.deltaDown]}>
                        {entry.rank_delta > 0 ? `▲${formatNumberDigits(entry.rank_delta, language)}` : `▼${formatNumberDigits(Math.abs(entry.rank_delta), language)}`}
                      </Text>
                    )}
                    <Text style={[styles.rowPts, isMine && styles.minePts]}>
                      {formatNumberDigits(entry.points, language)} {copy.points}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {board?.has_more && onLoadMore && (
            <Pressable accessibilityRole="button" style={styles.loadMoreBtn} onPress={onLoadMore} disabled={loadingMore}>
              <Text style={styles.loadMoreText}>{loadingMore ? '...' : ui.loadMore}</Text>
            </Pressable>
          )}
        </>
      )}

      {/* Dark Navy Action Bar (Img 7) */}
      <View style={styles.stickyFooter}>
        <View style={styles.footerUpBadge}><Text style={styles.footerUpArrow}>⬆</Text></View>
        <Text style={styles.footerCopy}>
          {isInTopFive
            ? ui.inTopFive
            : pointsGap > 0
              ? `${ui.needForFive} ${formatNumberDigits(pointsGap, language)} ${ui.pointsNeeded}`
              : ui.playToEnterTopFive}
        </Text>
        <Pressable
          accessibilityRole="button"
          style={styles.playGoldBtn}
          onPress={() => {
            if (nextUnplayed) {
              router.push({ pathname: '/daily/[game]', params: { game: nextUnplayed } });
            } else {
              router.push('/daily');
            }
          }}
        >
          <Text style={styles.playGoldText}>▶ {ui.play}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  container: { gap: 12 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  leagueHeading: { fontSize: 22, ...cloudFont('extrabold'), color: '#1F2340' },
  daysLeftPill: {
    backgroundColor: '#FFB547',
    borderColor: '#FFE08A',
    borderWidth: 0,
    borderRadius: 99,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  daysLeftText: { color: '#1F2340', fontSize: 14, ...cloudFont('extrabold') },
  ladderStrip: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 4, paddingVertical: 6 },
  tierItem: { flex: 1, alignItems: 'center', gap: 5 },
  tierActive: { transform: [{ translateY: -4 }] },
  shieldWrap: { alignItems: 'center', justifyContent: 'center', position: 'relative' },
  lockOverlay: { position: 'absolute', bottom: -3, right: -3, backgroundColor: '#FFFFFF', borderRadius: 99, padding: 1 },
  lockMini: { fontSize: 12 },
  tierName: { fontSize: 14, ...cloudFont('bold'), color: '#6B6F8E' },
  tierNameActive: {
    backgroundColor: '#FFC23D',
    color: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    overflow: 'hidden',
    ...cloudFont('extrabold'),
  },
  promoHintPill: {
    alignSelf: 'center',
    backgroundColor: '#DAF3E8',
    borderColor: '#BFEBD6',
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  promoHintText: { color: '#23935F', fontSize: 14, ...cloudFont('extrabold') },
  optInCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    alignItems: 'center',
    gap: 10,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  optInText: { fontSize: 15, ...cloudFont('extrabold'), color: '#1F2340', textAlign: 'center' },
  optInBtn: { backgroundColor: '#4CC38A', borderRadius: 18, paddingHorizontal: 18, paddingVertical: 10 },
  optInBtnText: { color: '#23935F', fontSize: 15, ...cloudFont('extrabold') },
  promoZoneBox: {
    borderRadius: 22,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#4CC38A',
    backgroundColor: '#E3F7DE99',
    padding: 10,
    paddingTop: 18,
    gap: 6,
    position: 'relative',
  },
  promoZoneHeader: {
    position: 'absolute',
    top: -11,
    alignSelf: 'center',
    backgroundColor: '#23935F',
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  promoZoneLabel: { color: '#FFFFFF', fontSize: 14, ...cloudFont('extrabold') },
  lowerList: { gap: 6 },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 19,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  mineRow: { backgroundColor: '#E6E2FD', borderWidth: 2, borderColor: '#CFCBFA' },
  rankNumCircle: {
    width: 26,
    height: 26,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ECE9FB',
  },
  goldCircle: { backgroundColor: '#FFC23D' },
  silverCircle: { backgroundColor: '#6B6F8E' },
  bronzeCircle: { backgroundColor: '#B86E00' },
  rankNumText: { fontSize: 14, ...cloudFont('extrabold'), color: '#1F2340' },
  whiteText: { color: '#FFFFFF' },
  lowerRankNum: { width: 26, textAlign: 'center', fontSize: 15, ...cloudFont('extrabold'), color: '#6B6F8E' },
  mineRankNum: { color: '#6E6AE0' },
  rowAvatarImg: { width: 24, height: 24, borderRadius: 16 },
  youTag: { backgroundColor: '#7C79E6', borderRadius: 99, paddingHorizontal: 7, paddingVertical: 1 },
  youTagText: { color: '#FFFFFF', fontSize: 12, ...cloudFont('extrabold') },
  rowAlias: { flex: 1, fontSize: 15, ...cloudFont('extrabold'), color: '#1F2340' },
  rowPts: { fontSize: 15, ...cloudFont('extrabold'), color: '#6B6F8E', fontVariant: ['tabular-nums'] },
  minePts: { color: '#6E6AE0' },
  emptyText: { textAlign: 'center', color: '#6B6F8E', ...cloudFont('bold'), paddingVertical: 10 },
  stickyFooter: {
    backgroundColor: '#1E295E',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  footerUpBadge: {
    width: 34,
    height: 34,
    borderRadius: 14,
    backgroundColor: '#23935F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerUpArrow: { color: '#FFFFFF', fontSize: 16, ...cloudFont('extrabold') },
  footerCopy: { flex: 1, color: '#FFFFFF', fontSize: 15, ...cloudFont('extrabold') },
  playGoldBtn: { backgroundColor: '#FFC23D', borderRadius: 99, paddingHorizontal: 18, paddingVertical: 9 },
  playGoldText: { color: '#FFFFFF', fontSize: 15, ...cloudFont('extrabold') },
  progressCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 12, gap: 7, borderWidth: 1, borderColor: '#FFE08A' },
  progressTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressTitle: { fontSize: 15, ...cloudFont('extrabold'), color: '#4A1D06', flex: 1 },
  progressPct: { fontSize: 15, ...cloudFont('extrabold'), color: '#B86E00' },
  progressTrack: { height: 10, borderRadius: 99, backgroundColor: '#FFF0C7', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99, backgroundColor: '#FFC23D' },
  progressFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  resetNote: { fontSize: 14, ...cloudFont('bold'), color: '#6B6F8E' },
  zoneBadge: {
    fontSize: 12,
    ...cloudFont('extrabold'),
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  zonePromo: { backgroundColor: '#DAF3E8', color: '#23935F' },
  zoneSafe: { backgroundColor: '#DCEBFF', color: '#1F2340' },
  zoneDemo: { backgroundColor: '#FEE2E2', color: '#B91C1C' },
  zoneSectionLabel: { fontSize: 14, ...cloudFont('extrabold'), color: '#6B6F8E', paddingHorizontal: 4 },
  demoZoneBox: {
    borderRadius: 22,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F280',
    padding: 10,
    paddingTop: 18,
    gap: 6,
    position: 'relative',
  },
  demoZoneHeader: {
    position: 'absolute',
    top: -11,
    alignSelf: 'center',
    backgroundColor: '#EF4444',
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  deltaMini: { fontSize: 14, ...cloudFont('extrabold') },
  deltaUp: { color: '#23935F' },
  deltaDown: { color: '#B91C1C' },
  loadMoreBtn: {
    alignSelf: 'center',
    backgroundColor: '#FFF0C7',
    borderRadius: 99,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#FFE08A',
  },
  loadMoreText: { fontSize: 14, ...cloudFont('extrabold'), color: '#C2410C' },
});

