import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { AppLanguage } from '../../types';
import { HOME_CARD_ART, SUBJECT_CARD_ART } from '../../utils/imageHelper';
import { useSafeRouter, type AppRoute } from '../../utils/navigationHelper';
import { formatNumberDigits } from '../../utils/languageData';
import { soundEffects } from '../../services/soundEffects';
import { CategoryBubble, CloudEntrance } from '../cloud';
import { cloudSpace } from '../../theme/cloudTheme';
import type { ImageAsset } from '../../utils/remoteAssets';
import { HomeSectionHeader } from './HomeSectionHeader';

type Tri = { gu: string; hi: string; en: string };
const tr = (lang: AppLanguage, s: Tri) => (lang === 'gu' ? s.gu : lang === 'hi' ? s.hi : s.en);

const MUSIC_ART = require('../../../assets/images/topics/music.png');

interface Tile {
  key: string;
  art: ImageAsset;
  title: string;
  sub: string;
  route: AppRoute;
}

interface HomeLearnBoardProps {
  language: AppLanguage;
  /** Base index for the staggered entrance. */
  entranceIndex?: number;
}

/**
 * Subjects row: 3D category bubbles (alphabets, numbers, stories, rhymes, colouring, games)
 * that scroll sideways with the last one half-cut. Routes are the existing Home entry points.
 */
export const HomeLearnBoard: React.FC<HomeLearnBoardProps> = ({ language, entranceIndex = 0 }) => {
  const router = useSafeRouter();

  const tiles: Tile[] = [
    {
      key: 'gu',
      art: HOME_CARD_ART.abc.gu,
      title: tr(language, { gu: 'ગુજરાતી', hi: 'गुजराती', en: 'Gujarati' }),
      sub: 'ક ખ ગ',
      route: '/lessons?categoryId=gu-varnamala&subcategoryId=vyanjan',
    },
    {
      key: 'hi',
      art: HOME_CARD_ART.abc.hi,
      title: tr(language, { gu: 'હિન્દી', hi: 'हिंदी', en: 'Hindi' }),
      sub: 'क ख ग',
      route: '/lessons?categoryId=hi-varnamala&subcategoryId=vyanjan',
    },
    {
      key: 'en',
      art: HOME_CARD_ART.abc.en,
      title: tr(language, { gu: 'અંગ્રેજી', hi: 'अंग्रेजी', en: 'English' }),
      sub: 'A B C',
      route: '/lessons?categoryId=en-alphabet&subcategoryId=all',
    },
    {
      key: 'numbers',
      art: language === 'gu' ? HOME_CARD_ART.counting.gu : language === 'hi' ? HOME_CARD_ART.counting.hi : HOME_CARD_ART.counting.en,
      title: tr(language, { gu: 'એકડા', hi: 'गिनती', en: 'Numbers' }),
      sub: [1, 2, 3].map((n) => formatNumberDigits(n, language)).join(' '),
      route: '/lessons?categoryId=numbers',
    },
    {
      key: 'stories',
      art: HOME_CARD_ART.storybook,
      title: tr(language, { gu: 'વાર્તાઓ', hi: 'कहानियाँ', en: 'Stories' }),
      sub: tr(language, { gu: 'સાંભળો', hi: 'सुनो', en: 'Listen' }),
      route: '/stories',
    },
    {
      key: 'rhymes',
      art: MUSIC_ART,
      title: tr(language, { gu: 'બાળગીતો', hi: 'बालगीत', en: 'Rhymes' }),
      sub: tr(language, { gu: 'ગાઓ', hi: 'गाओ', en: 'Sing' }),
      route: '/rhymes',
    },
    {
      key: 'coloring',
      art: HOME_CARD_ART.coloring,
      title: tr(language, { gu: 'રંગપૂરણી', hi: 'रंग भरो', en: 'Coloring' }),
      sub: tr(language, { gu: 'રંગો', hi: 'रंगो', en: 'Paint' }),
      route: '/coloring',
    },
    {
      key: 'games',
      art: SUBJECT_CARD_ART.braingames,
      title: tr(language, { gu: 'રમતો', hi: 'खेल', en: 'Games' }),
      sub: tr(language, { gu: 'રમો', hi: 'खेलो', en: 'Play' }),
      route: '/games',
    },
  ];

  return (
    <View style={styles.section}>
      <HomeSectionHeader
        title={tr(language, { gu: 'વિષયો', hi: 'विषय', en: 'Subjects' })}
        actionLabel={tr(language, { gu: 'બધું જુઓ', hi: 'सब देखें', en: 'See all' })}
        onAction={() => {
          soundEffects.playBubblePop();
          router.push('/subjects');
        }}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroller}
        contentContainerStyle={styles.row}
      >
        {tiles.map((tile, i) => (
          <CloudEntrance key={tile.key} index={entranceIndex + i}>
            <CategoryBubble
              label={tile.title}
              onPress={() => router.push(tile.route)}
              art={<Image source={tile.art} contentFit="contain" style={styles.art} />}
            />
          </CloudEntrance>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    width: '100%',
  },
  scroller: {
    marginHorizontal: -cloudSpace.screen,
  },
  row: {
    paddingHorizontal: cloudSpace.screen,
    paddingTop: 2,
    paddingBottom: 8,
    gap: 12,
  },
  art: {
    width: 56,
    height: 56,
  },
});
