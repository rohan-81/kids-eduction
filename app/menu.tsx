import React from 'react';
import { View, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Image, type ImageProps } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { Header } from '../src/components/Header';
import { BottomNav } from '../src/components/BottomNav';
import { HOME_CARD_ART, SUBJECT_CARD_ART, REWARD_ART } from '../src/utils/imageHelper';
import type { TokenTone, BadgeArt } from '../src/components/SubjectBadgeIcons';
import * as Art from '../src/components/art3d/Art3D';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { CloudEntrance, CloudText, GlassCard, ListGroup, ListRow, type CloudIconName } from '../src/components/cloud';
import { cloudSpace, type CloudTint } from '../src/theme/cloudTheme';
import type { AppRoute } from '../src/utils/navigationHelper';

/** Card tint per token tone. */
const TILE_TINT: Record<TokenTone, Exclude<CloudTint, 'glass'>> = {
  peach: 'peach',
  sky: 'blue',
  mint: 'mint',
  gold: 'sun',
  pink: 'rose',
  lavender: 'lav',
};

/** 3D art for the feature tiles (crisp vector art or real 3D renders, no emojis). */
const MENU_ART: Record<string, { art: BadgeArt; tone: TokenTone }> = {
  games: { art: Art.GamepadArt, tone: 'peach' },
  classes: { art: Art.BackpackArt, tone: 'sky' },
  subjects: { art: SUBJECT_CARD_ART.english, tone: 'mint' },
  worksheets: { art: Art.ScrollArt, tone: 'gold' },
  certificates: { art: REWARD_ART.medal, tone: 'gold' },
  habits: { art: Art.CalendarArt, tone: 'pink' },
  adventure: { art: Art.TreasureMapArt, tone: 'lavender' },
  stories: { art: HOME_CARD_ART.storybook, tone: 'sky' },
  challenges: { art: SUBJECT_CARD_ART.star, tone: 'peach' },
  progress: { art: Art.ChartArt, tone: 'lavender' },
  rewards: { art: REWARD_ART.gift, tone: 'gold' },
  settings: { art: Art.GearsArt, tone: 'sky' },
  help: { art: SUBJECT_CARD_ART.logic, tone: 'mint' },
  about: { art: Art.ShieldArt, tone: 'mint' },
};

/** Utility rows shown as a settings-style list under the tile grid. */
const LIST_ROWS: Record<string, { icon: CloudIconName; tint: Exclude<CloudTint, 'glass'> }> = {
  progress: { icon: 'learn', tint: 'lav' },
  rewards: { icon: 'gift', tint: 'sun' },
  settings: { icon: 'sliders', tint: 'lav' },
  help: { icon: 'help', tint: 'sun' },
  about: { icon: 'shield', tint: 'blue' },
};

/** Long single words (e.g. "Worksheets") step down so they never break mid-word in a 3-column tile. */
const labelSize = (label: string) => {
  const longest = Math.max(...label.split(/\s+/).map((w) => w.length));
  return longest >= 12 ? 13 : longest >= 10 ? 14 : 15;
};

const MenuArt: React.FC<{ art: BadgeArt; size: number }> = ({ art, size }) => {
  if (typeof art === 'function') {
    const Vector = art as React.FC<{ size?: number }>;
    return <Vector size={size} />;
  }
  return <Image source={art as ImageProps['source']} contentFit="contain" style={{ width: size, height: size }} />;
};

interface MenuItem {
  id: string;
  titleEn: string;
  titleGu: string;
  titleHi: string;
  descEn: string;
  descGu: string;
  descHi: string;
  bgColor: string;
  badge?: string;
  route: AppRoute;
}

const MENU_ITEMS: MenuItem[] = [
  {
    id: 'games',
    titleEn: 'Fun Games Arcade',
    titleGu: 'મજેદાર રમતો અને ગેમ્સ',
    titleHi: 'मजेदार खेल और गेम्स',
    descEn: 'Balloon pop, math shop, word builder & quiz duel',
    descGu: 'ફુગ્ગા ફોડો, શોપિંગ ગેમ, વર્ડ બિલ્ડર અને ડ્યૂઅલ',
    descHi: 'गुब्बारे फोड़ें, खरीदारी खेल, शब्द जोड़ें और क्विज़',
    bgColor: '#FFF7ED',
    badge: 'Kids Favorite',
    route: '/games',
  },
  {
    id: 'classes',
    titleEn: 'My Classes',
    titleGu: 'મારા વર્ગો (ક્લાસ)',
    titleHi: 'मेरी कक्षाएं',
    descEn: 'Switch class levels (Nursery, Class 1-2, Class 3-5)',
    descGu: 'બાળકના વય મુજબ ક્લાસ બદલો',
    descHi: 'आयु के अनुसार कक्षा चुनें',
    bgColor: '#EFF6FF',
    route: '/classes',
  },
  {
    id: 'subjects',
    titleEn: 'All Subjects',
    titleGu: 'તમામ વિષયો',
    titleHi: 'सभी विषय',
    descEn: 'Math, Science, English, GK, Art and Reasoning',
    descGu: 'ગણિત, વિજ્ઞાન, અંગ્રેજી, કળા અને કોયડા',
    descHi: 'गणित, विज्ञान, अंग्रेजी, कला और तर्क',
    bgColor: '#F0FDF4',
    route: '/subjects',
  },
  {
    id: 'worksheets',
    titleEn: 'Worksheets',
    titleGu: 'વર્કશીટ્સ',
    titleHi: 'वर्कशीट्स',
    descEn: 'Printable practice papers & tracing sheets',
    descGu: 'પેન્સિલથી પ્રેક્ટિસ માટે A4 પ્રિન્ટેબલ શીટ્સ',
    descHi: 'प्रिंट करने योग्य अभ्यास पत्र',
    bgColor: '#FFFBEB',
    route: '/worksheets',
  },
  {
    id: 'certificates',
    titleEn: 'Certificates',
    titleGu: 'પ્રમાણપત્રો',
    titleHi: 'प्रमाण पत्र',
    descEn: 'Official achievement honors and earned diplomas',
    descGu: 'શીખવાના સિદ્ધિ પ્રમાણપત્રો ડાઉનલોડ કરો',
    descHi: 'उपलब्धि प्रमाण पत्र और डिप्लोमा',
    bgColor: '#FEF3C7',
    route: '/certificate',
  },
  {
    id: 'habits',
    titleEn: 'Habits & Goals',
    titleGu: 'આદતો અને દૈનિક લક્ષ્યો',
    titleHi: 'आदतें और लक्ष्य',
    descEn: 'Daily reading habits, water intake & streak tracker',
    descGu: 'રોજિંદી સારી આદતો અને વાંચન કેલેન્ડર',
    descHi: 'दैनिक आदतें और लक्ष्य ट्रैकर',
    bgColor: '#FDF2F8',
    route: '/calendar_habits?tab=habits',
  },
  {
    id: 'adventure',
    titleEn: 'Adventure Quests',
    titleGu: 'એડવેન્ચર ક્વેસ્ટ્સ',
    titleHi: 'रोमांचक यात्रा',
    descEn: 'Magical island map missions and star challenges',
    descGu: 'ટાપુ નકશો અને સ્ટાર મિશન',
    descHi: 'नक्शा मिशन और स्टार चुनौतियां',
    bgColor: '#F5F3FF',
    route: '/adventure',
  },
  {
    id: 'stories',
    titleEn: 'Stories & Rhymes',
    titleGu: 'વાર્તાઓ અને બાલગીતો',
    titleHi: 'कहानियां और बालगीत',
    descEn: 'Audio read-along stories, fables & musical poems',
    descGu: 'ઓડિયો સંગીત સાથે વાર્તાઓ અને ગીતો',
    descHi: 'ऑडियो कहानियां और बालगीत',
    bgColor: '#F0F9FF',
    route: '/stories',
  },
  {
    id: 'challenges',
    titleEn: 'Daily Challenges',
    titleGu: 'ડેઇલી ચેલેન્જ',
    titleHi: 'दैनिक प्रतियोगिता',
    descEn: 'Interactive quiz test & speed memory round',
    descGu: 'દૈનિક ટેસ્ટ આપીને કોઈન્સ અને સ્ટાર્સ જીતો',
    descHi: 'दैनिक क्विज़ टेस्ट और पुरस्कार',
    bgColor: '#FFF7ED',
    route: '/challenge',
  },
  {
    id: 'progress',
    titleEn: 'Progress Report',
    titleGu: 'પ્રગતિ રિપોર્ટ',
    titleHi: 'प्रगति रिपोर्ट',
    descEn: 'Subject scores, completion percentage & learning time',
    descGu: 'કુલ શીખેલ પાઠ અને ગુણાંક વિશ્લેષણ',
    descHi: 'विषयवार प्रगति और समय विवरण',
    bgColor: '#EEF2FF',
    route: '/progress',
  },
  {
    id: 'rewards',
    titleEn: 'Rewards & Badges',
    titleGu: 'ઇનામ અને બેજ',
    titleHi: 'इनाम और बैज',
    descEn: 'Stars, golden coins, trophy collection and badges',
    descGu: 'સ્ટાર્સ, ગોલ્ડ કોઈન્સ અને ટ્રોફી કલેક્શન',
    descHi: 'स्टार्स, सिक्के और ट्राफियां',
    bgColor: '#FEFCE8',
    route: '/rewards',
  },
  {
    id: 'settings',
    titleEn: 'Settings',
    titleGu: 'સેટિંગ્સ',
    titleHi: 'सेटिंग्स',
    descEn: 'Audio controls, language switcher and timer',
    descGu: 'ઓડિયો, ભાષા અને સ્ક્રીન ટાઈમ કંટ્રોલ',
    descHi: 'ऑडियो, भाषा और स्क्रीन टाइम',
    bgColor: '#F1F5F9',
    route: '/settings',
  },
  {
    id: 'help',
    titleEn: 'Help & Support',
    titleGu: 'મદદ અને માર્ગદર્શન',
    titleHi: 'सहायता और मार्गदर्शन',
    descEn: 'User guide, learning tips and parent support',
    descGu: 'વાલીઓ અને બાળકો માટે માર્ગદર્શિકા',
    descHi: 'उपयोगकर्ता गाइड और सहायता',
    bgColor: '#ECFDF5',
    route: '/help',
  },
  {
    id: 'about',
    titleEn: 'About the App',
    titleGu: 'એપ વિશે',
    titleHi: 'ऐप के बारे में',
    descEn: 'Clevo Kids curriculum version and safety standards',
    descGu: 'સલામત બાળ શિક્ષણ અને વર્ઝન વિગતો',
    descHi: 'सुरक्षित बाल शिक्षा विवरण',
    bgColor: '#F8FAFC',
    route: '/about',
  },
];

export default function MenuScreen() {
  const router = useRouter();
  const { language } = useApp();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const pick = (item: MenuItem) => ({
    title: language === 'gu' ? item.titleGu : language === 'hi' ? item.titleHi : item.titleEn,
    desc: language === 'gu' ? item.descGu : language === 'hi' ? item.descHi : item.descEn,
  });
  const tiles = MENU_ITEMS.filter((item) => !LIST_ROWS[item.id]);
  const rows = MENU_ITEMS.filter((item) => LIST_ROWS[item.id]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="menuBgGrad" />
      <Header
        title={language === 'gu' ? 'મેનુ' : language === 'hi' ? 'मेन्यू' : 'Menu'}
        showBack={true}
        backHref="/home"
      />

      <ScrollView
        contentContainerStyle={[styles.container, isMobile && styles.containerMobile]}
        showsVerticalScrollIndicator={false}
      >
        <CloudText variant="label" style={styles.sectionLabel} accessibilityRole="header">
          {language === 'gu' ? 'મુખ્ય સુવિધાઓ' : language === 'hi' ? 'मुख्य सुविधाएं' : 'All Sections & Learning Tools'}
        </CloudText>

        <View style={styles.grid}>
          {tiles.map((item, index) => {
            const { title, desc } = pick(item);
            const meta = MENU_ART[item.id];
            return (
              <CloudEntrance key={item.id} index={Math.min(index, 8)} style={[styles.tileWrap, !isMobile && styles.tileWrapWide]}>
                <GlassCard
                  tint={TILE_TINT[meta.tone]}
                  radius={24}
                  padding={6}
                  shadow="small"
                  accessibilityLabel={title}
                  accessibilityHint={desc}
                  onPress={() => {
                    router.push(item.route);
                  }}
                  style={styles.tile}
                >
                  <View style={styles.tileArt}>
                    <MenuArt art={meta.art} size={58} />
                  </View>
                  <CloudText variant="bodyStrong" weight="bold" size={labelSize(title)} align="center" numberOfLines={2} style={styles.tileLabel}>
                    {title}
                  </CloudText>
                </GlassCard>
              </CloudEntrance>
            );
          })}
        </View>

        <ListGroup style={styles.list}>
          {rows.map((item) => {
            const { title } = pick(item);
            return (
              <ListRow
                key={item.id}
                icon={LIST_ROWS[item.id].icon}
                iconTint={LIST_ROWS[item.id].tint}
                title={title}
                onPress={() => {
                  router.push(item.route);
                }}
              />
            );
          })}
        </ListGroup>
      </ScrollView>

      <BottomNav activeTab="home" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    paddingHorizontal: cloudSpace.screen,
    paddingTop: 8,
    paddingBottom: 130,
    maxWidth: 720,
    alignSelf: 'center',
    width: '100%',
  },
  containerMobile: {
    paddingHorizontal: 16,
  },
  sectionLabel: { marginBottom: 10, marginLeft: 6 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tileWrap: { flexBasis: '30%', flexGrow: 1, maxWidth: '32%' },
  tileWrapWide: { flexBasis: '22%', maxWidth: '24%' },
  tile: {
    minHeight: 120,
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tileLabel: { letterSpacing: -0.4 },
  tileArt: { width: 62, height: 62, alignItems: 'center', justifyContent: 'center' },
  list: { marginTop: cloudSpace.section },
});
