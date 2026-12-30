import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { ScriptText as Text } from './ScriptText';
import { ClaySquash as TouchableOpacity } from '../stickers/ClaySquash';
import { useSafeRouter, type AppRoute } from '../../utils/navigationHelper';
import { soundEffects } from '../../services/soundEffects';
import { AppLanguage } from '../../types';
import { useApp } from '../../context/AppContext';
import { isGuestDailyGamesLimitReached } from '../../utils/guestLimits';
import { GuestLimitationModal, GuestLimitType } from '../common/GuestLimitationModal';
import { ClayBadgeToken } from '../SubjectBadgeIcons';
import * as Art from '../art3d/Art3D';
import { HorizontalScrollRow } from '../common/HorizontalScrollRow';
import { CloudIcon, CloudText } from '../cloud';
import { cloudColors, cloudFont, cloudShadow, cloudSpace, cloudTints, type CloudTint } from '../../theme/cloudTheme';
import { GradientFill } from '../cloud';
import { HomeSectionHeader } from './HomeSectionHeader';
import type { ArtProps } from '../art3d/Art3D';

interface FeaturedGamesSectionProps {
  language: AppLanguage;
}

interface GameCardItem {
  id: string;
  title: string;
  titleGu: string;
  titleHi: string;
  sub: string;
  subGu: string;
  subHi: string;
  art3d: React.FC<ArtProps>;
  tone: 'peach' | 'mint' | 'sky' | 'lavender' | 'pink' | 'gold';
  badge: string;
  badgeGu?: string;
  badgeHi?: string;
  badgeBg: string;
  badgeColor: string;
  cardBg: string;
  cardBorder: string;
  btnBg: string;
  route: AppRoute;
}

export const FEATURED_GAMES: GameCardItem[] = [
  {
    id: 'picture-puzzle',
    title: 'Jigsaw Puzzle',
    titleGu: 'ચિત્ર પઝલ',
    titleHi: 'चित्र पहेली',
    sub: 'Piece Together Fun Pictures',
    subGu: 'ટુકડા જોડી સુંદર ચિત્ર પૂર્ણ કરો',
    subHi: 'टुकड़े जोड़कर सुंदर तस्वीर बनाएं',
    art3d: Art.JigsawArt,
    tone: 'gold',
    badge: 'Jigsaw',
    badgeGu: 'પઝલ',
    badgeHi: 'पहेली',
    badgeBg: '#FEF3C7',
    badgeColor: '#B45309',
    cardBg: '#FFFFFF',
    cardBorder: '#FDE68A',
    btnBg: '#F59E0B',
    route: '/games/picture-puzzle',
  },
  {
    id: 'picture-matching',
    title: 'Picture Match',
    titleGu: 'ચિત્ર જોડો',
    titleHi: 'चित्र मिलाओ',
    sub: 'Match Pairs of Animals & Fruits',
    subGu: 'ફળો અને પ્રાણીઓની જોડી બનાવો',
    subHi: 'फलों और जानवरों की जोड़ी बनाएं',
    art3d: Art.MemoryCardsArt,
    tone: 'sky',
    badge: 'Matching',
    badgeGu: 'જોડકાં',
    badgeHi: 'जोड़ी',
    badgeBg: '#E0F2FE',
    badgeColor: '#0369A1',
    cardBg: '#FFFFFF',
    cardBorder: '#BAE6FD',
    btnBg: '#0284C7',
    route: '/games/picture-matching',
  },
  {
    id: 'word-builder',
    title: 'Word Builder',
    titleGu: 'શબ્દ જોડો',
    titleHi: 'शब्द जोड़ो',
    sub: 'Spell Letters & Win Coins',
    subGu: 'અક્ષરો જોડી શબ્દો બનાવો',
    subHi: 'अक्षर जोड़ें, शब्द बनाएं',
    art3d: Art.WordTilesArt,
    tone: 'lavender',
    badge: 'Spelling',
    badgeGu: 'શબ્દ',
    badgeHi: 'शब्द',
    badgeBg: '#EDE9FE',
    badgeColor: '#6D28D9',
    cardBg: '#FFFFFF',
    cardBorder: '#DDD6FE',
    btnBg: '#8B5CF6',
    route: '/wordbuilder',
  },
  {
    id: 'duel-battle',
    title: '2-Player Duel',
    titleGu: '૨-પ્લેયર બેટલ',
    titleHi: '२-प्लेयर बैटल',
    sub: 'Head-to-Head Challenge with Parents',
    subGu: 'સામસામે બેસી ઝડપી ક્વિઝ રમો',
    subHi: 'आमने-सामने तेज क्विज़ खेलें',
    art3d: Art.BoxingGlovesArt,
    tone: 'pink',
    badge: 'Multiplayer',
    badgeGu: '૨-પ્લેયર',
    badgeHi: '२-प्लेयर',
    badgeBg: '#FCE7F3',
    badgeColor: '#BE185D',
    cardBg: '#FFFFFF',
    cardBorder: '#FBCFE8',
    btnBg: '#EC4899',
    route: '/games/duel',
  },
  {
    id: 'balloon-pop',
    title: 'Balloon Pop Game',
    titleGu: 'ફુગ્ગા ફોડો રમત',
    titleHi: 'गुब्बारा फोड़ो खेल',
    sub: 'Pop Colorful Balloons & Learn',
    subGu: 'રંગીન ફુગ્ગા ફોડો અને શીખો',
    subHi: 'रंग-बिरंगे गुब्बारे फोड़ें और सीखें',
    art3d: Art.BalloonsArt,
    tone: 'peach',
    badge: 'Popular',
    badgeGu: 'લોકપ્રિય',
    badgeHi: 'लोकप्रिय',
    badgeBg: '#FFEDD5',
    badgeColor: '#C2410C',
    cardBg: '#FFFFFF',
    cardBorder: '#FED7AA',
    btnBg: '#FB923C',
    route: '/games/balloon-pop',
  },
  {
    id: 'shop-game',
    title: 'Supermarket Shop',
    titleGu: 'સુપરમાર્કેટ શોપ',
    titleHi: 'सुपरमार्केट दुकान',
    sub: 'Count Coins & Buy Items',
    subGu: 'સિક્કા ગણો, ખરીદી કરો',
    subHi: 'सिक्के गिनें, खरीदारी करें',
    art3d: Art.ShopCartArt,
    tone: 'gold',
    badge: 'Coins',
    badgeGu: 'સિક્કા',
    badgeHi: 'सिक्के',
    badgeBg: '#FEF3C7',
    badgeColor: '#B45309',
    cardBg: '#FFFFFF',
    cardBorder: '#FDE68A',
    btnBg: '#F59E0B',
    route: '/shopgame',
  },
  {
    id: 'math-quiz',
    title: 'Math Quiz',
    titleGu: 'ગણિત જાદુ ક્વિઝ',
    titleHi: 'गणित जादू क्विज़',
    sub: 'Quick Addition & Subtraction',
    subGu: 'ઝડપી સરવાળા અને બાદબાકી',
    subHi: 'तेज जोड़ और घटाव',
    art3d: Art.MathJellyArt,
    tone: 'peach',
    badge: 'Math',
    badgeGu: 'ગણિત',
    badgeHi: 'गणित',
    badgeBg: '#EFF6FF',
    badgeColor: '#1D4ED8',
    cardBg: '#FFFFFF',
    cardBorder: '#BFDBFE',
    btnBg: '#3B82F6',
    route: '/games/math-quiz',
  },
  {
    id: 'memory-match',
    title: 'Memory Match',
    titleGu: 'મેમરી મેચ ગેમ',
    titleHi: 'मेमोरी मैच खेल',
    sub: 'Flip & Match Pairs',
    subGu: 'કાર્ડ ઉલટાવી જોડી શોધો',
    subHi: 'कार्ड पलटें और जोड़ी खोजें',
    art3d: Art.MemoryCardsArt,
    tone: 'gold',
    badge: 'Memory',
    badgeGu: 'યાદશક્તિ',
    badgeHi: 'याददाश्त',
    badgeBg: '#FEF3C7',
    badgeColor: '#B45309',
    cardBg: '#FFFFFF',
    cardBorder: '#FDE68A',
    btnBg: '#F59E0B',
    route: '/games/memory-match',
  },
];

/** Featured game card tint, keyed by the card's art tone. */
const GAME_TINT: Record<GameCardItem['tone'], CloudTint> = {
  gold: 'sun',
  sky: 'blue',
  lavender: 'lav',
  pink: 'rose',
  peach: 'peach',
  mint: 'mint',
};

export const FeaturedGamesSection: React.FC<FeaturedGamesSectionProps> = ({
  language,
}) => {
  const router = useSafeRouter();
  const { isGuest } = useApp();
  const [guestModalType, setGuestModalType] = useState<GuestLimitType | null>(null);
  const { width } = useWindowDimensions();
  const isCompact = width < 360;
  const cardWidth = isCompact ? 186 : width >= 1024 ? 236 : 212;

  return (
    <View style={styles.sectionContainer}>
      <HomeSectionHeader
        title={
          language === 'gu'
            ? 'મજેદાર ગેમ્સ અને રમતો'
            : language === 'hi'
              ? 'मजेदार खेल और गेम्स'
              : 'Fun Learning Games'
        }
        actionLabel={language === 'gu' ? 'બધી રમતો' : language === 'hi' ? 'सभी खेल' : 'All Games'}
        onAction={() => {
          soundEffects.playBubblePop();
          router.push('/games');
        }}
        style={styles.headerTight}
      />
      <CloudText variant="body" style={styles.sectionSubtitle}>
        {language === 'gu'
          ? 'રમો, શીખો અને સ્ટાર્સ જીતો!'
          : language === 'hi'
            ? 'खेलें, सीखें और सितारे जीतें!'
            : 'Play, learn & win stars!'}
      </CloudText>

      {/* Horizontal Carousel of Games */}
      <HorizontalScrollRow
        showsHorizontalScrollIndicator={false}
        style={styles.gamesScroller}
        contentContainerStyle={styles.gamesScroll}
        nestedScrollEnabled={true}
        directionalLockEnabled={true}
        keyboardShouldPersistTaps="handled"
      >
        {FEATURED_GAMES.map((game) => {
          const title =
            language === 'gu'
              ? game.titleGu
              : language === 'hi'
                ? game.titleHi
                : game.title;
          const sub =
            language === 'gu'
              ? game.subGu
              : language === 'hi'
                ? game.subHi
                : game.sub;

          return (
            <TouchableOpacity
              key={game.id}
              style={[
                styles.gameCard,
                { width: cardWidth, flexShrink: 0, backgroundColor: cloudTints[GAME_TINT[game.tone]][1] },
              ]}
              onPress={async () => {
                if (Platform.OS === 'web' && typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
                  document.activeElement.blur();
                }
                soundEffects.playBubblePop();
                if (isGuest && game.id === 'duel-battle') {
                  setGuestModalType('duel');
                  return;
                }
                if (isGuest && (await isGuestDailyGamesLimitReached())) {
                  setGuestModalType('games');
                  return;
                }
                router.push(game.route);
              }}
              activeOpacity={0.85}
            >
              <GradientFill colors={cloudTints[GAME_TINT[game.tone]]} angle={160} radius={28} />
              <View style={styles.gameCardHeader}>
                <View style={styles.gameArtBubble}>
                  <game.art3d size={46} />
                </View>
                <View style={styles.gameBadge}>
                  <Text style={styles.gameBadgeText}>
                    {language === 'gu' ? game.badgeGu || game.badge : language === 'hi' ? game.badgeHi || game.badge : game.badge}
                  </Text>
                </View>
              </View>

              <View style={styles.gamePlate}>
              <Text style={styles.gameTitle} numberOfLines={1}>
                {title}
              </Text>
              <Text style={styles.gameSub} numberOfLines={2}>
                {sub}
              </Text>

              <View style={styles.gamePlayBtn}>
                <Text style={styles.gamePlayBtnText}>
                  {language === 'gu' ? 'રમો' : language === 'hi' ? 'खेलें' : 'Play Now'}
                </Text>
                <CloudIcon name="play" size={14} color={cloudColors.white} />
              </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </HorizontalScrollRow>

      <GuestLimitationModal
        visible={guestModalType !== null}
        limitType={guestModalType ?? 'games'}
        language={language}
        onClose={() => setGuestModalType(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  sectionContainer: {
    marginVertical: 4,
  },
  headerTight: {
    marginBottom: 0,
  },
  sectionSubtitle: {
    marginTop: -8,
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  gamesScroller: { marginHorizontal: -cloudSpace.screen },
  gamesScroll: {
    gap: 12,
    paddingHorizontal: cloudSpace.screen,
    paddingVertical: 4,
    paddingBottom: 14,
    alignItems: 'stretch',
  },
  gameCard: {
    minHeight: 242,
    alignSelf: 'stretch',
    borderRadius: 28,
    padding: 12,
    paddingTop: 14,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    flexDirection: 'column',
    justifyContent: 'space-between',
    ...cloudShadow.card,
  },
  gameCardHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10, paddingHorizontal: 2 },
  gameBadge: { paddingHorizontal: 10, minHeight: 28, justifyContent: 'center', borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.85)' },
  gameBadgeText: { ...cloudFont('bold'), fontSize: 13, color: cloudColors.navy },
  gameTitle: { ...cloudFont('bold'), fontSize: 18, color: cloudColors.navy, marginBottom: 4 },
  gameSub: { ...cloudFont('medium'), fontSize: 15, color: cloudColors.grey, lineHeight: 20, minHeight: 44, marginBottom: 12 },
  gamePlayBtn: {
    marginTop: 'auto',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: 8,
    borderRadius: 22,
    minHeight: 44,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cloudColors.navy,
  },
  gamePlayBtnText: { ...cloudFont('bold'), color: cloudColors.white, fontSize: 16 },
  gameArtBubble: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', ...cloudShadow.small },
  gamePlate: { flex: 1, paddingHorizontal: 4, flexDirection: 'column' },
});
