import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { AppLanguage } from '../../types';
import { HOME_CARD_ART, SUBJECT_CARD_ART } from '../../utils/imageHelper';
import { useSafeRouter, type AppRoute } from '../../utils/navigationHelper';
import { formatNumberDigits } from '../../utils/languageData';
import { CloudEntrance, CloudPressable, CloudText, GradientFill } from '../cloud';
import { cloudColors, cloudShadow, cloudSpace, cloudTints, type CloudTint } from '../../theme/cloudTheme';
import type { ImageAsset } from '../../utils/remoteAssets';

type Tri = { gu: string; hi: string; en: string };
const tr = (lang: AppLanguage, s: Tri) => (lang === 'gu' ? s.gu : lang === 'hi' ? s.hi : s.en);

const MUSIC_ART = require('../../../assets/images/topics/music.png');
const SUBJECT_GU_ART = require('../../../assets/images/cloud/subject_gujarati_3d.webp');
const SUBJECT_HI_ART = require('../../../assets/images/cloud/subject_hindi_3d.webp');
const SUBJECT_EN_ART = require('../../../assets/images/cloud/subject_english_3d.webp');
const SUBJECT_NUM_ART = require('../../../assets/images/cloud/subject_numbers_3d.webp');

interface Tile {
  key: string;
  art: ImageAsset;
  title: string;
  sub: string;
  tint: CloudTint;
  accent: string;
  route: AppRoute;
}

interface HomeLearnBoardProps {
  language: AppLanguage;
  /** Base index for the staggered entrance. */
  entranceIndex?: number;
}

/**
 * Subjects row: colorful Cloud Glass subject tiles (alphabets, numbers, stories, rhymes,
 * colouring, games) with glossy inner art bubbles and mini preview pills.
 */
export const HomeLearnBoard: React.FC<HomeLearnBoardProps> = ({ language, entranceIndex = 0 }) => {
  const router = useSafeRouter();

  const tiles: Tile[] = [
    {
      key: 'gu',
      art: SUBJECT_GU_ART,
      title: tr(language, { gu: 'ગુજરાતી', hi: 'गुजराती', en: 'Gujarati' }),
      sub: 'ક ખ ગ',
      tint: 'peach',
      accent: '#C2591A',
      route: '/lessons?categoryId=gu-varnamala&subcategoryId=vyanjan',
    },
    {
      key: 'hi',
      art: SUBJECT_HI_ART,
      title: tr(language, { gu: 'હિન્દી', hi: 'हिंदी', en: 'Hindi' }),
      sub: 'क ख ग',
      tint: 'sun',
      accent: '#9A6300',
      route: '/lessons?categoryId=hi-varnamala&subcategoryId=vyanjan',
    },
    {
      key: 'en',
      art: SUBJECT_EN_ART,
      title: tr(language, { gu: 'અંગ્રેજી', hi: 'अंग्रेजी', en: 'English' }),
      sub: 'A B C',
      tint: 'blue',
      accent: '#1D5EA8',
      route: '/lessons?categoryId=en-alphabet&subcategoryId=all',
    },
    {
      key: 'numbers',
      art: SUBJECT_NUM_ART,
      title: tr(language, { gu: 'એકડા', hi: 'गिनती', en: 'Numbers' }),
      sub: [1, 2, 3].map((n) => formatNumberDigits(n, language)).join(' '),
      tint: 'mint',
      accent: '#1B6E4B',
      route: '/lessons?categoryId=numbers',
    },
    {
      key: 'stories',
      art: HOME_CARD_ART.storybook,
      title: tr(language, { gu: 'વાર્તાઓ', hi: 'कहानियाँ', en: 'Stories' }),
      sub: tr(language, { gu: 'સાંભળો', hi: 'सुनो', en: 'Listen' }),
      tint: 'lav',
      accent: '#5146B8',
      route: '/stories',
    },
    {
      key: 'rhymes',
      art: MUSIC_ART,
      title: tr(language, { gu: 'બાળગીતો', hi: 'बालगीत', en: 'Rhymes' }),
      sub: tr(language, { gu: 'ગાઓ', hi: 'गाओ', en: 'Sing' }),
      tint: 'rose',
      accent: '#B52B56',
      route: '/rhymes',
    },
    {
      key: 'coloring',
      art: HOME_CARD_ART.coloring,
      title: tr(language, { gu: 'રંગપૂરણી', hi: 'रंग भरो', en: 'Coloring' }),
      sub: tr(language, { gu: 'રંગો', hi: 'रंगो', en: 'Paint' }),
      tint: 'peach',
      accent: '#B84A24',
      route: '/coloring',
    },
    {
      key: 'games',
      art: SUBJECT_CARD_ART.braingames,
      title: tr(language, { gu: 'રમતો', hi: 'खेल', en: 'Games' }),
      sub: tr(language, { gu: 'રમો', hi: 'खेलो', en: 'Play' }),
      tint: 'sun',
      accent: '#9A6300',
      route: '/games',
    },
  ];

  return (
    <View style={styles.section}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroller}
        contentContainerStyle={styles.row}
      >
        {tiles.map((tile, i) => (
          <CloudEntrance key={tile.key} index={entranceIndex + i}>
            <CloudPressable
              onPress={() => router.push(tile.route)}
              accessibilityRole="button"
              accessibilityLabel={tile.title}
              style={[styles.card, { backgroundColor: cloudTints[tile.tint][1] }]}
            >
              <GradientFill colors={cloudTints[tile.tint]} angle={155} radius={24} />
              <View style={styles.artBubble}>
                <Image source={tile.art} contentFit="contain" cachePolicy="memory-disk" style={styles.art} />
              </View>
              <CloudText
                variant="bodyStrong"
                size={14}
                color={cloudColors.navy}
                align="center"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
                style={styles.title}
              >
                {tile.title}
              </CloudText>
              <View style={styles.subPill}>
                <CloudText
                  variant="bodyStrong"
                  size={13}
                  color={tile.accent}
                  align="center"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                >
                  {tile.sub}
                </CloudText>
              </View>
            </CloudPressable>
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
    paddingBottom: 12,
    gap: 10,
  },
  card: {
    width: 100,
    minHeight: 136,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    overflow: 'hidden',
    ...cloudShadow.card,
  },
  artBubble: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...cloudShadow.small,
  },
  art: {
    width: 52,
    height: 52,
  },
  title: {
    width: '100%',
    paddingHorizontal: 2,
  },
  subPill: {
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    maxWidth: '100%',
  },
});
