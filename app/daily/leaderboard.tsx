import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Header } from '../../src/components/Header';
import { BottomNav } from '../../src/components/BottomNav';
import { AppGlobalBackground } from '../../src/components/common/AppGlobalBackground';
import { ParentGateModal } from '../../src/components/fun';
import { TopPlayersPodiumView } from '../../src/components/daily/TopPlayersPodiumView';
import { useApp } from '../../src/context/AppContext';
import { dailyBoardCopy, dailyUiCopy } from '../../src/data/dailyBoardCopy';
import { getDailyBoard, getDailyConsent, setDailyConsent, type BoardPeriod, type DailyBoard } from '../../src/services/dailyGameApi';
import { readDailyMeta, readDailyResults, type DailyMetaMap, type DailyResults } from '../../src/services/dailyGameStorage';
import { mergeBoardWithLocal } from '../../src/utils/dailyBoardLocal';
import { dailyClock } from '../../src/utils/dailyGames';
import type { AgeGroup } from '../../src/types';

type BoardAgeFilter = 'all' | AgeGroup;
const AGE_FILTER_OPTIONS: BoardAgeFilter[] = ['all', '2-4', '4-6', '6-8'];

const AGE_FILTER_LABELS: Record<string, Record<BoardAgeFilter, string>> = {
  gu: { all: 'બધા ધોરણ', '2-4': '૨–૪', '4-6': '૪–૬', '6-8': '૬–૮' },
  hi: { all: 'सभी कक्षा', '2-4': '२–४', '4-6': '४–६', '6-8': '६–૮' },
  en: { all: 'All Classes', '2-4': '2–4', '4-6': '4–6', '6-8': '6–8' },
};

export default function DailyLeaderboardScreen() {
  const { language, ageGroup, currentUser, activeProfileId, progress } = useApp();
  const copy = dailyBoardCopy[language];
  const ui = dailyUiCopy[language];
  const child = currentUser ? Number(activeProfileId) || undefined : undefined;
  const scope = `${currentUser?.id ?? 'guest'}:${activeProfileId}`;

  const [podiumPeriod, setPodiumPeriod] = useState<BoardPeriod>('week');
  const [boardAge, setBoardAge] = useState<BoardAgeFilter>(ageGroup);
  const userPickedAgeRef = useRef(false);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [revision, setRevision] = useState(0);
  const [board, setBoard] = useState<{ key: string; board?: DailyBoard }>();
  const [todayResults, setTodayResults] = useState<DailyResults>({});
  const [dailyMeta, setDailyMeta] = useState<DailyMetaMap>({});
  const [consent, setConsent] = useState<{ child: number; optedIn: boolean }>();
  const [gate, setGate] = useState<{ kind: 'consent'; state: string }>();
  const [clock, setClock] = useState(dailyClock);
  const prevDayRef = useRef(clock.day);

  // Default to the user's own standard once hydrated unless they manually picked another class.
  useEffect(() => {
    if (!userPickedAgeRef.current) {
      setBoardAge(ageGroup);
    }
  }, [ageGroup]);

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

  const key = [child, 'podium', podiumPeriod, boardAge, clock.day, revision].join(':');
  const boardCacheRef = useRef<Record<string, DailyBoard>>({});
  const cachedBoard = boardCacheRef.current[key];
  const shown = board?.key === key ? board : cachedBoard ? { key, board: cachedBoard } : undefined;

  useEffect(() => {
    setPage(1);
  }, [child, podiumPeriod, boardAge]);

  useFocusEffect(useCallback(() => {
    let active = true;
    const refresh = (targetPage = page) => getDailyBoard(boardAge, 'world', podiumPeriod, child, undefined, {
      page: targetPage,
      pageSize: 25,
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
  }, [boardAge, podiumPeriod, child, key, page]));

  useFocusEffect(useCallback(() => {
    void revision;
    let active = true;
    Promise.all([readDailyResults(scope), readDailyMeta(scope)]).then(([res, meta]) => {
      if (active) {
        setTodayResults(res);
        setDailyMeta(meta);
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [scope, revision]));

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
    period: podiumPeriod,
    game: undefined,
    results: todayResults,
    meta: dailyMeta,
  });

  const myDisplayName = progress.childName || undefined;

  return (
    <SafeAreaView style={styles.screen}>
      <AppGlobalBackground id="dailyBoardBg" />
      <View style={styles.header}>
        <Header title={ui.podiumTitle} backHref="/daily" showStars />
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.ageFilterRow}>
          {AGE_FILTER_OPTIONS.map(opt => {
            const selected = boardAge === opt;
            return (
              <Pressable
                key={opt}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[styles.agePill, selected && styles.agePillActive]}
                onPress={() => {
                  userPickedAgeRef.current = true;
                  setBoardAge(opt);
                }}
              >
                <Text style={[styles.agePillText, selected && styles.agePillTextActive]} numberOfLines={1}>
                  {AGE_FILTER_LABELS[language]?.[opt] ?? AGE_FILTER_LABELS.en[opt]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {!shown ? (
          <ActivityIndicator color="#64409A" style={styles.loader} />
        ) : !shown.board ? (
          <Pressable accessibilityRole="button" style={styles.retryCard} onPress={() => setRevision(value => value + 1)}>
            <Text style={styles.retryText}>{copy.unavailable}</Text>
          </Pressable>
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
            todayResults={todayResults}
            knownConsent={knownConsent}
            onRequestConsent={stateCode => setGate({ kind: 'consent', state: stateCode })}
            loadingMore={loadingMore}
            onLoadMore={() => { setLoadingMore(true); setPage(p => p + 1); }}
          />
        )}
      </ScrollView>

      <BottomNav activeTab="games" />

      <ParentGateModal
        visible={!!gate}
        language={language}
        reason={copy.parent}
        onCancel={() => setGate(undefined)}
        onSuccess={() => {
          setGate(undefined);
          if (!knownConsent || !gate) return;
          setDailyConsent(knownConsent.child, !knownConsent.optedIn, gate.state).then(value => {
            setConsent({ child: knownConsent.child, optedIn: value.opted_in });
            setRevision(count => count + 1);
          }).catch(() => {});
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
  ageFilterRow: {
    flexDirection: 'row', gap: 6, justifyContent: 'center',
  },
  agePill: {
    flex: 1, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 16,
    minHeight: 40, justifyContent: 'center', backgroundColor: '#FFFFFF', borderTopWidth: 2, borderTopColor: '#FFFFFF', borderBottomWidth: 4, borderBottomColor: '#E6DCF2', alignItems: 'center',
  },
  agePillActive: { backgroundColor: '#FF7563', borderBottomWidth: 4, borderBottomColor: '#CF4232', borderColor: '#FF9F91' },
  agePillText: { fontSize: 15, fontWeight: '900', color: '#2B2757' },
  agePillTextActive: { color: '#FFFFFF' },
  loader: { paddingVertical: 24 },
  retryCard: { backgroundColor: '#FFFFFF', borderRadius: 26, padding: 18, gap: 8, alignItems: 'center', borderTopWidth: 2, borderTopColor: '#FFFFFF', borderBottomWidth: 7, borderBottomColor: '#F2DFC2', shadowColor: '#32235A', shadowOffset: { width: 2, height: 8 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 3 },
  retryText: { textAlign: 'center', fontSize: 16, lineHeight: 23, fontWeight: '800', color: '#2B2757' },
});
