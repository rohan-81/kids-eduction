import { accessibilityText } from '../../localization/accessibility';
import React, { useState, type ComponentRef } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Modal,
  ScrollView,
  Platform,
  useWindowDimensions,
  Image,
} from 'react-native';
import { ScriptText as Text } from './ScriptText';
import { useRouter } from 'expo-router';
import Svg, { Path, Circle, Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { spacing, radii, shadows } from '../../theme/spacing';
import { soundEffects } from '../../services/soundEffects';
import { AgeGroup, AppLanguage } from '../../types';
import { formatNumberDigits } from '../../utils/languageData';
import { get3DAvatarSource, normalizeAvatarEmoji } from '../../utils/avatarHelper';
import { Remote3DImage } from '../common/Remote3DImage';
import { ClayBadgeToken, TokenTone } from '../SubjectBadgeIcons';
import * as Art from '../art3d/Art3D';
import { useApp } from '../../context/AppContext';
import type { AppRoute } from '../../utils/navigationHelper';
import { cloudColors, cloudFont, cloudRadii, cloudShadow } from '../../theme/cloudTheme';
import { CloudIcon } from '../cloud';

/** Extends compact header controls to a >= 52px touch area without widening the row. */
const HIT_SLOP = { top: 8, bottom: 8, left: 6, right: 6 };

interface HomeHeaderProps {
  language: AppLanguage;
  ageGroup: AgeGroup;
  streakDays: number;
  childName: string;
  isCompact: boolean;
  onCycleLanguage: () => void;
  showClassModal: boolean;
  setShowClassModal: (show: boolean) => void;
  onSelectStandard: (age: AgeGroup) => void;
  langBtnRef?: React.RefObject<ComponentRef<typeof View> | null>;
}

interface NotificationItem {
  id: string;
  icon: React.FC<{ size?: number }>;
  tone: TokenTone;
  iconBg: string;
  titleGu: string;
  titleHi: string;
  titleEn: string;
  bodyGu: string;
  bodyHi: string;
  bodyEn: string;
  actionGu: string;
  actionHi: string;
  actionEn: string;
  route: AppRoute;
  timeGu: string;
  timeHi: string;
  timeEn: string;
  isRead: boolean;
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    icon: Art.StarArt,
    tone: 'gold',
    iconBg: '#FEF3C7',
    titleGu: 'આજનો દૈનિક પડકાર!',
    titleHi: 'आज की दैनिक चुनौती!',
    titleEn: 'Today’s Daily Challenge!',
    bodyGu: 'નવો ક્વિઝ ટેસ્ટ રમો અને ૧૫ ગોલ્ડ કોઈન્સ જીતો!',
    bodyHi: 'नई क्विज़ खेलें और 15 गोल्ड सिक्के जीतें!',
    bodyEn: 'Play the new challenge test and earn 15 bonus coins!',
    actionGu: 'પડકાર રમો',
    actionHi: 'चुनौती खेलें',
    actionEn: 'Play Challenge',
    route: '/challenge',
    timeGu: 'હમણાં જ',
    timeHi: 'अभी-अभी',
    timeEn: 'Just now',
    isRead: false,
  },
  {
    id: 'notif-2',
    icon: Art.TreasureMapArt,
    tone: 'peach',
    iconBg: '#FFEDD5',
    titleGu: 'સાહસિક સફર નકશો!',
    titleHi: 'साहसिक सफर नक्शा!',
    titleEn: 'Adventure Map Quest!',
    bodyGu: 'નવા ટાપુઓ અનલોક થયા છે, આગળ વધો!',
    bodyHi: 'नए द्वीप अनलॉक हुए हैं, आगे बढ़ें!',
    bodyEn: 'New mystery islands unlocked! Explore the quest map.',
    actionGu: 'નકશો જુઓ',
    actionHi: 'नक्शा देखें',
    actionEn: 'Open Map',
    route: '/adventure',
    timeGu: '૧ કલાક પહેલાં',
    timeHi: '1 घंटा पहले',
    timeEn: '1h ago',
    isRead: false,
  },
  {
    id: 'notif-3',
    icon: Art.TrophyArt,
    tone: 'lavender',
    iconBg: '#F6F1FF',
    titleGu: 'સુવર્ણ પ્રમાણપત્ર તૈયાર!',
    titleHi: 'स्वर्ण प्रमाणपत्र तैयार!',
    titleEn: 'Gold Certificate Ready!',
    bodyGu: 'તમારો ખાસ વિનર એવોર્ડ પ્રમાણપત્ર ડાઉનલોડ કરો.',
    bodyHi: 'अपना विशेष विजेता प्रमाणपत्र डाउनलोड करें।',
    bodyEn: 'View and download your official achievement award certificate.',
    actionGu: 'સર્ટિફિકેટ જુઓ',
    actionHi: 'सर्टिफिकेट देखें',
    actionEn: 'View Certificate',
    route: '/certificate',
    timeGu: 'આજે',
    timeHi: 'आज',
    timeEn: 'Today',
    isRead: false,
  },
  {
    id: 'notif-4',
    icon: Art.SnowmanArt,
    tone: 'mint',
    iconBg: '#DCFCE7',
    titleGu: 'મોસમો અને કેલેન્ડર!',
    titleHi: 'मौसम और कैलेंडर!',
    titleEn: 'Seasons & Calendar!',
    bodyGu: 'શિયાળો, ઉનાળો અને ચોમાસાની મજાની વાતો શીખો.',
    bodyHi: 'सर्दी, गर्मी और बारिश के मौसम के बारे में जानें।',
    bodyEn: 'Explore seasons, weekdays, and healthy habits.',
    actionGu: 'મોસમો શીખો',
    actionHi: 'मौसम सीखें',
    actionEn: 'Learn Seasons',
    route: '/calendar_habits',
    timeGu: 'આજે',
    timeHi: 'आज',
    timeEn: 'Today',
    isRead: true,
  },
];

export const HomeHeader: React.FC<HomeHeaderProps> = ({
  language,
  ageGroup,
  streakDays,
  childName,
  isCompact,
  onCycleLanguage,
  showClassModal,
  setShowClassModal,
  onSelectStandard,
  langBtnRef,
}) => {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWideHeader = width >= 620;
  const { isAuthenticated, currentUser, logoutUser, progress } = useApp();
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAllRead = () => {
    soundEffects.playBubblePop();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleNotificationPress = (item: NotificationItem) => {
    soundEffects.playBubblePop();
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
    );
    setNotificationOpen(false);
    router.push(item.route);
  };

  const activeStandardLabel =
    ageGroup === '2-4'
      ? language === 'gu'
        ? 'પ્રી-સ્કૂલ'
        : language === 'hi'
        ? 'प्री-स्कूल'
        : 'Pre-School'
      : ageGroup === '4-6'
      ? language === 'gu'
        ? 'વર્ગ ૧-૨'
        : language === 'hi'
        ? 'कक्षा १-२'
        : 'Class 1-2'
      : language === 'gu'
      ? 'વર્ગ ૩-૫'
      : language === 'hi'
      ? 'कक्षा ३-५'
      : 'Class 3-5';

  return (
    <View style={styles.headerContainer}>
      {!isWideHeader && (
        <Image
          source={require('../../../assets/images/brand/clevo_wordmark.webp')}
          style={styles.brandLogo}
          resizeMode="contain"
          accessibilityLabel="Clevo Kids"
        />
      )}
      {/* Top Header Row: Profile Icon, Child Greeting, Class Badge, Centered Brand Logo (wide), Language Selection, and Notification Bell */}
      <View style={styles.topUtilitiesRow}>
        {isWideHeader && (
          <View pointerEvents="none" style={styles.brandLogoCenterWrap}>
            <Image
              source={require('../../../assets/images/brand/clevo_wordmark.webp')}
              style={styles.brandLogoInline}
              resizeMode="contain"
              accessibilityLabel="Clevo Kids"
            />
          </View>
        )}
        <View style={styles.userProfileRow}>
          <TouchableOpacity
            style={styles.topProfileBtn}
            hitSlop={HIT_SLOP}
            onPress={() => {
              soundEffects.playBubblePop();
              router.push('/profile');
            }}
            activeOpacity={0.8}
            accessibilityLabel={accessibilityText(language, "Profile")}
            accessibilityRole="button"
          >
            {(() => {
              const avatarChar = progress.currentAvatar?.character || 'avatar_3d_boy';
              const avatarSource = get3DAvatarSource(avatarChar);
              if (avatarSource) {
                return (
                  <Remote3DImage
                    source={avatarSource}
                    style={styles.topProfileAvatar}
                    contentFit="cover"
                    fallback={<Text style={{ fontSize: 22 }}>{normalizeAvatarEmoji(avatarChar)}</Text>}
                  />
                );
              }
              return <Text style={{ fontSize: 22 }}>{normalizeAvatarEmoji(avatarChar)}</Text>;
            })()}
          </TouchableOpacity>

          <View style={styles.userNameBlock}>
            <Text style={styles.userGreetingText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              {language === 'gu'
                ? `નમસ્તે, ${childName || 'દોસ્ત'}! 👋`
                : language === 'hi'
                ? `नमस्ते, ${childName || 'दोस्त'}! 👋`
                : `Hello, ${childName || 'Friend'}! 👋`}
            </Text>
            <TouchableOpacity
              style={styles.classBadgePill}
              hitSlop={HIT_SLOP}
              onPress={() => {
                soundEffects.playBubblePop();
                setShowClassModal(true);
              }}
              activeOpacity={0.8}
              accessibilityLabel={activeStandardLabel}
              accessibilityRole="button"
            >
              <Text style={styles.classBadgeText}>{activeStandardLabel}</Text>
              <CloudIcon name="chevronDown" size={14} color={cloudColors.indigoBottom} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.rightActionsRow}>
          <View ref={langBtnRef} collapsable={false}>
            <TouchableOpacity
              style={styles.langPillBtn}
              hitSlop={HIT_SLOP}
              onPress={onCycleLanguage}
              activeOpacity={0.8}
              accessibilityLabel={accessibilityText(language, "Language")}
              accessibilityRole="button"
            >
              <CloudIcon name="globe" size={18} color={cloudColors.navy} />
              <Text style={styles.langPillText}>
                {language === 'gu' ? 'ગુજ' : language === 'hi' ? 'हिं' : 'EN'}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.bellBtn}
            hitSlop={HIT_SLOP}
            onPress={() => {
              soundEffects.playBubblePop();
              setNotificationOpen(true);
            }}
            activeOpacity={0.8}
            accessibilityLabel={accessibilityText(language, "Notifications")}
            accessibilityRole="button"
          >
            <CloudIcon name="bell" size={22} color={cloudColors.navy} />
            {unreadCount > 0 && (
              <View style={styles.bellRedDot}>
                <Text style={styles.bellBadgeText}>{formatNumberDigits(unreadCount, language)}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Interactive Class / Standard Selection Modal */}
      <Modal
        visible={showClassModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowClassModal(false)}
      >
        <View style={styles.classModalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowClassModal(false)}
          />
          <View style={styles.classModalCard}>
            {/* Modal Header */}
            <View style={styles.classModalHeader}>
              <View style={styles.classModalTitleBox}>
                <Art.BookArt size={28} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.classModalTitle}>
                    {language === 'gu'
                      ? 'તમારો વર્ગ (ધોરણ) પસંદ કરો'
                      : language === 'hi'
                      ? 'अपनी कक्षा चुनें'
                      : 'Choose Your Class'}
                  </Text>
                  <Text style={styles.classModalSubtitle}>
                    {language === 'gu'
                      ? 'તમારા ધોરણ મુજબ શિક્ષણ અને રમતો બદલાશે'
                      : language === 'hi'
                      ? 'आपकी कक्षा के अनुसार पाठ और खेल बदलेंगे'
                      : 'Lessons & games will match your level'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setShowClassModal(false)}
                style={styles.closeModalBtn}
                hitSlop={HIT_SLOP}
                activeOpacity={0.8}
                accessibilityLabel={accessibilityText(language, "Close")}
                accessibilityRole="button"
              >
                <CloudIcon name="close" size={20} color={cloudColors.navy} />
              </TouchableOpacity>
            </View>

            {/* Standard Options */}
            <View style={styles.classOptionsList}>
              {[
                {
                  group: '2-4' as AgeGroup,
                  icon: Art.AppleArt,
                  badge: language === 'gu' ? '૨-૪ વર્ષ' : language === 'hi' ? '२-४ वर्ष' : '2-4 yrs',
                  title: language === 'gu' ? '🎒 પ્રી-સ્કૂલ' : language === 'hi' ? '🎒 प्री-स्कूल' : '🎒 Pre-School',
                  sub:
                    language === 'gu'
                      ? 'ચિત્રો, અવાજ અને રમૂજી ઓળખ'
                      : language === 'hi'
                      ? 'चित्र, आवाज और मजेदार पहचान'
                      : 'Visuals, sounds & basic recognition',
                  color: '#2FA472',
                  bg: cloudColors.mint,
                  border: 'rgba(255,255,255,0.95)',
                },
                {
                  group: '4-6' as AgeGroup,
                  icon: Art.WordTilesArt,
                  badge: language === 'gu' ? '૪-૬ વર્ષ' : language === 'hi' ? '४-६ वर्ष' : '4-6 yrs',
                  title: language === 'gu' ? '📘 વર્ગ ૧-૨' : language === 'hi' ? '📘 कक्षा १-२' : '📘 Class 1-2',
                  sub:
                    language === 'gu'
                      ? 'મૂળાક્ષરો, સરવાળા-બાદબાકી અને વાંચન'
                      : language === 'hi'
                      ? 'वर्णमाला, जोड़-घटाव और शुरुआती पठन'
                      : 'Alphabet, simple math & early reading',
                  color: '#3E7FD6',
                  bg: cloudColors.blue,
                  border: 'rgba(255,255,255,0.95)',
                },
                {
                  group: '6-8' as AgeGroup,
                  icon: Art.TrophyArt,
                  badge: language === 'gu' ? '૬-૮ વર્ષ' : language === 'hi' ? '६-८ वर्ष' : '6-8 yrs',
                  title: language === 'gu' ? '🏆 વર્ગ ૩-૫' : language === 'hi' ? '🏆 कक्षा ३-५' : '🏆 Class 3-5',
                  sub:
                    language === 'gu'
                      ? 'ઘડિયા, વ્યાકરણ, વિજ્ઞાન અને કોયડા'
                      : language === 'hi'
                      ? 'पहाड़े, व्याकरण, विज्ञान और पहेलियां'
                      : 'Tables, grammar, science & puzzles',
                  color: cloudColors.indigoBottom,
                  bg: cloudColors.lav,
                  border: 'rgba(255,255,255,0.95)',
                },
              ].map((opt) => {
                const isSelected = ageGroup === opt.group;
                const IconComponent = opt.icon;
                return (
                  <TouchableOpacity
                    key={opt.group}
                    style={[
                      styles.classOptionCard,
                      { backgroundColor: opt.bg, borderColor: isSelected ? opt.color : opt.border },
                      isSelected && styles.classOptionCardSelected,
                    ]}
                    onPress={() => {
                      soundEffects.playLevelUp();
                      onSelectStandard(opt.group);
                      setShowClassModal(false);
                    }}
                    activeOpacity={0.85}
                  >
                    <View style={styles.classOptionLeft}>
                      <View style={[styles.classOptionIconBubble, { backgroundColor: '#FFFFFF' }]}>
                        <IconComponent size={30} />
                      </View>
                      <View style={styles.classOptionTextCol}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={[styles.classOptionTitle, { color: opt.color }]}>
                            {opt.title}
                          </Text>
                          <View style={[styles.classAgeBadge, { backgroundColor: opt.color }]}>
                            <Text style={styles.classAgeBadgeText}>{opt.badge}</Text>
                          </View>
                        </View>
                        <Text style={styles.classOptionSub}>{opt.sub}</Text>
                      </View>
                    </View>
                    <View
                      style={[
                        styles.classRadioCircle,
                        isSelected && { backgroundColor: opt.color, borderColor: opt.color },
                      ]}
                    >
                      {isSelected && <Text style={styles.classRadioCheck}>✓</Text>}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      {/* Interactive Notifications Modal */}
      <Modal
        visible={notificationOpen}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setNotificationOpen(false)}
      >
        <View style={styles.notifModalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setNotificationOpen(false)}
          />
          <View style={styles.notifCard}>
            {/* Modal Header */}
            <View style={styles.notifHeaderRow}>
              <View style={styles.notifTitleBox}>
                <CloudIcon name="bell" size={22} color={cloudColors.navy} />
                <Text style={styles.notifHeaderTitle}>
                  {language === 'gu' ? 'સૂચનાઓ' : language === 'hi' ? 'सूचनाएं' : 'Notifications'}
                </Text>
                {unreadCount > 0 && (
                  <View style={styles.notifCountPill}>
                    <Text style={styles.notifCountPillText}>
                      {unreadCount} {language === 'gu' ? 'નવી' : language === 'hi' ? 'नई' : 'new'}
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.notifHeaderActions}>
                {unreadCount > 0 && (
                  <TouchableOpacity
                    onPress={handleMarkAllRead}
                    style={styles.markReadBtn}
                    activeOpacity={0.8}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text style={styles.markReadBtnText}>
                        {language === 'gu' ? 'બધું વાંચ્યું' : language === 'hi' ? 'सब पढ़ा' : 'Mark all read'}
                      </Text>
                      <CloudIcon name="check" size={14} color={cloudColors.indigoBottom} />
                    </View>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => setNotificationOpen(false)}
                  style={styles.closeNotifBtn}
                  activeOpacity={0.8}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  accessibilityRole="button"
                  accessibilityLabel={accessibilityText(language, "Close notifications")}
                >
                  <CloudIcon name="close" size={18} color={cloudColors.navy} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Notifications List */}
            <ScrollView style={styles.notifScrollList} showsVerticalScrollIndicator={false}>
              {notifications.length === 0 ? (
                <View style={styles.emptyNotifBox}>
                  <View style={styles.emptyNotifEmoji}>
                    <Art.StarArt size={56} />
                  </View>
                  <Text style={styles.emptyNotifText}>
                    {language === 'gu'
                      ? 'બધી સૂચનાઓ વાંચી લીધી છે!'
                      : language === 'hi'
                      ? 'सभी सूचनाएं पढ़ ली गई हैं!'
                      : 'All caught up! No new notifications.'}
                  </Text>
                </View>
              ) : (
                notifications.map((item) => {
                  const title = language === 'gu' ? item.titleGu : language === 'hi' ? item.titleHi : item.titleEn;
                  const body = language === 'gu' ? item.bodyGu : language === 'hi' ? item.bodyHi : item.bodyEn;
                  const action = language === 'gu' ? item.actionGu : language === 'hi' ? item.actionHi : item.actionEn;
                  const time = language === 'gu' ? item.timeGu : language === 'hi' ? item.timeHi : item.timeEn;

                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.notifItemCard,
                        !item.isRead && styles.notifItemCardUnread,
                      ]}
                      onPress={() => handleNotificationPress(item)}
                      activeOpacity={0.85}
                    >
                      <View style={styles.notifIconCircle}>
                        <ClayBadgeToken art={item.icon} tone={item.tone} size={40} />
                      </View>

                      <View style={styles.notifContentCol}>
                        <View style={styles.notifItemTopRow}>
                          <Text style={[styles.notifItemTitle, !item.isRead && styles.notifItemTitleBold]}>
                            {title}
                          </Text>
                          {!item.isRead && <View style={styles.notifUnreadDot} />}
                        </View>
                        <Text style={styles.notifItemBody}>{body}</Text>
                        <View style={styles.notifItemFooter}>
                          <Text style={styles.notifTimeText}>{time}</Text>
                          <View style={styles.notifAction}>
                            <Text style={styles.notifActionText}>{action}</Text>
                            <CloudIcon name="chevronRight" size={14} color={cloudColors.indigoBottom} />
                          </View>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  headerContainer: {
    width: '100%',
    marginTop: 4,
    marginBottom: 6,
  },
  brandLogo: {
    alignSelf: 'center',
    height: 34,
    aspectRatio: 720 / 159,
    marginBottom: 10,
  },
  brandLogoCenterWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLogoInline: {
    height: 34,
    aspectRatio: 720 / 159,
  },
  topUtilitiesRow: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  userProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexShrink: 1,
  },
  userNameBlock: {
    justifyContent: 'center',
    flexShrink: 1,
    gap: 4,
  },
  userGreetingText: {
    ...cloudFont('extrabold'),
    fontSize: 19,
    lineHeight: 25,
    color: cloudColors.navy,
  },
  classBadgePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(124,121,230,0.14)',
    borderRadius: 999,
    paddingHorizontal: 12,
    minHeight: 30,
  },
  classBadgeText: {
    ...cloudFont('bold'),
    fontSize: 14,
    color: cloudColors.indigoBottom,
  },
  topProfileBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: cloudColors.peachTint,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...cloudShadow.small,
  },
  topProfileAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  rightActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  langPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 24,
    backgroundColor: cloudColors.glassStrong,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  langPillText: {
    ...cloudFont('extrabold'),
    fontSize: 15,
    color: cloudColors.navy,
  },
  bellBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: cloudColors.glassStrong,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.small,
  },
  bellRedDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: cloudColors.peach,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: {
    ...cloudFont('extrabold'),
    fontSize: 11,
    color: cloudColors.navy,
  },

  /* ---------- Class picker popup ---------- */
  classModalBackdrop: {
    flex: 1,
    backgroundColor: cloudColors.dim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  classModalCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: cloudColors.popupBottom,
    borderRadius: cloudRadii.popup,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    padding: 22,
    ...cloudShadow.popup,
  },
  classModalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 18,
  },
  classModalTitleBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  classModalTitle: {
    ...cloudFont('extrabold'),
    fontSize: 20,
    lineHeight: 26,
    color: cloudColors.navy,
  },
  classModalSubtitle: {
    ...cloudFont('medium'),
    fontSize: 15,
    lineHeight: 21,
    color: cloudColors.grey,
    marginTop: 2,
  },
  closeModalBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.small,
  },
  classOptionsList: {
    gap: 12,
  },
  classOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 84,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 24,
    borderWidth: 2,
    ...cloudShadow.chip,
  },
  classOptionCardSelected: {
    backgroundColor: '#FFFFFF',
  },
  classOptionLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  classOptionIconBubble: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  classOptionTextCol: {
    flex: 1,
    gap: 2,
  },
  classOptionTitle: {
    ...cloudFont('extrabold'),
    fontSize: 17,
  },
  classAgeBadge: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  classAgeBadgeText: {
    ...cloudFont('bold'),
    fontSize: 13,
    color: '#FFFFFF',
  },
  classOptionSub: {
    ...cloudFont('medium'),
    fontSize: 14,
    lineHeight: 19,
    color: cloudColors.grey,
  },
  classRadioCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: cloudColors.toggleOff,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  classRadioCheck: {
    ...cloudFont('extrabold'),
    fontSize: 15,
    color: '#FFFFFF',
  },

  /* ---------- Notifications sheet ---------- */
  notifModalBackdrop: {
    flex: 1,
    backgroundColor: cloudColors.dim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  notifCard: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '82%',
    backgroundColor: cloudColors.popupBottom,
    borderRadius: cloudRadii.popup,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    paddingTop: 20,
    paddingHorizontal: 18,
    paddingBottom: 12,
    ...cloudShadow.popup,
  },
  notifHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 14,
  },
  notifTitleBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  notifHeaderTitle: {
    ...cloudFont('extrabold'),
    fontSize: 21,
    color: cloudColors.navy,
  },
  notifCountPill: {
    backgroundColor: cloudColors.peachTint,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  notifCountPillText: {
    ...cloudFont('bold'),
    fontSize: 13,
    color: '#C2632B',
  },
  notifHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  markReadBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(124,121,230,0.14)',
    justifyContent: 'center',
  },
  markReadBtnText: {
    ...cloudFont('bold'),
    fontSize: 13,
    color: cloudColors.indigoBottom,
  },
  closeNotifBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.small,
  },
  notifScrollList: {
    flexGrow: 0,
  },
  emptyNotifBox: {
    alignItems: 'center',
    paddingVertical: 30,
    gap: 12,
  },
  emptyNotifEmoji: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyNotifText: {
    ...cloudFont('semibold'),
    fontSize: 15,
    color: cloudColors.grey,
    textAlign: 'center',
  },
  notifItemCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    marginBottom: 10,
  },
  notifItemCardUnread: {
    backgroundColor: '#FFFFFF',
    ...cloudShadow.chip,
  },
  notifIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: cloudColors.lav,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifContentCol: {
    flex: 1,
    gap: 3,
  },
  notifItemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  notifItemTitle: {
    ...cloudFont('semibold'),
    flex: 1,
    fontSize: 16,
    color: cloudColors.navy,
  },
  notifItemTitleBold: {
    ...cloudFont('extrabold'),
  },
  notifUnreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: cloudColors.peach,
  },
  notifItemBody: {
    ...cloudFont('medium'),
    fontSize: 14,
    lineHeight: 20,
    color: cloudColors.grey,
  },
  notifItemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  notifTimeText: {
    ...cloudFont('semibold'),
    fontSize: 13,
    color: cloudColors.hint,
  },
  notifAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  notifActionText: {
    ...cloudFont('bold'),
    fontSize: 13,
    color: cloudColors.indigoBottom,
  },
});
