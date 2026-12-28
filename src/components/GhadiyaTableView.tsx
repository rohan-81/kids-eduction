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
import { spacing, radii, shadows } from '../theme/spacing';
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

interface GhadiyaTableViewProps {
  lessons: LessonItem[];
  completedLessonIds: string[];
  onCompleteLesson: (id: string) => void;
  onOpenLessonDetail?: (id: string) => void;
}

const TABLE_THEMES: Record<
  number,
  {
    bg: string;
    cardBg: string;
    border: string;
    accent: string;
    text: string;
    badgeBg: string;
    emoji: string;
  }
> = {
  // A2 clay tones: bg = soft tint, border = lip, accent = clay fill (white text), text = deep ink
  1: { bg: '#DDF3FF', cardBg: '#FFFFFF', border: '#8ED7FF', accent: '#2D93D6', text: '#0B4A75', badgeBg: '#C9ECFF', emoji: '🔢' },
  2: { bg: '#E6F8E0', cardBg: '#FFFFFF', border: '#A5E496', accent: '#46A835', text: '#1F5A14', badgeBg: '#D2F2C9', emoji: '✌️' },
  3: { bg: '#FFF4D6', cardBg: '#FFFFFF', border: '#FFDE80', accent: '#D49F00', text: '#6B3B00', badgeBg: '#FFEBB0', emoji: '🌟' },
  4: { bg: '#EEE8FF', cardBg: '#FFFFFF', border: '#C3B0FF', accent: '#7457DA', text: '#3A2A85', badgeBg: '#E0D6FF', emoji: '🍀' },
  5: { bg: '#FFEFD9', cardBg: '#FFFFFF', border: '#FFCE85', accent: '#D98318', text: '#6B3300', badgeBg: '#FFE0B3', emoji: '🎈' },
  6: { bg: '#DDF7F3', cardBg: '#FFFFFF', border: '#7BE0D2', accent: '#1C9F8C', text: '#0B4E45', badgeBg: '#C4F0E9', emoji: '🌈' },
  7: { bg: '#E6F8E0', cardBg: '#FFFFFF', border: '#A5E496', accent: '#46A835', text: '#1F5A14', badgeBg: '#D2F2C9', emoji: '🚀' },
  8: { bg: '#FFE6E2', cardBg: '#FFFFFF', border: '#FF9F91', accent: '#CF4232', text: '#7A1B10', badgeBg: '#FFD3CC', emoji: '🏆' },
  9: { bg: '#FFE4EE', cardBg: '#FFFFFF', border: '#FFB1C9', accent: '#D95C86', text: '#7A1840', badgeBg: '#FFD0E0', emoji: '🎨' },
  10: { bg: '#FFF4D6', cardBg: '#FFFFFF', border: '#FFDE80', accent: '#D49F00', text: '#6B3B00', badgeBg: '#FFEBB0', emoji: '🔟' },
};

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
    const theme = TABLE_THEMES[tNum] || TABLE_THEMES[1];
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
        style={[
          styles.tableCard,
          { borderBottomColor: theme.border, backgroundColor: '#FFFFFF' },
        ]}
      >
        {/* 3D Cheerful Table Card Header */}
        <View style={[styles.tableCardHeader, { backgroundColor: theme.bg }]}>
          <View style={styles.headerLeftCol}>
            <View style={[styles.tableNumBadge, { backgroundColor: theme.accent }]}>
              <Text style={styles.tableNumBadgeText}>{formatNumberDigits(tNum, language)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.tableTitleRow}>
                <Text style={[styles.tableTitle, { color: theme.text }]} numberOfLines={1}>
                  {tableTitleText}
                </Text>
                <View style={[styles.tableSubBadge, { backgroundColor: theme.badgeBg }]}>
                  <Text style={[styles.tableSubBadgeText, { color: theme.accent }]}>
                    {theme.emoji}
                  </Text>
                </View>
              </View>
              <Text style={styles.tableSubtitle} numberOfLines={1}>{tableSubText}</Text>
            </View>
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
            <Glyph name={autoPlayActive ? 'stop' : 'play'} size={14} color="#FFFFFF" strokeWidth={2.6} />
            <Text style={styles.autoPlayBtnText} numberOfLines={1}>{autoPlayLabel}</Text>
          </TouchableOpacity>
        </View>

        {/* Structured Playful Table */}
        <View style={styles.tableContainer}>
          {/* Playful Table Column Headers */}
          <View style={styles.tableHeadRow}>
            <View style={styles.colIndex}>
              <Text style={styles.colHeadText}>#</Text>
            </View>
            <View style={styles.colEquation}>
              <Text style={styles.colHeadText}>
                {language === 'gu' ? '🔢 ગણતરી' : language === 'hi' ? '🔢 गणना' : '🔢 Equation'}
              </Text>
            </View>
            <View style={styles.colRecite}>
              <Text style={styles.colHeadText}>
                {language === 'gu' ? '🗣️ ઉચ્ચાર' : language === 'hi' ? '🗣️ उच्चारण' : '🗣️ Chant'}
              </Text>
            </View>
            <View style={styles.colSound}>
              <Glyph name="volume" size={14} color="#5F5A8E" strokeWidth={2.8} />
            </View>
          </View>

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
                    isActive && [styles.rowActiveGlow, { borderLeftColor: theme.accent, borderBottomColor: theme.border, backgroundColor: '#FFF4D6' }],
                  ]}
                  onPress={() => playSingleRow(rowItem, tNum, rIndex)}
                  activeOpacity={0.75}
                >
                  {/* 1. Row Index Circle Badge */}
                  <View style={styles.colIndex}>
                    <View
                      style={[
                        styles.indexCircle,
                        isActive
                          ? { backgroundColor: theme.accent }
                          : { backgroundColor: '#F1F5F9' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.indexCircleText,
                          isActive && { color: '#FFFFFF', fontWeight: '600' },
                        ]}
                      >
                        {formatNumberDigits(rNum, language)}
                      </Text>
                    </View>
                  </View>

                  {/* 2. Playful Equation Blocks [ 2 ] ✖️ [ 1 ] 🟰 [ 2 ] */}
                  <View style={styles.colEquation}>
                    <View style={styles.equationBlocksRow}>
                      <View style={[styles.equationNumBox, { backgroundColor: theme.badgeBg, borderBottomColor: theme.border }]}>
                        <Text style={[styles.equationNumText, { color: theme.text }]}>
                          {formatNumberDigits(tNum, language)}
                        </Text>
                      </View>
                      <Text style={styles.equationOperator}>×</Text>
                      <View style={[styles.equationNumBox, { backgroundColor: '#F3EEFA', borderBottomColor: '#E3D8F1' }]}>
                        <Text style={styles.equationNumText}>
                          {formatNumberDigits(rNum, language)}
                        </Text>
                      </View>
                      <Text style={styles.equationOperator}>=</Text>
                      <View style={[styles.equationResultBox, { backgroundColor: theme.accent }]}>
                        <Text style={styles.equationResultText}>
                          {formatNumberDigits(tNum * rNum, language)}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* 3. Recitation Bubble */}
                  <View style={styles.colRecite}>
                    <View
                      style={[
                        styles.reciteBubble,
                        isActive && { backgroundColor: '#FFFFFF', borderColor: '#F59E0B' },
                      ]}
                    >
                      <View style={styles.reciteBubbleQuote}>
                        <Glyph name="volume" size={10} color="#F59E0B" strokeWidth={2.8} />
                      </View>
                      <Text
                        style={[
                          styles.reciteText,
                          isActive && { color: '#B45309', fontWeight: '600' },
                        ]}
                        numberOfLines={1}
                      >
                        {promptInfo.text}
                      </Text>
                      {isCompleted && (
                        <View style={styles.starBadge}>
                          <Glyph name="star" size={11} color="#F59E0B" strokeWidth={2.4} />
                        </View>
                      )}
                    </View>
                  </View>

                  {/* 4. Speaker Audio Indicator */}
                  <View style={styles.colSound}>
                    <View
                      style={[
                        styles.speakerMiniBtn,
                        isActive
                          ? { backgroundColor: theme.accent }
                          : { backgroundColor: '#FFE6E2' },
                        shadows.soft,
                      ]}
                    >
                      <Glyph name="volume" size={14} color={isActive ? '#FFFFFF' : '#CF4232'} strokeWidth={2.8} />
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Cheerful Table Footer Encouragement */}
        <View style={[styles.tableFooterBar, { backgroundColor: theme.bg }]}>
          <View style={styles.tableFooterEmoji}>
            <Glyph name="sparkle" size={14} color={theme.accent} strokeWidth={2.8} />
          </View>
          <Text style={styles.tableFooterText}>
            {language === 'gu'
              ? `ખૂબ સરસ! ${toGujDigits(completedRowsCount)}/૧૦ લાઈન બોલાઈ ગઈ!`
              : language === 'hi'
              ? `शाबाश! ${toHiDigits(completedRowsCount)}/१० पंक्तियाँ पूरी हुईं!`
              : `Great job! ${completedRowsCount}/10 rows practiced!`}
          </Text>
        </View>
      </View>
    );
  };

  const tabsHeadingText =
    language === 'gu'
      ? 'ઘડિયો પસંદ કરો:'
      : language === 'hi'
      ? 'पहाड़ा चुनें:'
      : 'Select Table:';

  const minTable = tableList[0] || 1;
  const maxTable = tableList[tableList.length - 1] || 10;
  const allTablesTabText =
    tableList.length <= 1
      ? language === 'gu'
        ? `📚 ${toGujDigits(minTable)} નો ઘડિયો`
        : language === 'hi'
        ? `📚 ${toHiDigits(minTable)} का पहाड़ा`
        : `📚 Table of ${minTable}`
      : language === 'gu'
      ? `📚 બધા ઘડિયા (${toGujDigits(minTable)} થી ${toGujDigits(maxTable)})`
      : language === 'hi'
      ? `📚 सभी पहाड़े (${toHiDigits(minTable)} से ${toHiDigits(maxTable)})`
      : `📚 All Tables (${minTable} to ${maxTable})`;

  return (
    <View style={styles.wrapper}>
      {/* 3D Toy-like Selector Pills */}
      <View style={styles.tabsWrapper}>
        <Text style={styles.tabsHeading}>{tabsHeadingText}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsScrollContent}
          nestedScrollEnabled={true}
          directionalLockEnabled={true}
          keyboardShouldPersistTaps="handled"
        >
          {tableList.map((tNum) => {
            const isSelected = activeTable === tNum;
            const theme = TABLE_THEMES[tNum] || TABLE_THEMES[1];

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
                  { borderBottomColor: theme.border, backgroundColor: theme.bg },
                  isSelected && [
                    styles.tabPillSelected,
                    { backgroundColor: theme.accent, borderBottomColor: 'rgba(43,39,87,0.35)' },
                  ],
                ]}
                onPress={() => {
                  stopAutoPlay();
                  setSelectedTable(tNum);
                  soundEffects.playBubblePop();
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.tabPillEmoji}>{theme.emoji}</Text>
                <Text
                  style={[
                    styles.tabPillText,
                    { color: theme.text },
                    isSelected && styles.tabPillTextSelected,
                  ]}
                >
                  {pillText}
                </Text>
              </TouchableOpacity>
            );
          })}

          {/* All Tables Tab */}
          <TouchableOpacity
            style={[
              styles.tabPill,
              { backgroundColor: '#EEE8FF', borderBottomColor: '#C3B0FF' },
              activeTable === 'all' && [
                styles.tabPillSelected,
                { backgroundColor: '#A88BFF', borderBottomColor: '#7457DA' },
              ],
            ]}
            onPress={() => {
              stopAutoPlay();
              setSelectedTable('all');
              soundEffects.playBubblePop();
            }}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.tabPillText,
                { color: '#6B21A8' },
                activeTable === 'all' && styles.tabPillTextSelected,
              ]}
            >
              {allTablesTabText}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Cheerful Audio Chanting Tip Box */}
      <View style={[styles.tipCard, shadows.soft]}>
        <View style={styles.tipIcon}>
          <Glyph name="info" size={18} color="#F59E0B" strokeWidth={2.8} />
        </View>
        <Text style={styles.tipText}>
          {language === 'gu'
            ? 'રોજ સવારે એક વાર ઘડિયો મોટેથી બોલવાથી ગણિત એકદમ પાકું થઈ જશે! 🌟'
            : language === 'hi'
            ? 'रोज़ सुबह एक बार पहाड़ा ज़ोर से बोलने से गणित बहुत आसान हो जाएगा! 🌟'
            : 'Chant tables out loud once every morning to master quick mental math! 🌟'}
        </Text>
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
  autoPlayBtnIdle: {
    backgroundColor: '#7FD86C',
    borderTopColor: '#A5E496',
    borderBottomColor: '#46A835',
  },
  wrapper: {
    width: '100%',
  },
  tabsWrapper: {
    marginBottom: spacing.sm,
  },
  tabsHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    paddingHorizontal: 2,
  },
  tabsScrollContent: {
    paddingVertical: spacing.xs,
    paddingHorizontal: 2,
    paddingRight: spacing.xl,
    gap: 6,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    minHeight: 46,
    borderRadius: 23,
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(255,255,255,0.7)',
    borderBottomWidth: 5,
    marginRight: 4,
  },
  tabPillSelected: {
    transform: [{ translateY: -2 }],
  },
  tabPillEmoji: {
    fontSize: 14,
    marginRight: 4,
  },
  tabPillText: {
    fontSize: 15,
    fontWeight: '800',
  },
  tabPillTextSelected: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF4D6',
    borderTopWidth: 2,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: '#FFCF45',
    borderRadius: 20,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  tipIcon: {
    marginRight: spacing.xs + 2,
  },
  tipText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#92400E',
    lineHeight: 21,
  },
  tablesContainer: {
    gap: spacing.lg,
    paddingBottom: 70,
  },
  tableCard: {
    borderRadius: 28,
    borderTopWidth: 2,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 8,
    overflow: 'hidden',
    marginBottom: spacing.lg,
    shadowColor: '#32235A',
    shadowOffset: { width: 3, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 4,
  },
  tableCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1.5,
    borderBottomColor: '#EFE7F8',
    gap: 6,
  },
  headerLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    flex: 1,
  },
  tableNumBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 2,
    borderTopColor: 'rgba(255,255,255,0.6)',
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(43,39,87,0.3)',
  },
  tableNumBadgeText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
  },
  tableTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tableTitle: {
    fontSize: 17,
    fontWeight: '900',
  },
  tableSubBadge: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: radii.full,
  },
  tableSubBadgeText: {
    fontSize: 13,
  },
  tableSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '700',
    marginTop: 1,
  },
  autoPlayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 50,
    paddingHorizontal: spacing.md,
    borderRadius: 25,
    borderTopWidth: 2,
    borderBottomWidth: 6,
  },
  autoPlayBtnActive: {
    backgroundColor: '#FF7563',
    borderTopColor: '#FF9F91',
    borderBottomColor: '#CF4232',
  },
  autoPlayBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '900',
    textShadowColor: 'rgba(43,39,87,0.3)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 1,
  },
  tableContainer: {
    width: '100%',
    padding: 4,
  },
  tableHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F6F2FC',
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 14,
    marginBottom: 6,
  },
  colHeadText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5F5A8E',
    textTransform: 'uppercase',
  },
  colIndexHeader: {},
  colEquationHeader: {},
  colReciteHeader: {},
  colSoundHeader: {},
  colIndex: {
    width: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colEquation: {
    width: 102,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colRecite: {
    flex: 1,
    paddingHorizontal: 3,
    justifyContent: 'center',
  },
  colSound: {
    width: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowsWrapper: {
    gap: 4,
  },
  tactileRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderTopWidth: 1.5,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 4,
    borderBottomColor: '#ECE4F7',
  },
  rowActiveGlow: {
    borderLeftWidth: 5,
    transform: [{ scale: 1.01 }],
  },
  indexCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'rgba(43,39,87,0.15)',
  },
  indexCircleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5F5A8E',
  },
  equationBlocksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  equationNumBox: {
    minWidth: 24,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderBottomWidth: 3,
  },
  equationNumText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#2B2757',
  },
  equationOperator: {
    fontSize: 15,
    fontWeight: '700',
    color: '#7C77A8',
    marginHorizontal: 1,
  },
  equationResultBox: {
    minWidth: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(255,255,255,0.45)',
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(43,39,87,0.3)',
  },
  equationResultText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  reciteBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F6F2FC',
    borderRadius: radii.full,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  reciteBubbleQuote: {
    marginRight: 3,
  },
  reciteText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3D3870',
    flexShrink: 1,
  },
  starBadge: {
    marginLeft: 3,
  },
  speakerMiniBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(43,39,87,0.15)',
  },
  tableFooterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs + 3,
    paddingHorizontal: spacing.sm,
    borderTopWidth: 1.5,
    borderTopColor: '#EFE7F8',
    gap: spacing.xs,
  },
  tableFooterEmoji: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tableFooterText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#5F5A8E',
  },
});
