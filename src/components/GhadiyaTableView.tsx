import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '../theme/colors';
import { spacing, radii } from '../theme/spacing';
import { LessonItem } from '../types';
import { audioService } from '../services/audioService';
import { soundEffects } from '../services/soundEffects';
import { useApp } from '../context/AppContext';
import { recordDailyMissionEvent } from '../utils/dailyMissionTracker';
import { getTodayDateKey } from '../services/storageService';
import { getScopedStorageKey } from '../utils/dailyLocks';
import {
  toGujDigits,
  toHiDigits,
  formatNumberDigits,
  HINDI_TABLE_RECITATION,
  GUJARATI_TABLE_RECITATION,
  ENGLISH_TABLE_RECITATION,
} from '../utils/languageData';
import { Glyph } from './fun';
import { Text as CloudBaseText, StyleSheet as CloudSheet, type TextProps as CloudTextBaseProps } from 'react-native';
import { scriptOf as cloudScriptOf } from './cloud/CloudText';
import { cloudFont, cloudShadow, type CloudWeight } from '../theme/cloudTheme';

// Cloud Glass type: maps each style's fontWeight onto the bundled Montserrat / Anek Gujarati face
// (Hindi keeps the system face), so text never gets a fake-bold weight on top of a Cloud font.
const CLOUD_WEIGHT: Record<string, CloudWeight> = {
  '100': 'medium', '200': 'medium', '300': 'medium', '400': 'medium', normal: 'medium', '500': 'medium',
  '600': 'semibold', '700': 'bold', bold: 'bold', '800': 'extrabold', '900': 'extrabold',
};
const CText: React.FC<CloudTextBaseProps> = ({ style, children, ...rest }) => {
  const flat = CloudSheet.flatten(style) || {};
  const lang = cloudScriptOf(children);
  const face = cloudFont(CLOUD_WEIGHT[String(flat.fontWeight ?? '600')] ?? 'semibold', lang);
  return (
    <CloudBaseText {...rest} style={[style, face, lang !== 'hi' && cloudNoWeight]}>
      {children}
    </CloudBaseText>
  );
};
const cloudNoWeight = { fontWeight: 'normal' as const };

interface GhadiyaTableViewProps {
  lessons: LessonItem[];
  completedLessonIds: string[];
  onCompleteLesson: (id: string) => void;
  onOpenLessonDetail?: (id: string) => void;
}

export const GhadiyaTableView: React.FC<GhadiyaTableViewProps> = ({
  lessons,
  completedLessonIds,
  onCompleteLesson,
  onOpenLessonDetail,
}) => {
  const { language, soundEnabled } = useApp();

  // Available tables from lessons
  const availableTableNums = Array.from(
    new Set(
      lessons.map((l) => {
        const parts = l.id.split('-');
        return parseInt(parts[1], 10) || 1;
      })
    )
  ).sort((a, b) => a - b);

  const tableList = availableTableNums.length > 0 ? availableTableNums : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  const [selectedTable, setSelectedTable] = useState<number | 'all'>(tableList[0] || 1);
  const [activeRowId, setActiveRowId] = useState<string | null>(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
  const [autoPlayingTable, setAutoPlayingTable] = useState<number | null>(null);
  const autoPlayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoPlayRunRef = useRef(0);
  const autoPlayActiveRef = useRef(false);
  const listenedDateRef = useRef<string>(getTodayDateKey());
  const listenedRowsRef = useRef<Set<string>>(new Set());

  const tableLessonsMap = tableList.reduce((acc, tNum) => {
    acc[tNum] = lessons.filter((l) => l.id.startsWith(`ghadiya-${tNum}-`));
    return acc;
  }, {} as Record<number, LessonItem[]>);

  useEffect(() => {
    let active = true;
    const todayKey = getTodayDateKey();
    listenedDateRef.current = todayKey;
    listenedRowsRef.current = new Set();
    const storageKey = getScopedStorageKey('@kidszone_ghadiya_listened', todayKey);
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const id of parsed) {
            if (typeof id === 'string') listenedRowsRef.current.add(id);
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [lessons]);

  useEffect(() => {
    if (selectedTable !== 'all' && !tableList.includes(selectedTable)) {
      setSelectedTable(tableList[0] || 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessons]);

  const activeTable =
    selectedTable === 'all'
      ? 'all'
      : tableList.includes(selectedTable)
      ? selectedTable
      : tableList[0] || 1;

  useEffect(() => {
    return () => {
      if (autoPlayTimerRef.current) {
        clearTimeout(autoPlayTimerRef.current);
      }
    };
  }, []);

  const stopAutoPlay = useCallback(() => {
    autoPlayRunRef.current += 1;
    autoPlayActiveRef.current = false;
    if (autoPlayTimerRef.current) {
      clearTimeout(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }
    setIsAutoPlaying(false);
    setAutoPlayingTable(null);
    setActiveRowId(null);
    void audioService.stop();
  }, []);

  useEffect(() => {
    if (!soundEnabled) stopAutoPlay();
  }, [soundEnabled, stopAutoPlay]);
  useEffect(() => audioService.addSpeechFailureListener(() => {
    if (autoPlayActiveRef.current) stopAutoPlay();
  }), [stopAutoPlay]);

  useFocusEffect(
    useCallback(() => {
      return () => {
        stopAutoPlay();
        soundEffects.stopAnimalSound();
      };
    }, [stopAutoPlay])
  );

  const getRowPrompt = (tNum: number, rIndex: number, item: LessonItem) => {
    const rowNum = rIndex + 1;
    if (language === 'hi') {
      const entry = HINDI_TABLE_RECITATION[tNum]?.[rowNum];
      return {
        text: entry?.text || `${toHiDigits(tNum)} गुना ${toHiDigits(rowNum)} बराबर ${toHiDigits(tNum * rowNum)}`,
        audio: entry?.audio || `${toHiDigits(tNum)} गुना ${toHiDigits(rowNum)} बराबर ${toHiDigits(tNum * rowNum)}`,
        lang: 'hi' as const,
      };
    }
    if (language === 'gu') {
      const entry = GUJARATI_TABLE_RECITATION[tNum]?.[rowNum];
      return {
        text: entry?.text || item.title || `${toGujDigits(tNum)} એકા ${toGujDigits(tNum * rowNum)}`,
        audio: item.audioPromptGu || entry?.audio || `${toGujDigits(tNum)} ગુણ્યા ${toGujDigits(rowNum)} બરાબર ${toGujDigits(tNum * rowNum)}`,
        lang: 'gu' as const,
      };
    }
    const entry = ENGLISH_TABLE_RECITATION[tNum]?.[rowNum];
    return {
      text: entry?.text || `${tNum} times ${rowNum} is ${tNum * rowNum}`,
      audio: entry?.audio || `${tNum} times ${rowNum} is ${tNum * rowNum}`,
      lang: 'en' as const,
    };
  };

  const markTableRowHeardToday = useCallback((itemId: string, tNum: number) => {
    const todayKey = getTodayDateKey();
    if (listenedDateRef.current !== todayKey) {
      listenedDateRef.current = todayKey;
      listenedRowsRef.current = new Set();
    }
    listenedRowsRef.current.add(itemId);
    const storageKey = getScopedStorageKey('@kidszone_ghadiya_listened', todayKey);
    void AsyncStorage.setItem(storageKey, JSON.stringify(Array.from(listenedRowsRef.current))).catch(() => {});

    const tableRows = tableLessonsMap[tNum] || [];
    if (tableRows.length > 0 && tableRows.every((row) => listenedRowsRef.current.has(row.id))) {
      void recordDailyMissionEvent('ghadiya', todayKey);
    }
  }, [tableLessonsMap]);

  const playSingleRow = (item: LessonItem, tNum: number, rIndex: number) => {
    stopAutoPlay();
    setActiveRowId(item.id);
    soundEffects.playBubblePop();
    const promptInfo = getRowPrompt(tNum, rIndex, item);
    audioService.speak(promptInfo.audio, promptInfo.lang);
    onCompleteLesson(item.id);
    markTableRowHeardToday(item.id, tNum);
  };

  const startAutoPlay = (tNum: number) => {
    const tableRows = tableLessonsMap[tNum] || [];
    if (tableRows.length === 0 || !soundEnabled || !audioService.isSoundEnabled()) return;

    stopAutoPlay();
    const run = autoPlayRunRef.current;
    autoPlayActiveRef.current = true;
    setIsAutoPlaying(true);
    setAutoPlayingTable(tNum);
    soundEffects.playBubblePop();

    let step = 0;
    const playNext = () => {
      if (run !== autoPlayRunRef.current) return;
      autoPlayTimerRef.current = null;
      if (step >= tableRows.length) {
        autoPlayActiveRef.current = false;
        setIsAutoPlaying(false);
        setAutoPlayingTable(null);
        setActiveRowId(null);
        soundEffects.playTadaaa();
        void recordDailyMissionEvent('ghadiya', getTodayDateKey());
        return;
      }

      const currentItem = tableRows[step];
      setActiveRowId(currentItem.id);
      const promptInfo = getRowPrompt(tNum, step, currentItem);
      void audioService.speak(promptInfo.audio, promptInfo.lang, () => {
        if (run !== autoPlayRunRef.current) return;
        onCompleteLesson(currentItem.id);
        markTableRowHeardToday(currentItem.id, tNum);
        step++;
        autoPlayTimerRef.current = setTimeout(playNext, 180);
      });
    };

    playNext();
  };

  const renderTableCard = (tNum: number) => {
    const tableRows = tableLessonsMap[tNum] || [];
    const completedRowsCount = tableRows.filter((r) => completedLessonIds.includes(r.id)).length;

    const tableTitleText =
      language === 'gu'
        ? `${toGujDigits(tNum)} નો ઘડિયો`
        : language === 'hi'
        ? `${toHiDigits(tNum)} का पहाड़ा`
        : `Table of ${tNum}`;

    const tableSubText =
      language === 'gu'
        ? `${toGujDigits(completedRowsCount)}/${toGujDigits(tableRows.length)} પૂર્ણ કર્યા`
        : language === 'hi'
        ? `${toHiDigits(completedRowsCount)}/${toHiDigits(tableRows.length)} पूरे किए`
        : `${completedRowsCount}/${tableRows.length} completed`;

    const autoPlayActive = isAutoPlaying && autoPlayingTable === tNum;
    const autoPlayLabel = autoPlayActive
      ? language === 'gu' ? 'રોકો' : language === 'hi' ? 'रोकें' : 'Stop'
      : language === 'gu' ? 'સળંગ ગાઓ' : language === 'hi' ? 'लगातार गाएं' : 'Chant All';

    return (
      <View
        key={`table-card-${tNum}`}
        style={styles.tableCard}
      >
        {/* 3D Cheerful Table Card Header */}
        <View style={styles.tableCardHeader}>
          <View style={styles.headerLeftCol}>
            <CText style={styles.tableTitle} numberOfLines={1}>{tableTitleText}</CText>
            <CText style={styles.tableSubtitle} numberOfLines={1}>{tableSubText}</CText>
          </View>

          {/* Cheerful Auto Chant Button */}
          <TouchableOpacity
            style={[
              styles.autoPlayBtn,
              autoPlayActive ? styles.autoPlayBtnActive : styles.autoPlayBtnIdle,
            ]}
            onPress={() => {
              if (autoPlayActive) {
                stopAutoPlay();
              } else {
                startAutoPlay(tNum);
              }
            }}
            activeOpacity={0.8}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
            accessibilityRole="button"
          >
            <Glyph name={autoPlayActive ? 'stop' : 'play'} size={14} color={autoPlayActive ? '#FFFFFF' : '#1F2340'} strokeWidth={2.6} />
            <CText style={[styles.autoPlayBtnText, !autoPlayActive && { color: '#1F2340' }]} numberOfLines={1}>{autoPlayLabel}</CText>
          </TouchableOpacity>
        </View>

        {/* Structured Playful Table */}
        <View style={styles.tableContainer}>
          {/* Interactive Tactile Rows */}
          <View style={styles.rowsWrapper}>
            {tableRows.map((rowItem, rIndex) => {
              const isCompleted = completedLessonIds.includes(rowItem.id);
              const isActive = activeRowId === rowItem.id;
              const rNum = rIndex + 1;

              const promptInfo = getRowPrompt(tNum, rIndex, rowItem);

              return (
                <TouchableOpacity
                  key={rowItem.id}
                  style={[
                    styles.tactileRowCard,
                    isActive && styles.rowActiveGlow,
                  ]}
                  onPress={() => playSingleRow(rowItem, tNum, rIndex)}
                  activeOpacity={0.75}
                >
                  <View style={styles.rowMainCol}>
                    <CText style={[styles.equationNumText, isActive && styles.onNavy]}>
                      {formatNumberDigits(tNum, language)} × {formatNumberDigits(rNum, language)}
                    </CText>
                    <CText style={[styles.reciteText, isActive && styles.onNavySoft]} numberOfLines={1}>
                      {promptInfo.text}
                    </CText>
                  </View>
                  {isCompleted ? <Glyph name="star" size={16} color="#F5B400" strokeWidth={2.4} /> : null}
                  <CText style={[styles.equationResultText, isActive && styles.onNavyResult]}>
                    = {formatNumberDigits(tNum * rNum, language)}
                  </CText>
                  <View style={[styles.speakerMiniBtn, isActive && styles.speakerMiniBtnActive]}>
                    <Glyph name="volume" size={17} color="#1F2340" strokeWidth={2.6} />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Cheerful Table Footer Encouragement */}
        <View style={styles.tableFooterBar}>
          <View style={styles.tableFooterEmoji}>
            <Glyph name="sparkle" size={14} color="#6E6AE0" strokeWidth={2.8} />
          </View>
          <CText style={styles.tableFooterText}>
            {language === 'gu'
              ? `ખૂબ સરસ! ${toGujDigits(completedRowsCount)}/૧૦ લાઈન બોલાઈ ગઈ!`
              : language === 'hi'
              ? `शाबाश! ${toHiDigits(completedRowsCount)}/१० पंक्तियाँ पूरी हुईं!`
              : `Great job! ${completedRowsCount}/10 rows practiced!`}
          </CText>
        </View>
      </View>
    );
  };

  const minTable = tableList[0] || 1;
  const maxTable = tableList[tableList.length - 1] || 10;
  const allTablesTabText =
    tableList.length <= 1
      ? language === 'gu'
        ? `${toGujDigits(minTable)} નો ઘડિયો`
        : language === 'hi'
        ? `${toHiDigits(minTable)} का पहाड़ा`
        : `Table of ${minTable}`
      : language === 'gu'
      ? `બધા ઘડિયા (${toGujDigits(minTable)} થી ${toGujDigits(maxTable)})`
      : language === 'hi'
      ? `सभी पहाड़े (${toHiDigits(minTable)} से ${toHiDigits(maxTable)})`
      : `All Tables (${minTable} to ${maxTable})`;

  return (
    <View style={styles.wrapper}>
      {/* 3D Toy-like Selector Pills */}
      <View style={styles.tabsWrapper}>
        <ScrollView
          horizontal
          style={styles.tabsBleed}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsScrollContent}
          nestedScrollEnabled={true}
          directionalLockEnabled={true}
          keyboardShouldPersistTaps="handled"
        >
          {tableList.map((tNum) => {
            const isSelected = activeTable === tNum;

            const pillText =
              language === 'gu'
                ? `${toGujDigits(tNum)} નો ઘડિયો`
                : language === 'hi'
                ? `${toHiDigits(tNum)} का पहाड़ा`
                : `Table of ${tNum}`;

            return (
              <TouchableOpacity
                key={`tab-${tNum}`}
                style={[
                  styles.tabPill,
                  { backgroundColor: 'rgba(255,255,255,0.75)' },
                  isSelected && [
                    styles.tabPillSelected,
                    { backgroundColor: '#1F2340', borderColor: '#1F2340' },
                  ],
                ]}
                onPress={() => {
                  stopAutoPlay();
                  setSelectedTable(tNum);
                  soundEffects.playBubblePop();
                }}
                activeOpacity={0.8}
              >
                <CText
                  style={[
                    styles.tabPillText,
                    { color: '#1F2340' },
                    isSelected && styles.tabPillTextSelected,
                  ]}
                >
                  {pillText}
                </CText>
              </TouchableOpacity>
            );
          })}

          {/* All Tables Tab */}
          <TouchableOpacity
            style={[
              styles.tabPill,
              { backgroundColor: 'rgba(255,255,255,0.75)' },
              activeTable === 'all' && [
                styles.tabPillSelected,
                { backgroundColor: '#1F2340', borderColor: '#1F2340' },
              ],
            ]}
            onPress={() => {
              stopAutoPlay();
              setSelectedTable('all');
              soundEffects.playBubblePop();
            }}
            activeOpacity={0.8}
          >
            <CText
              style={[
                styles.tabPillText,
                { color: '#1F2340' },
                activeTable === 'all' && styles.tabPillTextSelected,
              ]}
            >
              {allTablesTabText}
            </CText>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Cheerful Audio Chanting Tip Box */}
      <View style={styles.tipCard}>
        <View style={styles.tipIcon}>
          <Glyph name="info" size={18} color="#B86E00" strokeWidth={2.8} />
        </View>
        <CText style={styles.tipText}>
          {language === 'gu'
            ? 'રોજ સવારે એક વાર ઘડિયો મોટેથી બોલવાથી ગણિત એકદમ પાકું થઈ જશે!'
            : language === 'hi'
            ? 'रोज़ सुबह एक बार पहाड़ा ज़ोर से बोलने से गणित बहुत आसान हो जाएगा!'
            : 'Chant tables out loud once every morning to master quick mental math!'}
        </CText>
      </View>

      {/* Render Single Table or All Tables */}
      <View style={styles.tablesContainer}>
        {activeTable === 'all' ? (
          tableList.map((tNum) => renderTableCard(tNum))
        ) : (
          renderTableCard(activeTable)
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { width: '100%' },
  tabsWrapper: { marginBottom: 6 },
  tabsBleed: { marginHorizontal: -14 },
  tabsScrollContent: { paddingVertical: 6, paddingHorizontal: 14, gap: 8 },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.chip,
  },
  tabPillSelected: { ...cloudShadow.navy },
  tabPillText: { fontSize: 15, fontWeight: '700' },
  tabPillTextSelected: { color: '#FFFFFF' },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF0C7',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginBottom: 12,
  },
  tipIcon: {},
  tipText: { flex: 1, fontSize: 14, fontWeight: '600', color: '#1F2340', lineHeight: 20 },
  tablesContainer: { gap: 16, paddingBottom: 24 },
  tableCard: {
    borderRadius: 30,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(255,255,255,0.72)',
    padding: 12,
    ...cloudShadow.card,
  },
  tableCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingTop: 4,
    paddingBottom: 10,
    gap: 8,
  },
  headerLeftCol: { flex: 1, minWidth: 0 },
  tableTitle: { fontSize: 21, lineHeight: 30, fontWeight: '800', color: '#1F2340' },
  tableSubtitle: { fontSize: 14, lineHeight: 20, color: '#6B6F8E', fontWeight: '600' },
  autoPlayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
  },
  autoPlayBtnIdle: { backgroundColor: '#F9A877', ...cloudShadow.peach },
  autoPlayBtnActive: { backgroundColor: '#1F2340' },
  autoPlayBtnText: { color: '#FFFFFF', fontSize: 15, lineHeight: 21, fontWeight: '700' },
  tableContainer: { width: '100%' },
  rowsWrapper: { gap: 2 },
  tactileRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 7,
    paddingLeft: 14,
    paddingRight: 8,
    borderRadius: 20,
  },
  rowActiveGlow: { backgroundColor: '#1F2340', ...cloudShadow.navy },
  rowMainCol: { flex: 1, minWidth: 0 },
  equationNumText: { fontSize: 20, lineHeight: 28, fontWeight: '800', color: '#1F2340' },
  equationResultText: { fontSize: 21, lineHeight: 30, fontWeight: '800', color: '#6E6AE0' },
  reciteText: { fontSize: 13, lineHeight: 19, fontWeight: '500', color: '#6B6F8E' },
  onNavy: { color: '#FFFFFF' },
  onNavySoft: { color: 'rgba(255,255,255,0.75)' },
  onNavyResult: { color: '#F9A877' },
  speakerMiniBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    ...cloudShadow.chip,
  },
  speakerMiniBtnActive: { backgroundColor: '#F9A877' },
  tableFooterBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingTop: 10, paddingBottom: 4, gap: 6 },
  tableFooterEmoji: { alignItems: 'center', justifyContent: 'center' },
  tableFooterText: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: '#6B6F8E' },
});
