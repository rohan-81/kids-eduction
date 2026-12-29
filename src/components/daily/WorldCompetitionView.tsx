import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle, Path } from 'react-native-svg';
import { REWARD_ART } from '../../utils/imageHelper';

const GLOBE_3D = require('../../../assets/images/3d_style/new_icon_globe.webp');
import { countryDisplay, dailyAlias, dailyBoardCopy, dailyUiCopy, stateDisplay } from '../../data/dailyBoardCopy';
import type { BoardTab, DailyBoard } from '../../services/dailyGameApi';
import type { AgeGroup, AppLanguage } from '../../types';
import { computeRankPercentile } from '../../utils/dailyBoardLocal';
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
  selectedCountry?: string;
  onSelectCountry?: (code: string) => void;
  selectedState?: string;
  onSelectState?: (code: string) => void;
  onLoadMore?: () => void;
  loadingMore?: boolean;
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
  selectedCountry = '', onSelectCountry, selectedState = '', onSelectState, onLoadMore, loadingMore,
}: Props) {
  const { width } = useWindowDimensions();
  const narrow = width < 420;
  const copy = dailyBoardCopy[language];
  const ui = dailyUiCopy[language];
  const entries = board?.entries ?? [];
  const shownEntries = entries.length > 5 ? entries : entries.slice(0, 5);
  const myEntry = board?.my_entry;
  const effectiveMyKey = myAliasKey ?? myEntry?.alias;
  const showPinnedRow = !!myEntry && !shownEntries.some(item => item.alias === effectiveMyKey);
  const countryList = board?.country_counts ?? [];
  const stateList = board?.state_counts ?? [];
  const maxCountryPlayers = Math.max(1, countryList[0]?.players ?? 1);
  const maxStatePlayers = Math.max(1, stateList[0]?.players ?? 1);
  const topCountry = countryList[0] ? countryDisplay(countryList[0].country, language) : undefined;
  const myAlias = myEntry ? dailyAlias(myEntry.alias, language) : undefined;
  const percentile = board?.percentile ?? computeRankPercentile(board?.my_place, board?.players);
  const activeCountryCode = selectedCountry || board?.selected_country || '';
  const activeStateCode = selectedState || board?.selected_state || '';
  const scopeRankHeading = tab === 'country' && activeCountryCode
    ? `${countryDisplay(activeCountryCode, language).flag} ${countryDisplay(activeCountryCode, language).name}`
    : tab === 'state' && activeStateCode
      ? `${stateDisplay(activeStateCode, language).flag} ${stateDisplay(activeStateCode, language).name}`
      : ui.inWorld;
  const scopePlace = tab === 'country'
    ? (board?.country_place ?? board?.my_place)
    : tab === 'state'
      ? (board?.state_place ?? board?.my_place)
      : board?.my_place;

  return (
    <View style={styles.container}>
      {/* Age Pill */}
      <View style={styles.metaRow}>
        <View style={styles.agePill}>
          <Text style={styles.ageText}>🎓 {ui.ageLabels[ageGroup]}</Text>
        </View>
      </View>

      {/* Sky clay world map hero (one static SVG of soft shapes) */}
      <View style={styles.mapCard}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 240">
            <Path d="M0,150 Q140,100 280,165 T400,130 L400,240 L0,240 Z" fill="#FFFFFF" opacity="0.14" />
            <Circle cx="330" cy="48" r="76" fill="#FFFFFF" opacity="0.14" />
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
          {countryList.slice(0, 5).map(item => {
            const pos = PIN_POSITIONS[item.country] ?? { left: '48%', top: '42%', color: '#6366F1' };
            const info = countryDisplay(item.country, language);
            return (
              <View key={item.country} style={[styles.pinBadge, { left: pos.left, top: pos.top }]}>
                <View style={[styles.pinColorDot, { backgroundColor: pos.color }]} />
                <Text style={styles.pinFlag}>{info.flag}</Text>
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
              {scopeRankHeading} <Text style={styles.bigRankNum}>#{formatNumberDigits(scopePlace ?? board.my_place, language)}</Text>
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

      {/* Interactive Country / State Filter Chips when browsing Country or State */}
      {tab === 'country' && countryList.length > 0 && onSelectCountry && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChipsRow}>
          {countryList.map(item => {
            const cInfo = countryDisplay(item.country, language);
            const active = activeCountryCode === item.country;
            return (
              <Pressable key={item.country} accessibilityRole="button"
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => onSelectCountry(item.country)}>
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {cInfo.flag} {cInfo.name} ({formatNumberDigits(item.players, language)})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
      {tab === 'state' && stateList.length > 0 && onSelectState && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChipsRow}>
          {stateList.map(item => {
            const sInfo = stateDisplay(item.state, language);
            const active = activeStateCode === item.state;
            return (
              <Pressable key={item.state} accessibilityRole="button"
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => onSelectState(item.state)}>
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {sInfo.flag} {sInfo.name} ({formatNumberDigits(item.players, language)})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {/* Ranked Leaderboard Entries + Pinned User Row */}
      <View style={styles.listCard}>
        {tab === 'country' && !activeCountryCode && !child ? (
          <Text style={styles.emptyText}>{countryList.length ? ui.filterCountryPlaceholder : ui.joinToSeeRank}</Text>
        ) : tab === 'state' && !activeStateCode && !child ? (
          <Text style={styles.emptyText}>{stateList.length ? ui.filterStatePlaceholder : ui.joinToSeeRank}</Text>
        ) : shownEntries.length ? (
          <>
            {shownEntries.map(entry => {
              const alias = dailyAlias(entry.alias, language);
              const countryInfo = countryDisplay(entry.country, language);
              const stateInfo = entry.state ? stateDisplay(entry.state, language) : undefined;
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
                    {(isMine && myDisplayName) || entry.display_name || alias.name}
                    {countryInfo.code ? ` ${countryInfo.flag} ${countryInfo.name}` : ''}
                    {tab === 'state' && stateInfo?.code ? ` · ${stateInfo.name}` : ''}
                  </Text>
                  {typeof entry.rank_delta === 'number' && entry.rank_delta !== 0 && (
                    <Text style={[styles.deltaTag, entry.rank_delta > 0 ? styles.deltaUpText : styles.deltaDownText]}>
                      {entry.rank_delta > 0 ? `▲${formatNumberDigits(entry.rank_delta, language)}` : `▼${formatNumberDigits(Math.abs(entry.rank_delta), language)}`}
                    </Text>
                  )}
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
                  <Text style={styles.rowName} numberOfLines={1}>{myDisplayName || myEntry.display_name || myAlias.name}</Text>
                  <Text style={styles.pinnedPoints}>{formatNumberDigits(myEntry.points, language)}</Text>
                </View>
              </>
            )}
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

      {/* Country Competition Bars (Img 5) */}
      <View style={styles.countryCard}>
        <View style={styles.countryHeaderRow}>
          <Image source={GLOBE_3D} style={styles.countryHeaderImg} contentFit="contain" />
          <Text style={styles.countryHeader}>{ui.countryRace}</Text>
        </View>
        {countryList.length ? (
          <>
            {countryList.slice(0, 6).map((item, idx) => {
              const info = countryDisplay(item.country, language);
              const pct = Math.max(12, Math.round((item.players / maxCountryPlayers) * 100));
              return (
                <Pressable key={item.country} accessibilityRole="button"
                  style={styles.countryBarRow}
                  onPress={() => {
                    onSelectTab('country');
                    onSelectCountry?.(item.country);
                  }}>
                  <View style={styles.countryLabelWrap}>
                    <View style={[styles.pinColorDot, { backgroundColor: BAR_COLORS[idx % BAR_COLORS.length] }]} />
                    <Text style={styles.countryFlagName} numberOfLines={1}>
                      {info.flag} {info.name}
                    </Text>
                  </View>
                  <View style={styles.countryTrack}>
                    <View style={[styles.countryFill, { width: `${pct}%`, backgroundColor: BAR_COLORS[idx % BAR_COLORS.length] }]} />
                  </View>
                  <Text style={styles.countryCount}>{formatNumberDigits(item.players, language)}</Text>
                </Pressable>
              );
            })}
            {topCountry && (
              <View style={styles.topCountryBanner}>
                <Image source={REWARD_ART.trophy} style={styles.topCountryImg} contentFit="contain" />
                <Text style={styles.topCountryText}>
                  {ui.topCountryToday} {topCountry.flag} {topCountry.name}
                </Text>
              </View>
            )}
          </>
        ) : (
          <Text style={styles.emptyText}>{copy.empty}</Text>
        )}
      </View>

      {/* State Breakdown Card when real DB states exist */}
      {stateList.length > 0 && (
        <View style={styles.countryCard}>
          <View style={styles.countryHeaderRow}>
            <Text style={styles.pinFlag}>📍</Text>
            <Text style={styles.countryHeader}>{ui.stateRace}</Text>
          </View>
          {stateList.slice(0, 5).map((item, idx) => {
            const info = stateDisplay(item.state, language);
            const pct = Math.max(12, Math.round((item.players / maxStatePlayers) * 100));
            return (
              <Pressable key={item.state} accessibilityRole="button"
                style={styles.countryBarRow}
                onPress={() => {
                  onSelectTab('state');
                  onSelectState?.(item.state);
                }}>
                <View style={styles.countryLabelWrap}>
                  <View style={[styles.pinColorDot, { backgroundColor: BAR_COLORS[(idx + 2) % BAR_COLORS.length] }]} />
                  <Text style={styles.countryFlagName} numberOfLines={1}>
                    {info.flag} {info.name}
                  </Text>
                </View>
                <View style={styles.countryTrack}>
                  <View style={[styles.countryFill, { width: `${pct}%`, backgroundColor: BAR_COLORS[(idx + 2) % BAR_COLORS.length] }]} />
                </View>
                <Text style={styles.countryCount}>{formatNumberDigits(item.players, language)}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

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
  agePill: { backgroundColor: '#E3F7DE', borderColor: '#A5E496', borderWidth: 1, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 },
  ageText: { color: '#1F5A14', fontSize: 14, fontWeight: '900' },
  mapCard: {
    backgroundColor: '#2D93D6', borderRadius: 28, padding: 14, alignItems: 'center', gap: 10,
    overflow: 'hidden', position: 'relative', borderWidth: 3, borderColor: '#8ED7FF', borderBottomWidth: 8, borderBottomColor: '#1F6FA8' },
  mapCanvas: { width: '100%', height: 156, position: 'relative' },
  pinBadge: {
    position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#FFFFFFF5', borderRadius: 99, paddingHorizontal: 7, paddingVertical: 3,
    borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: '#E6DCF2',
  },
  pinColorDot: { width: 8, height: 8, borderRadius: 4 },
  pinFlag: { fontSize: 14 },
  pinText: { fontSize: 12, fontWeight: '900', color: '#2B2757' },
  mapCountLine: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', textAlign: 'center' },
  mapCountGold: { color: '#FFE88A', fontSize: 18, fontWeight: '900' },
  livePill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#46A835',
    borderRadius: 99, paddingHorizontal: 12, paddingVertical: 5, borderBottomWidth: 3, borderBottomColor: '#2F7F22' },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#BBF7D0' },
  liveText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  rankCard: {
    backgroundColor: '#FFFFFF', borderRadius: 26, padding: 14, alignItems: 'center', gap: 8,
    borderWidth: 2, borderColor: '#FF9F91', borderBottomWidth: 7, borderBottomColor: '#FF7563' },
  rankIdentityRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rankAvatarImg: { width: 28, height: 28, borderRadius: 18 },
  youBadge: { backgroundColor: '#FF7563', borderRadius: 99, paddingHorizontal: 7, paddingVertical: 2 },
  youBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  rankAlias: { fontSize: 15, fontWeight: '900', color: '#2B2757' },
  bigRankLine: { fontSize: 20, fontWeight: '900', color: '#2B2757' },
  bigRankNum: { fontSize: 28, color: '#CF4232' },
  rankChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  placeChip: { backgroundColor: '#FFF3C6', borderColor: '#FFCE85', borderWidth: 1, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 },
  placeChipText: { color: '#78350F', fontSize: 14, fontWeight: '800' },
  percentChip: { backgroundColor: '#F5A623', borderColor: '#D98318', borderWidth: 0, borderBottomWidth: 3, borderBottomColor: '#D98318' },
  percentChipText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  localHintText: { fontSize: 14, fontWeight: '700', color: '#CF4232', textAlign: 'center' },
  emptyRankBox: { alignItems: 'center', gap: 8 },
  emptyRankTitle: { fontSize: 15, fontWeight: '800', color: '#2B2757', textAlign: 'center' },
  scopeRow: { flexDirection: 'row', gap: 6 },
  scopeRowWrap: { flexWrap: 'wrap' },
  scopeTab: {
    flex: 1, backgroundColor: '#FFFFFF', borderRadius: 16, paddingVertical: 9, paddingHorizontal: 6,
    borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 4, borderBottomColor: '#E6DCF2', alignItems: 'center',
  },
  scopeTabHalf: { flexBasis: '47%', flexGrow: 1 },
  scopeTabActive: { backgroundColor: '#FF7563', borderBottomWidth: 4, borderBottomColor: '#CF4232', borderColor: '#FF9F91'},
  scopeTabText: { fontSize: 14, fontWeight: '800', color: '#2B2757' },
  scopeTabTextActive: { color: '#FFFFFF' },
  listCard: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: '#E6DCF2', padding: 10, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 18, backgroundColor: '#F1ECFF' },
  medalCircle: { width: 26, height: 26, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFE9FA' },
  goldCircle: { backgroundColor: '#F5A623' },
  silverCircle: { backgroundColor: '#7C77A8' },
  bronzeCircle: { backgroundColor: '#D97706' },
  medalText: { fontSize: 14, fontWeight: '900', color: '#2B2757' },
  medalWhite: { color: '#FFFFFF' },
  rowAvatarImg: { width: 24, height: 24, borderRadius: 16 },
  rowName: { flex: 1, fontSize: 15, fontWeight: '800', color: '#2B2757' },
  rowPoints: { fontSize: 15, fontWeight: '900', color: '#2B2757', fontVariant: ['tabular-nums'] },
  timePill: { backgroundColor: '#E4F5FF', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 },
  timePillText: { fontSize: 14, fontWeight: '800', color: '#0B4A75' },
  dotsSeparator: { textAlign: 'center', color: '#7C77A8', fontWeight: '900', letterSpacing: 3 },
  pinnedRow: { backgroundColor: '#FFE0DA', borderWidth: 2, borderColor: '#FF9F91'},
  pinnedRank: { fontSize: 15, fontWeight: '900', color: '#CF4232', minWidth: 26, textAlign: 'center' },
  pinnedPoints: { fontSize: 15, fontWeight: '900', color: '#CF4232' },
  emptyText: { textAlign: 'center', color: '#5F5A8E', fontWeight: '700', paddingVertical: 10 },
  countryCard: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: '#E6DCF2', padding: 12, gap: 9 },
  countryHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  countryHeaderImg: { width: 22, height: 22 },
  countryHeader: { fontSize: 15, fontWeight: '900', color: '#2B2757' },
  countryBarRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  countryLabelWrap: { width: 98, flexDirection: 'row', alignItems: 'center', gap: 6 },
  countryFlagName: { flex: 1, fontSize: 14, fontWeight: '800', color: '#2B2757' },
  countryTrack: { flex: 1, height: 10, borderRadius: 99, backgroundColor: '#F1EAF9', overflow: 'hidden' },
  countryFill: { height: '100%', borderRadius: 99 },
  countryCount: { minWidth: 42, textAlign: 'right', fontSize: 14, fontWeight: '800', color: '#2B2757' },
  topCountryBanner: {
    flexDirection: 'row', justifyContent: 'center', gap: 7,
    backgroundColor: '#FFF3C6', borderColor: '#FFFFFF', borderWidth: 2, borderRadius: 18, padding: 9, alignItems: 'center', borderBottomWidth: 5, borderBottomColor: '#FFCE85' },
  topCountryImg: { width: 20, height: 20 },
  topCountryText: { color: '#78350F', fontSize: 15, fontWeight: '900' },
  privacyBox: { alignItems: 'center', gap: 8, paddingVertical: 4 },
  privacyText: { fontSize: 14, fontWeight: '700', color: '#5F5A8E', textAlign: 'center' },
  consentActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  consentBtn: { backgroundColor: '#7FD86C', borderTopWidth: 2, borderTopColor: '#A5E496', borderBottomWidth: 4, borderBottomColor: '#46A835', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  consentBtnText: { color: '#1F5A14', fontSize: 15, fontWeight: '900' },
  consentAltBtn: { backgroundColor: '#F1ECFF', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 4, borderBottomColor: '#DCD2F7' },
  consentAltText: { color: '#2B2757', fontSize: 14, fontWeight: '800' },
  errorText: { color: '#B91C1C', fontSize: 14, fontWeight: '800' },
  filterChipsRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    backgroundColor: '#FFFFFF', borderRadius: 99, paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 4, borderBottomColor: '#E6DCF2',
  },
  filterChipActive: { backgroundColor: '#FF7563', borderBottomWidth: 4, borderBottomColor: '#CF4232', borderColor: '#FF9F91'},
  filterChipText: { fontSize: 14, fontWeight: '800', color: '#2B2757' },
  filterChipTextActive: { color: '#FFFFFF' },
  deltaTag: { fontSize: 14, fontWeight: '900' },
  deltaUpText: { color: '#2F7F22' },
  deltaDownText: { color: '#B91C1C' },
  loadMoreBtn: {
    alignSelf: 'center', marginTop: 4, backgroundColor: '#F1ECFF', borderRadius: 99,
    paddingHorizontal: 16, paddingVertical: 7, borderWidth: 1, borderColor: '#D8B4FE',
  },
  loadMoreText: { fontSize: 14, fontWeight: '900', color: '#2D93D6' },
});

