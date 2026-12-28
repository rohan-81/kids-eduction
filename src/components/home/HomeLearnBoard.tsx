import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { AppLanguage } from '../../types';
import { HOME_CARD_ART, SUBJECT_CARD_ART } from '../../utils/imageHelper';
import { useSafeRouter, type AppRoute } from '../../utils/navigationHelper';
import { formatNumberDigits } from '../../utils/languageData';
import { soundEffects } from '../../services/soundEffects';
import { useResponsiveLayout } from '../../utils/responsive';
import { ClayBlock } from '../clay/ClayBlock';
import { ClayEntrance } from '../clay/ClayEntrance';
import { clayInk, clayLip, clayRadii, type ClayToneName } from '../../theme/clayTheme';
import type { ImageAsset } from '../../utils/remoteAssets';

type Tri = { gu: string; hi: string; en: string };
const tr = (lang: AppLanguage, s: Tri) => (lang === 'gu' ? s.gu : lang === 'hi' ? s.hi : s.en);

const MUSIC_ART = require('../../../assets/images/topics/music.png');

interface Tile {
  key: string;
  tone: ClayToneName;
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
 * "વિષયો" board: 4 x 2 chunky clay tiles (alphabets, numbers, stories, rhymes, colouring, games)
 * with the 3D art on top and the name on a white plate. Routes are the existing Home entry points.
 */
export const HomeLearnBoard: React.FC<HomeLearnBoardProps> = ({ language, entranceIndex = 0 }) => {
  const router = useSafeRouter();
  const { width } = useWindowDimensions();
  const { isCompact, contentMaxWidth } = useResponsiveLayout();
  // Matches the Home scroll container padding (12 compact, 16 otherwise).
  const pad = isCompact ? 12 : 16;
  const gap = width < 360 ? 8 : 10;
  const inner = Math.min(width, contentMaxWidth) - pad * 2;
  const tileW = Math.floor((inner - gap * 3) / 4);
  const tileH = Math.round(tileW * 1.42);
  // The art sits above the name plate and tucks slightly behind it (like the mockup).
  const artSize = Math.max(44, Math.min(Math.round(tileW * 0.8), tileH - 56));

  const tiles: Tile[] = [
    {
      key: 'gu',
      tone: 'orange',
      art: HOME_CARD_ART.abc.gu,
      title: tr(language, { gu: 'ગુજરાતી', hi: 'गुजराती', en: 'Gujarati' }),
      sub: 'ક ખ ગ',
      route: '/lessons?categoryId=gu-varnamala&subcategoryId=vyanjan',
    },
    {
      key: 'hi',
      tone: 'pink',
      art: HOME_CARD_ART.abc.hi,
      title: tr(language, { gu: 'હિન્દી', hi: 'हिंदी', en: 'Hindi' }),
      sub: 'क ख ग',
      route: '/lessons?categoryId=hi-varnamala&subcategoryId=vyanjan',
    },
    {
      key: 'en',
      tone: 'sky',
      art: HOME_CARD_ART.abc.en,
      title: tr(language, { gu: 'અંગ્રેજી', hi: 'अंग्रेजी', en: 'English' }),
      sub: 'A B C',
      route: '/lessons?categoryId=en-alphabet&subcategoryId=all',
    },
    {
      key: 'numbers',
      tone: 'green',
      art: language === 'gu' ? HOME_CARD_ART.counting.gu : language === 'hi' ? HOME_CARD_ART.counting.hi : HOME_CARD_ART.counting.en,
      title: tr(language, { gu: 'એકડા', hi: 'गिनती', en: 'Numbers' }),
      sub: [1, 2, 3].map((n) => formatNumberDigits(n, language)).join(' '),
      route: '/lessons?categoryId=numbers',
    },
    {
      key: 'stories',
      tone: 'purple',
      art: HOME_CARD_ART.storybook,
      title: tr(language, { gu: 'વાર્તાઓ', hi: 'कहानियाँ', en: 'Stories' }),
      sub: tr(language, { gu: 'સાંભળો', hi: 'सुनो', en: 'Listen' }),
      route: '/stories',
    },
    {
      key: 'rhymes',
      tone: 'teal',
      art: MUSIC_ART,
      title: tr(language, { gu: 'બાળગીતો', hi: 'बालगीत', en: 'Rhymes' }),
      sub: tr(language, { gu: 'ગાઓ', hi: 'गाओ', en: 'Sing' }),
      route: '/rhymes',
    },
    {
      key: 'coloring',
      tone: 'yellow',
      art: HOME_CARD_ART.coloring,
      title: tr(language, { gu: 'રંગપૂરણી', hi: 'रंग भरो', en: 'Coloring' }),
      sub: tr(language, { gu: 'રંગો', hi: 'रंगो', en: 'Paint' }),
      route: '/coloring',
    },
    {
      key: 'games',
      tone: 'coral',
      art: SUBJECT_CARD_ART.braingames,
      title: tr(language, { gu: 'રમતો', hi: 'खेल', en: 'Games' }),
      sub: tr(language, { gu: 'રમો', hi: 'खेलो', en: 'Play' }),
      route: '/games',
    },
  ];

  return (
    <View style={styles.section}>
      <ClayEntrance index={entranceIndex} style={styles.headRow}>
        <Text style={styles.heading} numberOfLines={1}>
          {tr(language, { gu: 'વિષયો', hi: 'विषय', en: 'Subjects' })}
        </Text>
        <Pressable
          onPress={() => {
            soundEffects.playBubblePop();
            router.push('/subjects');
          }}
          accessibilityRole="link"
          accessibilityLabel={tr(language, { gu: 'બધું જુઓ', hi: 'सब देखें', en: 'See all' })}
          hitSlop={12}
          style={styles.seeAllBtn}
        >
          <Text style={styles.seeAll}>{tr(language, { gu: 'બધું જુઓ', hi: 'सब देखें', en: 'See all' })}</Text>
          <Svg width={10} height={12} viewBox="0 0 10 12">
            <Path d="M2.5 1.5L7.5 6L2.5 10.5" stroke={clayInk.link} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Pressable>
      </ClayEntrance>

      <View style={[styles.grid, { rowGap: gap + 6, columnGap: gap }]}>
        {tiles.map((tile, i) => (
          <ClayEntrance key={tile.key} index={entranceIndex + 1 + i} style={{ width: tileW }}>
            <ClayBlock
              tone={tile.tone}
              radius={clayRadii.tile}
              lip={clayLip.md}
              onPress={() => router.push(tile.route)}
              accessibilityLabel={tile.title}
              style={{ width: tileW, height: tileH }}
              faceStyle={styles.tileFace}
            >
              <View style={styles.artBox} pointerEvents="none">
                <Image source={tile.art} contentFit="contain" style={{ width: artSize, height: artSize }} />
              </View>
              <View style={styles.plate}>
                <Text style={styles.plateTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {tile.title}
                </Text>
                <Text style={styles.plateSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                  {tile.sub}
                </Text>
              </View>
            </ClayBlock>
          </ClayEntrance>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    width: '100%',
    marginTop: 10,
    marginBottom: 6,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  heading: {
    flexShrink: 1,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: '900',
    color: clayInk.ink,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 40,
    paddingLeft: 8,
  },
  seeAll: {
    fontSize: 15,
    fontWeight: '800',
    color: clayInk.link,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tileFace: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: 4,
    paddingBottom: 6,
    paddingHorizontal: 5,
  },
  artBox: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plate: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 4,
    paddingHorizontal: 3,
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(43,39,87,0.07)',
  },
  plateTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '900',
    color: clayInk.ink,
  },
  plateSub: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
    color: clayInk.sub,
  },
});
