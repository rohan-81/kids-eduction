import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Header } from '../../src/components/Header';
import { BottomNav } from '../../src/components/BottomNav';
import { AppGlobalBackground } from '../../src/components/common/AppGlobalBackground';
import { ParentGateModal } from '../../src/components/fun';
import { WorldCompetitionView } from '../../src/components/daily/WorldCompetitionView';
import { WinnersBoardView } from '../../src/components/daily/WinnersBoardView';
import { LeagueLadderView } from '../../src/components/daily/LeagueLadderView';
import { TopPlayersPodiumView } from '../../src/components/daily/TopPlayersPodiumView';
import { useApp } from '../../src/context/AppContext';
import { dailyBoardCopy, dailyUiCopy } from '../../src/data/dailyBoardCopy';
import { getDailyBoard, getDailyConsent, getDailyTrophies, getDailyWinners, setDailyConsent, type BoardPeriod, type BoardTab, type DailyAward, type DailyBoard, type DailyHistoryItem, type DailyTrophy, type DailyWinner } from '../../src/services/dailyGameApi';
import { readDailyMeta, readDailyResults, type DailyMetaMap, type DailyResults } from '../../src/services/dailyGameStorage';
import { readDailyReminder, setDailyReminder, supportsDailyReminders } from '../../src/services/dailyReminders';
import { mergeBoardWithLocal, mergeWinnersWithLocal } from '../../src/utils/dailyBoardLocal';
import { availableDailyGames, dailyClock, type DailyGame } from '../../src/utils/dailyGames';
import type { AgeGroup } from '../../src/types';

type BoardView = 'podium' | 'world' | 'winners' | 'league';
type BoardAgeFilter = 'all' | AgeGroup;
const VIEWS: BoardView[] = ['podium', 'world', 'winners', 'league'];
const AGE_FILTER_OPTIONS: BoardAgeFilter[] = ['all', '2-4', '4-6', '6-8'];

const AGE_FILTER_LABELS: Record<string, Record<BoardAgeFilter, string>> = {
  gu: { all: 'બધા ધોરણ', '2-4': '૨–૪', '4-6': '૪–૬', '6-8': '૬–૮' },
  hi: { all: 'सभी कक्षा', '2-4': '२–४', '4-6': '४–६', '6-8': '६–૮' },
  en: { all: 'All Classes', '2-4': '2–4', '4-6': '4–6', '6-8': '6–8' },
};

function parseView(value?: string): BoardView {
  return VIEWS.includes(value as BoardView) ? (value as BoardView) : 'podium';
}

export default function DailyLeaderboardScreen() {
  const { width } = useWindowDimensions();
  const narrow = width < 440;
  const { game: linkedGame, view: linkedView } = useLocalSearchParams<{ game?: string; view?: string }>();
  const { language, ageGroup, currentUser, activeProfileId, progress } = useApp();
  const copy = dailyBoardCopy[language];
  const ui = dailyUiCopy[language];
  const child = currentUser ? Number(activeProfileId) || undefined : undefined;
  const scope = `${currentUser?.id ?? 'guest'}:${activeProfileId}`;
  const games = availableDailyGames(ageGroup);

  const [view, setView] = useState<BoardView>(() => parseView(linkedView));
  const [game] = useState<DailyGame | undefined>(() => games.find(item => item === linkedGame));
  const [worldTab, setWorldTab] = useState<BoardTab>('world');
  const [podiumPeriod, setPodiumPeriod] = useState<BoardPeriod>('week');
  const [boardAge, setBoardAge] = useState<BoardAgeFilter>('all');
  const [winnersTab, setWinnersTab] = useState<'today' | 'yesterday' | 'trophies'>('today');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [selectedState, setSelectedState] = useState('');
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [revision, setRevision] = useState(0);
  const [board, setBoard] = useState<{ key: string; board?: DailyBoard }>();
  const [winners, setWinners] = useState<{ period: 'today' | 'yesterday'; entries: DailyWinner[] }>();
  const [winnersLoading, setWinnersLoading] = useState(false);
  const [winnersError, setWinnersError] = useState(false);
  const [trophies, setTrophies] = useState<{ child: number; items: DailyTrophy[]; awards: DailyAward[]; history: DailyHistoryItem[] }>();
  const [todayResults, setTodayResults] = useState<DailyResults>({});
  const [dailyMeta, setDailyMeta] = useState<DailyMetaMap>({});
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [consent, setConsent] = useState<{ child: number; optedIn: boolean }>();
  const [gate, setGate] = useState<{ kind: 'consent'; state: string } | { kind: 'reminder'; enabled: boolean }>();
  const [reminderError, setReminderError] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const [clock, setClock] = useState(dailyClock);
  const prevDayRef = useRef(clock.day);

  useEffect(() => {
    if (linkedView) setView(parseView(linkedView));
  }, [linkedView]);

  useEffect(() => {
    if (prevDayRef.current !== clock.day) {
      prevDayRef.current = clock.day;
      setRevision(value => value + 1);
    }
  }, [clock.day]);

  useFocusEffect(useCallback(() => {
    setClock(dailyClock());
    const interval = setInterval(() => setClock(dailyClock()), 1000);
    return () => clearInterval(interval);
  }, []));

  const activeTab: BoardTab = view === 'league' ? 'league' : view === 'world' ? worldTab : 'world';
  const activePeriod: BoardPeriod = view === 'league'
    ? 'week'
    : view === 'podium'
      ? podiumPeriod
      : view === 'winners'
        ? (winnersTab === 'yesterday' ? 'yesterday' : 'today')
        : 'today';
  const activeGame = view === 'world' ? game : undefined;
  const effectiveAge: BoardAgeFilter = view === 'league' ? ageGroup : boardAge;
  const key = [child, view, activeTab, activePeriod, effectiveAge, activeGame, selectedCountry, selectedState, clock.day, revision].join(':');
  const boardCacheRef = useRef<Record<string, DailyBoard>>({});
  const cachedBoard = boardCacheRef.current[key];
  const shown = board?.key === key ? board : cachedBoard ? { key, board: cachedBoard } : undefined;

  useEffect(() => {
    setPage(1);
  }, [child, view, activeTab, activePeriod, effectiveAge, activeGame, selectedCountry, selectedState, ageGroup]);

  useFocusEffect(useCallback(() => {
    if (view === 'winners') return;
    let active = true;
    const refresh = (targetPage = page) => getDailyBoard(effectiveAge, activeTab, activePeriod, child, activeGame, {
      page: targetPage,
      pageSize: 25,
      country: activeTab === 'country' ? selectedCountry || undefined : undefined,
      state: activeTab === 'state' ? selectedState || undefined : undefined,
    })
      .then(value => {
        if (!active) return;
        if (targetPage === 1) {
          boardCacheRef.current[key] = value;
        }
        if (targetPage > 1) {
          setBoard(prev => {
            if (!prev || prev.key !== key || !prev.board) return { key, board: value };
            const seen = new Set(prev.board.entries.map(e => `${e.rank}:${e.alias}`));
            const appended = [...prev.board.entries, ...value.entries.filter(e => !seen.has(`${e.rank}:${e.alias}`))];
            return { key, board: { ...value, entries: appended } };
          });
          setLoadingMore(false);
        } else {
          setBoard({ key, board: value });
        }
      })
      .catch(() => {
        if (!active) return;
        setLoadingMore(false);
        if (targetPage === 1 && !boardCacheRef.current[key]) {
          setBoard(previous => previous?.key === key && previous.board ? previous : { key });
        }
      });
    void refresh(page);
    const timer = page === 1 ? setInterval(() => void refresh(1), 30_000) : undefined;
    return () => { active = false; if (timer) clearInterval(timer); };
  }, [view, effectiveAge, activeTab, activePeriod, child, activeGame, selectedCountry, selectedState, key, page]));

  useFocusEffect(useCallback(() => {
    if (view !== 'winners') return;
    void revision;
    let active = true;
    const winPeriod: 'today' | 'yesterday' = winnersTab === 'yesterday' ? 'yesterday' : 'today';
    setWinnersLoading(true);
    setWinnersError(false);
    const refresh = () => getDailyWinners(ageGroup, winPeriod, child).then(value => {
      if (active) {
        setWinners({ period: winPeriod, entries: value.winners });
        setWinnersLoading(false);
        setWinnersError(false);
      }
    }).catch(() => {
      if (active) {
        setWinnersLoading(false);
        setWinnersError(true);
      }
    });
    void refresh();
    const timer = setInterval(refresh, 30_000);
    return () => { active = false; clearInterval(timer); };
  }, [view, winnersTab, ageGroup, child, revision]));

  useFocusEffect(useCallback(() => {
    void revision;
    let active = true;
    Promise.all([readDailyResults(scope), readDailyMeta(scope)]).then(([res, meta]) => {
      if (active) {
        setTodayResults(res);
        setDailyMeta(meta);
      }
    }).catch(() => {});
    readDailyReminder().then(enabled => { if (active) setReminderEnabled(enabled); }).catch(() => {});
    if (!child || view !== 'winners' || winnersTab !== 'trophies') return () => { active = false; };
    getDailyTrophies(child).then(value => {
      if (active) setTrophies({ child, items: value.trophies, awards: value.awards ?? [], history: value.history ?? [] });
    }).catch(() => {});
    return () => { active = false; };
  }, [child, scope, revision, view, winnersTab]));

  useFocusEffect(useCallback(() => {
    void revision;
    if (!child) return;
    let active = true;
    getDailyConsent(child).then(value => {
      if (active) setConsent({ child, optedIn: value.opted_in });
    }).catch(() => { if (active) setConsent(undefined); });
    return () => { active = false; };
  }, [child, revision]));

  const knownConsent = child && consent?.child === child ? consent : undefined;
  const { board: effectiveBoard, myAliasKey, isLocalPreview } = mergeBoardWithLocal(shown?.board, {
    todayDay: clock.day,
    ageGroup,
    period: activePeriod,
    game: activeGame,
    results: todayResults,
    meta: dailyMeta,
  });

  const winnerTargetDay = view === 'winners' && winnersTab === 'yesterday' ? clock.day - 1 : clock.day;
  const mergedWinners = mergeWinnersWithLocal(winners?.entries, {
    targetDay: winnerTargetDay,
    ageGroup,
    results: todayResults,
    meta: dailyMeta,
  });

  const hours = String(Math.floor(clock.remainingSeconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor(clock.remainingSeconds / 60) % 60).padStart(2, '0');
  const seconds = String(clock.remainingSeconds % 60).padStart(2, '0');

  const viewTitles: Record<BoardView, string> = {
    podium: ui.podiumTitle,
    world: ui.worldTitle,
    winners: ui.winnersTitle,
    league: ui.leagueSuffix,
  };
  const myDisplayName = progress.childName || undefined;

  return (
    <SafeAreaView style={styles.screen}>
      <AppGlobalBackground id="dailyBoardBg" />
      <View style={styles.header}>
        <Header title={viewTitles[view]} backHref="/daily" showStars />
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.viewSwitcher, narrow && styles.viewSwitcherWrap]}>
          {VIEWS.map(item => (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: view === item }}
              style={[styles.viewPill, narrow && styles.viewPillHalf, view === item && styles.viewPillActive]}
              onPress={() => setView(item)}
            >
              <Text style={[styles.viewPillText, view === item && styles.viewPillTextActive]} numberOfLines={1}>
                {viewTitles[item]}
              </Text>
            </Pressable>
          ))}
        </View>

        {(view === 'podium' || view === 'world') && (
          <View style={styles.ageFilterRow}>
            {AGE_FILTER_OPTIONS.map(opt => {
              const selected = boardAge === opt;
              return (
                <Pressable
                  key={opt}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[styles.agePill, selected && styles.agePillActive]}
                  onPress={() => setBoardAge(opt)}
                >
                  <Text style={[styles.agePillText, selected && styles.agePillTextActive]} numberOfLines={1}>
                    {AGE_FILTER_LABELS[language]?.[opt] ?? AGE_FILTER_LABELS.en[opt]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {!shown && view !== 'winners' ? (
          <ActivityIndicator color="#64409A" style={styles.loader} />
        ) : shown && !shown.board && view !== 'winners' ? (
          <Pressable accessibilityRole="button" style={styles.retryCard} onPress={() => setRevision(value => value + 1)}>
            <Text style={styles.retryText}>{copy.unavailable}</Text>
          </Pressable>
        ) : view === 'world' ? (
          <WorldCompetitionView
            language={language}
            ageGroup={ageGroup}
            tab={worldTab}
            onSelectTab={setWorldTab}
            board={effectiveBoard}
            myAliasKey={myAliasKey}
            myDisplayName={myDisplayName}
            isLocalPreview={isLocalPreview}
            child={child}
            knownConsent={knownConsent}
            consentError={consentError}
            onRequestConsent={stateCode => { setConsentError(false); setGate({ kind: 'consent', state: stateCode }); }}
            selectedCountry={selectedCountry}
            onSelectCountry={setSelectedCountry}
            selectedState={selectedState}
            onSelectState={setSelectedState}
            loadingMore={loadingMore}
            onLoadMore={() => { setLoadingMore(true); setPage(p => p + 1); }}
          />
        ) : view === 'winners' ? (
          <WinnersBoardView
            language={language}
            ageGroup={ageGroup}
            subTab={winnersTab}
            onSelectSubTab={setWinnersTab}
            winners={mergedWinners}
            myDisplayName={myDisplayName}
            trophies={trophies?.child === child ? trophies?.items : undefined}
            awards={trophies?.child === child ? trophies?.awards : undefined}
            history={trophies?.child === child ? trophies?.history : undefined}
            todayResults={todayResults}
            winnersLoading={winnersLoading && !winners}
            winnersError={winnersError && !winners}
            onRetryWinners={() => setRevision(r => r + 1)}
            reminderEnabled={reminderEnabled}
            reminderAvailable={supportsDailyReminders}
            reminderError={reminderError ? ({
              gu: 'રિમાઇન્ડર માટે ફોનની સૂચનાની મંજૂરી જરૂરી છે.',
              hi: 'रिमाइंडर के लिए फ़ोन की सूचना अनुमति चाहिए।',
              en: 'Allow notifications on this device to receive the reminder.',
            })[language] : undefined}
            onToggleReminder={val => {
              setReminderError(false);
              setGate({ kind: 'reminder', enabled: val });
            }}
            countdown={{ hours, minutes, seconds }}
          />
        ) : view === 'league' ? (
          <LeagueLadderView
            language={language}
            ageGroup={ageGroup}
            board={effectiveBoard}
            myAliasKey={myAliasKey}
            myDisplayName={myDisplayName}
            todayResults={todayResults}
            knownConsent={knownConsent}
            onRequestConsent={stateCode => { setConsentError(false); setGate({ kind: 'consent', state: stateCode }); }}
            loadingMore={loadingMore}
            onLoadMore={() => { setLoadingMore(true); setPage(p => p + 1); }}
          />
        ) : (
          <TopPlayersPodiumView
            language={language}
            ageGroup={ageGroup}
            period={podiumPeriod}
            onSelectPeriod={setPodiumPeriod}
            board={effectiveBoard}
            myAliasKey={myAliasKey}
            myDisplayName={myDisplayName}
            isLocalPreview={isLocalPreview}
            winners={mergedWinners}
            todayResults={todayResults}
            knownConsent={knownConsent}
            onRequestConsent={stateCode => { setConsentError(false); setGate({ kind: 'consent', state: stateCode }); }}
            loadingMore={loadingMore}
            onLoadMore={() => { setLoadingMore(true); setPage(p => p + 1); }}
          />
        )}
      </ScrollView>

      <BottomNav activeTab="games" />

      <ParentGateModal
        visible={!!gate}
        language={language}
        reason={gate?.kind === 'reminder' ? ({
          gu: 'રોજ સવારે એક રમતનું રિમાઇન્ડર ચાલુ કે બંધ કરવા માતા-પિતાની મંજૂરી.',
          hi: 'सुबह का एक खेल रिमाइंडर बदलने के लिए माता-पिता की अनुमति।',
          en: 'A parent needs to approve the daily morning game reminder setting.',
        })[language] : copy.parent}
        onCancel={() => setGate(undefined)}
        onSuccess={() => {
          setGate(undefined);
          if (gate?.kind === 'reminder') {
            void setDailyReminder(gate.enabled, language).then(enabled => {
              setReminderEnabled(enabled);
              setReminderError(gate.enabled && !enabled);
            }).catch(() => setReminderError(true));
            return;
          }
          if (!knownConsent || !gate) return;
          setDailyConsent(knownConsent.child, !knownConsent.optedIn, gate.state).then(value => {
            setConsent({ child: knownConsent.child, optedIn: value.opted_in });
            setRevision(count => count + 1);
          }).catch(() => setConsentError(true));
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: 'transparent' },
  scrollView: { flex: 1 },
  header: { width: '100%', maxWidth: 820, alignSelf: 'center' },
  content: { width: '100%', maxWidth: 820, alignSelf: 'center', paddingHorizontal: 14, paddingBottom: 180, gap: 12 },
  viewSwitcher: {
    flexDirection: 'row', gap: 5, backgroundColor: '#FFFFFF', borderRadius: 20,
    padding: 6, borderTopWidth: 2, borderTopColor: '#FFFFFF', borderBottomWidth: 6, borderBottomColor: '#DCE6F7',
    shadowColor: '#32235A', shadowOffset: { width: 2, height: 8 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 3,
  },
  viewSwitcherWrap: { flexWrap: 'wrap' },
  viewPill: { flex: 1, minHeight: 44, justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: 16, alignItems: 'center', borderBottomWidth: 4, borderBottomColor: 'transparent' },
  viewPillHalf: { flexBasis: '47%', flexGrow: 1 },
  viewPillActive: { backgroundColor: '#FFD84A', borderTopWidth: 2, borderTopColor: '#FFE88A', borderBottomWidth: 4, borderBottomColor: '#D9A000' },
  viewPillText: { fontSize: 15, fontWeight: '900', color: '#2B2757' },
  viewPillTextActive: { color: '#6B3300' },
  ageFilterRow: {
    flexDirection: 'row', gap: 6, justifyContent: 'center',
  },
  agePill: {
    flex: 1, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 16,
    minHeight: 40, justifyContent: 'center', backgroundColor: '#FFFFFF', borderTopWidth: 2, borderTopColor: '#FFFFFF', borderBottomWidth: 4, borderBottomColor: '#E6DCF2', alignItems: 'center',
  },
  agePillActive: { backgroundColor: '#FF7563', borderBottomWidth: 4, borderBottomColor: '#CF4232', borderColor: '#FF9F91'},
  agePillText: { fontSize: 15, fontWeight: '900', color: '#2B2757'},
  agePillTextActive: { color: '#FFFFFF' },
  loader: { paddingVertical: 24 },
  retryCard: { backgroundColor: '#FFFFFF', borderRadius: 26, padding: 18, gap: 8, alignItems: 'center', borderTopWidth: 2, borderTopColor: '#FFFFFF', borderBottomWidth: 7, borderBottomColor: '#F2DFC2', shadowColor: '#32235A', shadowOffset: { width: 2, height: 8 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 3 },
  retryText: { textAlign: 'center', fontSize: 16, lineHeight: 23, fontWeight: '800', color: '#2B2757' },
});
