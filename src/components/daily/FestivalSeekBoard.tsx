import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import type { NewDailyQuestion } from '../../data/dailyNewGames';
import { cloudColors, cloudShadow } from '../../theme/cloudTheme';
import { DailyVisual3D } from './DailyVisual3D';

const atlas = require('../../../assets/images/daily/festival-scenes-atlas.png');
const placements = [
  [[18, 66], [68, 42], [42, 83], [81, 78]],
  [[27, 38], [74, 59], [23, 77], [63, 85]],
  [[61, 27], [19, 54], [78, 73], [38, 85]],
  [[21, 45], [66, 42], [34, 79], [77, 80]],
  [[74, 36], [19, 63], [57, 82], [80, 73]],
  [[28, 46], [73, 40], [20, 83], [65, 80]],
];

export function FestivalSeekBoard({ sceneIndex, options, highlightedId, disabled, onPick }: {
  sceneIndex: number;
  options: NewDailyQuestion['options'];
  highlightedId?: string;
  disabled: boolean;
  onPick: (id: string) => void;
}) {
  return (
    <View style={styles.scene}>
      <Image
        source={atlas}
        contentFit="fill"
        accessible={false}
        style={[styles.atlas, { left: `${(sceneIndex % 3) * -100}%`, top: `${Math.floor(sceneIndex / 3) * -100}%` }]}
      />
      {options.map(option => {
        const [left, top] = placements[sceneIndex][Number(option.id)];
        return (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            disabled={disabled}
            onPress={() => onPick(option.id)}
            style={({ pressed }) => [
              styles.target,
              { left: `${left}%`, top: `${top}%` },
              (pressed || option.id === highlightedId) && styles.highlight,
            ]}
          >
            <DailyVisual3D visual={option.visual} size={43} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: {
    width: '100%',
    maxWidth: 500,
    aspectRatio: 1,
    alignSelf: 'center',
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: cloudColors.peachTint,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    ...cloudShadow.card,
  },
  atlas: { position: 'absolute', width: '300%', height: '200%' },
  target: {
    position: 'absolute',
    width: 56,
    height: 56,
    marginLeft: -28,
    marginTop: -28,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlight: { borderColor: '#FFFFFF', borderWidth: 4, backgroundColor: 'rgba(255,216,74,0.55)' },
});
