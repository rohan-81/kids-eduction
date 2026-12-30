import { useCallback, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useApp } from '../../context/AppContext';
import { dailyCopy } from '../../data/dailyGameContent';
import { readDailyResults } from '../../services/dailyGameStorage';
import { availableDailyGames, dailyClock } from '../../utils/dailyGames';
import { formatNumberDigits } from '../../utils/languageData';
import { dailyGameTheme } from '../../theme/dailyGameTheme';
import { CloudFloat, CloudIcon, CloudText, GlassCard } from '../cloud';
import { cloudColors, cloudShadow } from '../../theme/cloudTheme';

const PLAY_LABEL = { gu: 'રમો', hi: 'खेलो', en: 'Play' } as const;

export function DailyHomeCard() {
  const router = useRouter();
  const { language, ageGroup, activeProfileId, currentUser } = useApp();
  const scope = `${currentUser?.id ?? 'guest'}:${activeProfileId}`;
  const copy = dailyCopy[language];
  const [status, setStatus] = useState<{ scope: string; day: number; remaining: number }>();
  useFocusEffect(useCallback(() => {
    let active = true;
    let midnightTimer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      const { day, remainingSeconds } = dailyClock();
      readDailyResults(scope).then(results => {
        if (active) {
          const remaining = availableDailyGames(ageGroup).filter(game => results[day]?.[game] === undefined).length;
          setStatus({ scope, day, remaining });
        }
      }).catch(() => { if (active) setStatus(undefined); });
      if (midnightTimer) clearTimeout(midnightTimer);
      midnightTimer = setTimeout(refresh, Math.max(1000, (remainingSeconds + 2) * 1000));
    };
    refresh();
    return () => { active = false; if (midnightTimer) clearTimeout(midnightTimer); };
  }, [scope, ageGroup]));
  const { width } = useWindowDimensions();
  const big = width >= 768;
  const artSize = big ? 190 : width < 360 ? 118 : 140;
  const showRemaining = status?.scope === scope && status.day === dailyClock().day;

  return (
    <GlassCard
      tint="peach"
      radius={32}
      padding={0}
      accessibilityLabel={copy.title}
      onPress={() => router.push('/daily')}
      style={[styles.card, big && styles.cardBig]}
    >
      <View style={[styles.inner, big && styles.innerBig]}>
        <View style={styles.textCol}>
          {showRemaining && status ? (
            <View style={styles.chip}>
              <CloudIcon name="sparkle" size={16} color={cloudColors.peachBottom} />
              <CloudText variant="small" color={cloudColors.navy} numberOfLines={1} style={styles.chipText}>
                {copy.remaining} · {formatNumberDigits(status.remaining, language)}
              </CloudText>
            </View>
          ) : null}
          <CloudText variant="h2" size={big ? 30 : 23} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
            {copy.title}
          </CloudText>
          <View style={styles.play}>
            <CloudText variant="buttonSm" color={cloudColors.white}>
              {PLAY_LABEL[language] ?? PLAY_LABEL.en}
            </CloudText>
            <CloudIcon name="play" size={16} color={cloudColors.white} />
          </View>
        </View>

        <CloudFloat style={[styles.artWrap, { width: artSize, height: artSize }]}>
          <Image source={dailyGameTheme.scale.art} style={styles.art} contentFit="contain" />
        </CloudFloat>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    minHeight: 168,
    overflow: 'hidden',
  },
  cardBig: {
    minHeight: 210,
  },
  inner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    paddingLeft: 20,
    paddingRight: 10,
  },
  innerBig: {
    paddingLeft: 28,
    paddingRight: 18,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
    gap: 10,
    zIndex: 1,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    minHeight: 32,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 12,
    ...cloudShadow.chip,
  },
  chipText: {
    flexShrink: 1,
  },
  play: {
    minWidth: 112,
    height: 46,
    marginTop: 2,
    paddingHorizontal: 22,
    borderRadius: 23,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: cloudColors.navy,
    ...cloudShadow.navy,
  },
  artWrap: {
    flexShrink: 0,
    marginRight: 2,
  },
  art: {
    width: '100%',
    height: '100%',
  },
});
