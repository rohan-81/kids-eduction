import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle, Path } from 'react-native-svg';
import { REWARD_ART } from '../../utils/imageHelper';

const GLOBE_3D = require('../../../assets/images/3d_style/new_icon_globe.webp');
import { countryDisplay, dailyAlias, dailyBoardCopy, dailyUiCopy } from '../../data/dailyBoardCopy';
import type { BoardTab, DailyBoard } from '../../services/dailyGameApi';
import type { AgeGroup, AppLanguage } from '../../types';
import { formatNumberDigits } from '../../utils/languageData';

interface Props {
  language: AppLanguage;
  ageGroup: AgeGroup;
  tab: BoardTab;
  onSelectTab: (tab: BoardTab) => void;
  board?: DailyBoard;
  myAliasKey?: string;
  myDisplayName?: string;
  isLocalPreview?: boolean;
  child?: number;
  knownConsent?: { child: number; optedIn: boolean };
  consentError: boolean;
  onRequestConsent: (stateCode: string) => void;
}

const TABS: BoardTab[] = ['world', 'country', 'state', 'league'];
const BAR_COLORS = ['#F97316', '#2563EB', '#7C3AED', '#EF4444', '#10B981'];
const PIN_POSITIONS: Record<string, { left: `${number}%`; top: `${number}%`; color: string }> = {
  CA: { left: '10%', top: '18%', color: '#EF4444' },
  US: { left: '12%', top: '48%', color: '#3B82F6' },
  GB: { left: '38%', top: '18%', color: '#8B5CF6' },
  IN: { left: '59%', top: '42%', color: '#F97316' },
  AU: { left: '70%', top: '72%', color: '#10B981' },
};

export function WorldCompetitionView({
  language, ageGroup, tab, onSelectTab, board, myAliasKey, myDisplayName, isLocalPreview, child, knownConsent, consentError, onRequestConsent,
}: Props) {
  const { width } = useWindowDimensions();
  const narrow = width < 420;
  const copy = dailyBoardCopy[language];
  const ui = dailyUiCopy[language];
  const entries = board?.entries ?? [];
  const topFive = entries.slice(0, 5);
  const myEntry = board?.my_entry;
  const effectiveMyKey = myAliasKey ?? myEntry?.alias;
  const showPinnedRow = !!myEntry && (myEntry.rank > 5 || !topFive.some(item => item.alias === effectiveMyKey));
  const countryList = board?.country_counts ?? [];
  const maxCountryPlayers = Math.max(1, countryList[0]?.players ?? 1);
  const topCountry = countryList[0] ? countryDisplay(countryList[0].country, language) : undefined;
  const myAlias = myEntry ? dailyAlias(myEntry.alias, language) : undefined;
  const percentile = board?.my_place && board.players
    ? Math.max(1, Math.min(99, Math.ceil((board.my_place / board.players) * 100)))
    : null;

  return (
    <View style={styles.container}>
      {/* Age Pill */}
      <View style={styles.metaRow}>
        <View style={styles.agePill}>
          <Text style={styles.ageText}>🎓 {ui.ageLabels[ageGroup]}</Text>
        </View>
      </View>

      {/* Galaxy World Map Hero (Solid deep midnight + layered SVG cosmos, safe across all platforms) */}
      <View style={styles.mapCard}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 240">
            <Path d="M0,150 Q140,100 280,165 T400,130 L400,240 L0,240 Z" fill="#2A1F7A" opacity="0.7" />
            <Circle cx="330" cy="48" r="76" fill="#4338CA" opacity="0.26" />
            <Circle cx="44" cy="30" r="2" fill="#FFFFFF" opacity="0.6" />
            <Circle cx="118" cy="24" r="1.5" fill="#FDE047" opacity="0.7" />
            <Circle cx="312" cy="28" r="2" fill="#FFFFFF" opacity="0.5" />
            <Circle cx="364" cy="182" r="2.5" fill="#FDE047" opacity="0.6" />
          </Svg>
        </View>
        <View style={styles.mapCanvas}>
          <Svg width="100%" height="156" viewBox="0 0 320 156" preserveAspectRatio="xMidYMid meet">
            {/* North America */}
            <Path d="M26,26 Q48,14 82,20 Q96,34 86,52 Q70,64 56,66 Q38,58 26,42 Z" fill="#2AD1C9" opacity={0.86} />
            {/* South America */}
            <Path d="M68,72 Q88,72 98,88 Q104,110 86,136 Q72,130 68,104 Z" fill="#3BE098" opacity={0.86} />
            {/* Europe */}
            <Path d="M134,24 Q158,16 180,26 Q184,42 162,48 Q140,48 134,36 Z" fill="#32D79B" opacity={0.86} />
            {/* Africa */}
            <Path d="M138,56 Q168,52 184,72 Q192,98 168,122 Q146,112 140,84 Z" fill="#2BC9BC" opacity={0.86} />
            {/* Asia */}
            <Path d="M184,22 Q242,16 286,32 Q296,56 266,74 Q228,80 198,64 Q182,46 184,22 Z" fill="#30D4A8" opacity={0.9} />
            {/* Australia */}
            <Path d="M244,96 Q274,90 290,108 Q286,128 258,128 Q242,118 244,96 Z" fill="#34D399" opacity={0.86} />
            <Circle cx="62" cy="40" r="11" fill="#FDE047" opacity="0.22" />
            <Circle cx="62" cy="40" r="5" fill="#FDE047" />
            <Circle cx="152" cy="34" r="11" fill="#FDE047" opacity="0.22" />
            <Circle cx="152" cy="34" r="5" fill="#FDE047" />
            <Circle cx="226" cy="56" r="16" fill="#FBBF24" opacity="0.24" />
            <Circle cx="226" cy="56" r="7" fill="#FBBF24" />
            <Circle cx="268" cy="112" r="11" fill="#FDE047" opacity="0.22" />
            <Circle cx="268" cy="112" r="5" fill="#FDE047" />
          </Svg>
          {(countryList.length ? countryList : [{ country: 'IN', players: board?.players ?? 0 }]).slice(0, 5).map(item => {
            const pos = PIN_POSITIONS[item.country] ?? { left: '48%', top: '42%', color: '#6366F1' };
            const info = countryDisplay(item.country, language);
            const prefix = Platform.OS === 'web' ? null : <Text style={styles.pinFlag}>{info.flag}</Text>;
            return (
              <View key={item.country} style={[styles.pinBadge, { left: pos.left, top: pos.top }]}>
                <View style={[styles.pinColorDot, { backgroundColor: pos.color }]} />
                {prefix}
                <Text style={styles.pinText}>{info.name} · {formatNumberDigits(item.players, language)}</Text>
              </View>
            );
          })}
        </View>
        <Text style={styles.mapCountLine}>
          {ui.worldKidsPlayed} <Text style={styles.mapCountGold}>{formatNumberDigits(board?.players ?? 0, language)}</Text> {ui.worldKidsSuffix}
        </Text>
        <View style={styles.livePill}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>
            {ui.liveNow} {formatNumberDigits(board?.active_now ?? 0, language)} {ui.playingNow}
          </Text>
        </View>
      </View>

      {/* Highlighted User Rank Card (Img 5) */}
      <View style={styles.rankCard}>
        {myAlias && board?.my_place != null ? (
          <>
            <View style={styles.rankIdentityRow}>
              <Image source={myAlias.art} style={styles.rankAvatarImg} contentFit="contain" />
              <View style={styles.youBadge}><Text style={styles.youBadgeText}>{ui.youBadge}</Text></View>
              <Text style={styles.rankAlias}>{myDisplayName || myAlias.name}</Text>
            </View>
            <Text style={styles.bigRankLine}>
              {ui.inWorld} <Text style={styles.bigRankNum}>#{formatNumberDigits(board.my_place, language)}</Text>
            </Text>
            <View style={styles.rankChipsRow}>
              {myEntry && (
                <View style={styles.placeChip}>
                  <Text style={styles.placeChipText}>★ {formatNumberDigits(myEntry.points, language)} {copy.points}</Text>
                </View>
              )}
              {board.country_place != null && (
                <View style={styles.placeChip}>
                  <Text style={styles.placeChipText}>{ui.inCountry} #{formatNumberDigits(board.country_place, language)}</Text>
                </View>
              )}
              {board.state_place != null && (
                <View style={styles.placeChip}>
                  <Text style={styles.placeChipText}>{ui.inState} #{formatNumberDigits(board.state_place, language)}</Text>
                </View>
              )}
              {percentile != null && (
                <View style={[styles.placeChip, styles.percentChip]}>
                  <Text style={styles.percentChipText}>⭐ {ui.topPercent} {formatNumberDigits(percentile, language)}%</Text>
                </View>
              )}
            </View>
            {isLocalPreview && (
              <Text style={styles.localHintText}>{ui.localScoreHint}</Text>
            )}
          </>
        ) : (
          <View style={styles.emptyRankBox}>
            <Text style={styles.emptyRankTitle}>{ui.joinToSeeRank}</Text>
            {knownConsent && !knownConsent.optedIn && (
              <Pressable accessibilityRole="button" style={styles.consentBtn} onPress={() => onRequestConsent('')}>
                <Text style={styles.consentBtnText}>{copy.join}</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>

      {/* 4 Scope Tabs (2x2 on narrow phones, 4-across on wider screens) */}
      <View style={[styles.scopeRow, narrow && styles.scopeRowWrap]}>
        {TABS.map(value => (
          <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: tab === value }}
            style={[styles.scopeTab, narrow && styles.scopeTabHalf, tab === value && styles.scopeTabActive]} onPress={() => onSelectTab(value)}>
            <Text style={[styles.scopeTabText, tab === value && styles.scopeTabTextActive]} numberOfLines={1}>
              {copy[value]}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Top 5 Entries + Pinned User Row (Img 5) */}
      <View style={styles.listCard}>
        {!child && tab !== 'world' && tab !== 'league' ? (
          <Text style={styles.emptyText}>{ui.joinToSeeRank}</Text>
        ) : topFive.length ? (
          <>
            {topFive.map(entry => {
              const alias = dailyAlias(entry.alias, language);
              const countryInfo = countryDisplay(entry.country, language);
              const isMine = !!effectiveMyKey && entry.alias === effectiveMyKey;
              return (
                <View key={`${entry.rank}:${entry.alias}`} style={[styles.row, isMine && styles.pinnedRow]}>
                  <View style={[
                    styles.medalCircle,
                    entry.rank === 1 && styles.goldCircle,
                    entry.rank === 2 && styles.silverCircle,
                    entry.rank === 3 && styles.bronzeCircle,
                  ]}>
                    <Text style={[styles.medalText, entry.rank <= 3 && styles.medalWhite]}>
                      {formatNumberDigits(entry.rank, language)}
                    </Text>
                  </View>
                  <Image source={alias.art} style={styles.rowAvatarImg} contentFit="contain" />
                  {isMine && <View style={styles.youBadge}><Text style={styles.youBadgeText}>{ui.youBadge}</Text></View>}
                  <Text style={styles.rowName} numberOfLines={1}>
                    {isMine && myDisplayName ? myDisplayName : alias.name}{countryInfo.code ? (Platform.OS === 'web' ? ` • ${countryInfo.name}` : ` ${countryInfo.flag}`) : ''}
                  </Text>
                  <Text style={[styles.rowPoints, isMine && styles.pinnedPoints]}>{formatNumberDigits(entry.points, language)}</Text>
                  {entry.time_ms !== undefined && (
                    <View style={styles.timePill}>
                      <Text style={styles.timePillText}>
                        {formatNumberDigits(Math.round(entry.time_ms / 1000), language)} {copy.seconds}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })}
            {showPinnedRow && myEntry && myAlias && (
              <>
                <Text style={styles.dotsSeparator}>• • •</Text>
                <View style={[styles.row, styles.pinnedRow]}>
                  <Text style={styles.pinnedRank}>{formatNumberDigits(myEntry.rank, language)}</Text>
                  <Image source={myAlias.art} style={styles.rowAvatarImg} contentFit="contain" />
                  <View style={styles.youBadge}><Text style={styles.youBadgeText}>{ui.youBadge}</Text></View>
                  <Text style={styles.rowName} numberOfLines={1}>{myDisplayName || myAlias.name}</Text>
                  <Text style={styles.pinnedPoints}>{formatNumberDigits(myEntry.points, language)}</Text>
                </View>
              </>
            )}
          </>
        ) : (
          <Text style={styles.emptyText}>{copy.empty}</Text>
        )}
      </View>

      {/* Country Competition Bars (Img 5) */}
      <View style={styles.countryCard}>
        <View style={styles.countryHeaderRow}>
          <Image source={GLOBE_3D} style={styles.countryHeaderImg} contentFit="contain" />
          <Text style={styles.countryHeader}>{ui.countryRace}</Text>
        </View>
        {countryList.length ? (
          <>
            {countryList.slice(0, 4).map((item, idx) => {
              const info = countryDisplay(item.country, language);
              const pct = Math.max(12, Math.round((item.players / maxCountryPlayers) * 100));
              return (
                <View key={item.country} style={styles.countryBarRow}>
                  <View style={styles.countryLabelWrap}>
                    <View style={[styles.pinColorDot, { backgroundColor: BAR_COLORS[idx % BAR_COLORS.length] }]} />
                    <Text style={styles.countryFlagName} numberOfLines={1}>
                      {Platform.OS === 'web' ? info.name : `${info.flag} ${info.name}`}
                    </Text>
                  </View>
                  <View style={styles.countryTrack}>
                    <View style={[styles.countryFill, { width: `${pct}%`, backgroundColor: BAR_COLORS[idx % BAR_COLORS.length] }]} />
                  </View>
                  <Text style={styles.countryCount}>{formatNumberDigits(item.players, language)}</Text>
                </View>
              );
            })}
            {topCountry && (
              <View style={styles.topCountryBanner}>
                <Image source={REWARD_ART.trophy} style={styles.topCountryImg} contentFit="contain" />
                <Text style={styles.topCountryText}>
                  {ui.topCountryToday} {topCountry.name}{Platform.OS === 'web' ? '' : ` ${topCountry.flag}`}
                </Text>
              </View>
            )}
          </>
        ) : (
          <Text style={styles.emptyText}>{copy.empty}</Text>
        )}
      </View>

      {/* Privacy & Parent Gate */}
      <View style={styles.privacyBox}>
        <Text style={styles.privacyText}>🔒 {ui.privacyConsentNote}</Text>
        {knownConsent && (
          <View style={styles.consentActions}>
            <Pressable accessibilityRole="button" style={styles.consentBtn} onPress={() => onRequestConsent('')}>
              <Text style={styles.consentBtnText}>{knownConsent.optedIn ? copy.leave : copy.join}</Text>
            </Pressable>
            {!knownConsent.optedIn && (
              <Pressable accessibilityRole="button" style={styles.consentAltBtn} onPress={() => onRequestConsent('IN-GJ')}>
                <Text style={styles.consentAltText}>{language === 'gu' ? 'ગુજરાત માટે જોડાઓ' : language === 'hi' ? 'गुजरात के लिए जुड़ें' : 'Join for Gujarat'}</Text>
              </Pressable>
            )}
          </View>
        )}
        {consentError && <Text accessibilityRole="alert" style={styles.errorText}>{copy.unavailable}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  metaRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  agePill: { backgroundColor: '#DCFCE7', borderColor: '#86EFAC', borderWidth: 1, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 },
  ageText: { color: '#166534', fontSize: 12, fontWeight: '900' },
  mapCard: {
    backgroundColor: '#171554', borderRadius: 24, padding: 14, alignItems: 'center', gap: 10,
    overflow: 'hidden', position: 'relative', borderWidth: 1.5, borderColor: '#6366F1',
  },
  mapCanvas: { width: '100%', height: 156, position: 'relative' },
  pinBadge: {
    position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#FFFFFFF5', borderRadius: 99, paddingHorizontal: 7, paddingVertical: 3,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  pinColorDot: { width: 8, height: 8, borderRadius: 4 },
  pinFlag: { fontSize: 11 },
  pinText: { fontSize: 10, fontWeight: '900', color: '#1E293B' },
  mapCountLine: { color: '#E0E7FF', fontSize: 14, fontWeight: '800', textAlign: 'center' },
  mapCountGold: { color: '#FACC15', fontSize: 18, fontWeight: '900' },
  livePill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#16A34A',
    borderRadius: 99, paddingHorizontal: 12, paddingVertical: 5,
  },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#BBF7D0' },
  liveText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  rankCard: {
    backgroundColor: '#FFFFFF', borderRadius: 22, padding: 14, alignItems: 'center', gap: 8,
    borderWidth: 2, borderColor: '#F43F5E',
  },
  rankIdentityRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rankAvatarImg: { width: 28, height: 28, borderRadius: 14 },
  youBadge: { backgroundColor: '#E11D62', borderRadius: 99, paddingHorizontal: 7, paddingVertical: 2 },
  youBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  rankAlias: { fontSize: 14, fontWeight: '900', color: '#33224D' },
  bigRankLine: { fontSize: 20, fontWeight: '900', color: '#473068' },
  bigRankNum: { fontSize: 28, color: '#E11D62' },
  rankChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  placeChip: { backgroundColor: '#FEF3C7', borderColor: '#FDE68A', borderWidth: 1, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 },
  placeChipText: { color: '#78350F', fontSize: 11, fontWeight: '800' },
  percentChip: { backgroundColor: '#F59E0B', borderColor: '#D97706' },
  percentChipText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  localHintText: { fontSize: 11, fontWeight: '700', color: '#9D174D', textAlign: 'center' },
  emptyRankBox: { alignItems: 'center', gap: 8 },
  emptyRankTitle: { fontSize: 14, fontWeight: '800', color: '#4B3270', textAlign: 'center' },
  scopeRow: { flexDirection: 'row', gap: 6 },
  scopeRowWrap: { flexWrap: 'wrap' },
  scopeTab: {
    flex: 1, backgroundColor: '#FFFFFF', borderRadius: 12, paddingVertical: 9, paddingHorizontal: 6,
    borderWidth: 1, borderColor: '#E5D8F6', alignItems: 'center',
  },
  scopeTabHalf: { flexBasis: '47%', flexGrow: 1 },
  scopeTabActive: { backgroundColor: '#5B3787', borderColor: '#5B3787' },
  scopeTabText: { fontSize: 12, fontWeight: '800', color: '#48266C' },
  scopeTabTextActive: { color: '#FFFFFF' },
  listCard: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E8DCF5', padding: 10, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 14, backgroundColor: '#FAF7FF' },
  medalCircle: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E9E2F5' },
  goldCircle: { backgroundColor: '#F59E0B' },
  silverCircle: { backgroundColor: '#94A3B8' },
  bronzeCircle: { backgroundColor: '#D97706' },
  medalText: { fontSize: 12, fontWeight: '900', color: '#483072' },
  medalWhite: { color: '#FFFFFF' },
  rowAvatarImg: { width: 24, height: 24, borderRadius: 12 },
  rowName: { flex: 1, fontSize: 13, fontWeight: '800', color: '#2F1B4E' },
  rowPoints: { fontSize: 14, fontWeight: '900', color: '#4C2884', fontVariant: ['tabular-nums'] },
  timePill: { backgroundColor: '#E0F2FE', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 },
  timePillText: { fontSize: 11, fontWeight: '800', color: '#0369A1' },
  dotsSeparator: { textAlign: 'center', color: '#94A3B8', fontWeight: '900', letterSpacing: 3 },
  pinnedRow: { backgroundColor: '#FFF1F5', borderWidth: 1.5, borderColor: '#E11D62' },
  pinnedRank: { fontSize: 13, fontWeight: '900', color: '#E11D62', minWidth: 26, textAlign: 'center' },
  pinnedPoints: { fontSize: 14, fontWeight: '900', color: '#E11D62' },
  emptyText: { textAlign: 'center', color: '#644F82', fontWeight: '700', paddingVertical: 10 },
  countryCard: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E8DCF5', padding: 12, gap: 9 },
  countryHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  countryHeaderImg: { width: 22, height: 22 },
  countryHeader: { fontSize: 15, fontWeight: '900', color: '#392259' },
  countryBarRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  countryLabelWrap: { width: 98, flexDirection: 'row', alignItems: 'center', gap: 6 },
  countryFlagName: { flex: 1, fontSize: 12, fontWeight: '800', color: '#33224D' },
  countryTrack: { flex: 1, height: 10, borderRadius: 99, backgroundColor: '#F1EAF9', overflow: 'hidden' },
  countryFill: { height: '100%', borderRadius: 99 },
  countryCount: { minWidth: 42, textAlign: 'right', fontSize: 12, fontWeight: '800', color: '#4B306D' },
  topCountryBanner: {
    flexDirection: 'row', justifyContent: 'center', gap: 7,
    backgroundColor: '#FFFBEB', borderColor: '#FDE68A', borderWidth: 1, borderRadius: 14, padding: 9, alignItems: 'center',
  },
  topCountryImg: { width: 20, height: 20 },
  topCountryText: { color: '#78350F', fontSize: 13, fontWeight: '900' },
  privacyBox: { alignItems: 'center', gap: 8, paddingVertical: 4 },
  privacyText: { fontSize: 11, fontWeight: '700', color: '#6B5A87', textAlign: 'center' },
  consentActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  consentBtn: { backgroundColor: '#5B3787', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 },
  consentBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  consentAltBtn: { backgroundColor: '#F2E9FF', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 },
  consentAltText: { color: '#48266C', fontSize: 12, fontWeight: '800' },
  errorText: { color: '#B91C1C', fontSize: 12, fontWeight: '800' },
});

