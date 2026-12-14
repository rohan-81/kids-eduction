import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useApp } from '../../context/AppContext';
import { dailyCopy } from '../../data/dailyGameContent';
import { readDailyResults } from '../../services/dailyGameStorage';
import { availableDailyGames, dailyClock } from '../../utils/dailyGames';
import { formatNumberDigits } from '../../utils/languageData';
import { ICON_3D_STAR } from '../../utils/imageHelper';
import { ClayPressCard } from './ClayPressCard';

const cardColors = { fill: '#6743a1', border: '#8c6fc0', lip: '#452571' };

export function DailyHomeCard() {
  const router = useRouter();
  const { language, ageGroup, activeProfileId, currentUser } = useApp();
  const scope = `${currentUser?.id ?? 'guest'}:${activeProfileId}`;
  const copy = dailyCopy[language];
  const [status, setStatus] = useState<{ scope: string; day: number; remaining: number }>();
  useFocusEffect(useCallback(() => {
    let active = true;
    const refresh = () => {
      const { day } = dailyClock();
      readDailyResults(scope).then(results => {
        if (active) {
          const remaining = availableDailyGames(ageGroup).filter(game => results[day]?.[game] === undefined).length;
          setStatus({ scope, day, remaining });
        }
      }).catch(() => { if (active) setStatus(undefined); });
    };
    refresh();
    const timer = setInterval(refresh, 30_000);
    return () => { active = false; clearInterval(timer); };
  }, [scope, ageGroup]));
  return (
    <ClayPressCard accessibilityLabel={copy.title} colors={cardColors} style={styles.card}
      faceStyle={styles.face} onPress={() => router.push('/daily')}>
      <Image source={ICON_3D_STAR} style={styles.art} contentFit="contain" />
      <View style={styles.text}>
        <Text style={styles.title}>{copy.title}</Text>
        {status?.scope === scope && status.day === dailyClock().day && (
          <Text style={styles.subtitle}>{copy.remaining} · {formatNumberDigits(status.remaining, language)}</Text>
        )}
      </View>
    </ClayPressCard>
  );
}

const styles = StyleSheet.create({
  card: { marginVertical: 6 },
  face: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14 },
  art: { width: 58, height: 58 },
  text: { flex: 1 },
  title: { color: '#fff', fontSize: 24, fontWeight: '900' },
  subtitle: { color: '#fff', fontSize: 16, marginTop: 4 },
});
