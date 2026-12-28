import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Image,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../src/theme/colors';
import { spacing, radii, shadows } from '../src/theme/spacing';
import { Header } from '../src/components/Header';
import { kidRadii, kidPalette, kidTones, clayShadow } from '../src/theme/kidTheme';
import { KidModal } from '../src/components/fun';
import { ClayButton } from '../src/components/clay';
import { useApp } from '../src/context/AppContext';
import { backendService } from '../src/services/backendService';
import { storageService } from '../src/services/storageService';
import { soundEffects } from '../src/services/soundEffects';
import { audioService } from '../src/services/audioService';
import { formatNumberDigits } from '../src/utils/languageData';
import { resolveChildName } from '../src/utils/childName';
import { formatChildName } from '../src/utils/nameTransliterator';
import { BottomNav } from '../src/components/BottomNav';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { AgeGroup } from '../src/types';
import { KidsDatePickerModal } from '../src/components/common/KidsDatePickerModal';
import { AVATAR_3D_BOY, AVATAR_3D_GIRL, MAGIC_UI_ART } from '../src/utils/imageHelper';
import { resolveOfflineMediaSource } from '../src/utils/remoteAssets';
import { is3DAvatar, get3DAvatarSource, getAvatarAccessory3DSource } from '../src/utils/avatarHelper';
import { Remote3DImage } from '../src/components/common/Remote3DImage';
import { GoldCoinIcon, CoinLabel } from '../src/components/common/GoldCoinIcon';
import * as Art from '../src/components/art3d/Art3D';
import { Glyph } from '../src/components/fun/KidIcons';
import { webStyle } from '../src/utils/webStyle';

interface AvatarOption {
  id: string;
  type: 'character' | 'hat' | 'accessory';
  nameGu: string;
  nameHi: string;
  nameEn: string;
  emoji: string;
  cost: number;
}

const CHARACTERS: AvatarOption[] = [
  { id: 'char-boy-3d', type: 'character', nameGu: 'સુપર બોય (૩D)', nameHi: 'सुपर बॉय (3D)', nameEn: 'Super Boy (3D)', emoji: 'avatar_3d_boy', cost: 0 },
  { id: 'char-girl', type: 'character', nameGu: 'વન્ડર ગર્લ', nameHi: 'वंडर गर्ल', nameEn: 'Wonder Girl', emoji: '👧', cost: 0 },
  { id: 'char-lion', type: 'character', nameGu: 'સિંહ (શેરુ)', nameHi: 'शेर (शेरू)', nameEn: 'Sheru the Lion', emoji: '🦁', cost: 0 },
  { id: 'char-bunny', type: 'character', nameGu: 'સસલું (બન્ની)', nameHi: 'खरगोश (बन्नी)', nameEn: 'Bunny the Rabbit', emoji: '🐰', cost: 0 },
  { id: 'char-puppy', type: 'character', nameGu: 'ગલૂડિયું (ટોમી)', nameHi: 'पिल्ला (टॉमी)', nameEn: 'Tommy the Puppy', emoji: '🐶', cost: 15 },
  { id: 'char-tiger', type: 'character', nameGu: 'વાઘ (ટાઇગર)', nameHi: 'बाघ (टाइगर)', nameEn: 'Tiger Champion', emoji: '🐯', cost: 25 },
  { id: 'char-monkey', type: 'character', nameGu: 'વાંદરો (ચીંટુ)', nameHi: 'बंदर (चींटू)', nameEn: 'Chintu the Monkey', emoji: '🐵', cost: 20 },
  { id: 'char-elephant', type: 'character', nameGu: 'હાથી (ગજ્જુ)', nameHi: 'हाथी (गज्जू)', nameEn: 'Gajju the Elephant', emoji: '🐘', cost: 30 },
  { id: 'char-bear', type: 'character', nameGu: 'રીંછ (ભાલુ)', nameHi: 'भालू (गोलू)', nameEn: 'Bear Pal', emoji: '🐻', cost: 35 },
  { id: 'char-peacock', type: 'character', nameGu: 'મોર (મયૂર)', nameHi: 'मोर (मयूर)', nameEn: 'Mayur the Peacock', emoji: '🦚', cost: 40 },
  { id: 'char-chick', type: 'character', nameGu: 'નાનું બચ્ચું (ચિક)', nameHi: 'चूज़ा (चीकू)', nameEn: 'Chiku the Chick', emoji: '🐥', cost: 15 },
  { id: 'char-koala', type: 'character', nameGu: 'ક્યૂટ કોઆલા', nameHi: 'प्यारा कोआला', nameEn: 'Cuddly Koala', emoji: '🐨', cost: 25 },
  { id: 'char-unicorn', type: 'character', nameGu: 'જાદુઈ યુનિકોર્ન', nameHi: 'जादुई यूनिकॉर्न', nameEn: 'Sparkle Unicorn', emoji: '🦄', cost: 45 },
  { id: 'char-dolphin', type: 'character', nameGu: 'ડોલ્ફિન ફ્લિપી', nameHi: 'डॉल्फ़िन फ़्लिप्पी', nameEn: 'Flippy Dolphin', emoji: '🐬', cost: 35 },
];

const HATS: AvatarOption[] = [
  { id: 'hat-none', type: 'hat', nameGu: 'કાંઈ નહીં', nameHi: 'कुछ नहीं', nameEn: 'No Hat', emoji: '❌', cost: 0 },
  { id: 'hat-crown', type: 'hat', nameGu: 'સોનાનો તાજ', nameHi: 'सोने का मुकुट', nameEn: 'Golden Crown', emoji: '👑', cost: 0 },
  { id: 'hat-party', type: 'hat', nameGu: 'પાર્ટી કેપ', nameHi: 'पार्टी कैप', nameEn: 'Party Cone', emoji: '🥳', cost: 10 },
  { id: 'hat-cap', type: 'hat', nameGu: 'સ્કૂલ કેપ', nameHi: 'स्कूल कैप', nameEn: 'Graduation Cap', emoji: '🎓', cost: 20 },
  { id: 'hat-cowboy', type: 'hat', nameGu: 'કાઉબોય હેટ', nameHi: 'काउबॉय हैट', nameEn: 'Cowboy Hat', emoji: '🤠', cost: 30 },
  { id: 'hat-bow', type: 'hat', nameGu: 'ક્યૂટ બો', nameHi: 'प्यारा बो', nameEn: 'Cute Pink Bow', emoji: '🎀', cost: 15 },
];

const ACCESSORIES: AvatarOption[] = [
  { id: 'acc-none', type: 'accessory', nameGu: 'કાંઈ નહીં', nameHi: 'कुछ नहीं', nameEn: 'No Item', emoji: '❌', cost: 0 },
  { id: 'acc-bag', type: 'accessory', nameGu: 'સ્કૂલ બેગ', nameHi: 'स्कूल बैग', nameEn: 'School Backpack', emoji: '🎒', cost: 0 },
  { id: 'acc-glasses', type: 'accessory', nameGu: 'કૂલ ચશ્મા', nameHi: 'कूल चश्मा', nameEn: 'Cool Sunglasses', emoji: '🕶️', cost: 25 },
  { id: 'acc-cape', type: 'accessory', nameGu: 'સુપરહીરો કેપ', nameHi: 'सुपरहीरो केप', nameEn: 'Superhero Cape', emoji: '🦸', cost: 40 },
  { id: 'acc-medal', type: 'accessory', nameGu: 'ગોલ્ડ મેડલ', nameHi: 'गोल्ड मेडल', nameEn: 'Champion Medal', emoji: '🏅', cost: 35 },
  { id: 'acc-wand', type: 'accessory', nameGu: 'જાદુઈ લાકડી', nameHi: 'जादुई छड़ी', nameEn: 'Magic Star Wand', emoji: '✨', cost: 30 },
];

const THEME_COLORS = [
  { id: 'blue', color: '#38BDF8', label: 'Sky' },
  { id: 'purple', color: '#A855F7', label: 'Magic' },
  { id: 'green', color: '#22C55E', label: 'Meadow' },
  { id: 'yellow', color: '#EAB308', label: 'Sunny' },
  { id: 'pink', color: '#EC4899', label: 'Candy' },
];

const NAME_SUGGESTIONS = ['Aarav', 'Pari', 'Kabir', 'Ananya', 'Rhea', 'Super Star', 'Little Hero', 'Champion'];

function calculateAgeFromDob(dobStr?: string): number | null {
  if (!dobStr) return null;
  const clean = dobStr.trim();
  const parts = clean.includes('/') ? clean.split('/') : clean.includes('-') ? clean.split('-') : [];
  if (parts.length !== 3) return null;
  let d = 0, m = 0, y = 0;
  if (parts[0].length === 4) {
    y = parseInt(parts[0], 10);
    m = parseInt(parts[1], 10);
    d = parseInt(parts[2], 10);
  } else {
    d = parseInt(parts[0], 10);
    m = parseInt(parts[1], 10);
    y = parseInt(parts[2], 10);
  }
  if (!d || !m || !y || isNaN(d) || isNaN(m) || isNaN(y)) return null;
  const birth = new Date(y, m - 1, d);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 && age < 100 ? age : null;
}

export default function AvatarScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const itemCardWidth: `${number}%` =
    width >= 900 ? '23.8%' : width >= 640 ? '31.8%' : width < 310 ? '100%' : '48.2%';

  const { progress, updateProgress, spendCoins, speak, language, ageGroup, setAgeGroup, activeProfileId } = useApp();

  const firstName = progress.firstName || '';
  const lastName = progress.lastName || '';
  let rawFullName = resolveChildName(progress);
  if (!progress.hasCompletedFirstTimeName && ['aa', 'bb'].includes(rawFullName.trim().toLowerCase())) {
    rawFullName = '';
  }
  const fullName = formatChildName(rawFullName, language) || (language === 'gu' ? 'નાનો તારો' : language === 'hi' ? 'छोटा तारा' : 'Little Star');
  const childName = fullName;
  const dob = progress.dob || '';
  const childAge = calculateAgeFromDob(dob);

  const favColor = progress.favoriteColor || '#0284C7';
  const currentAvatar = progress.currentAvatar || { character: '🦁', hat: '👑', accessory: '🎒' };
  const unlockedItems = progress.unlockedAvatarItems || ['char-boy-3d', 'char-girl', 'char-lion', 'char-bunny', 'hat-none', 'hat-crown', 'acc-none', 'acc-bag'];

  const [activeTab, setActiveTab] = useState<'character' | 'hat' | 'accessory'>('character');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [tempFirstName, setTempFirstName] = useState(() => formatChildName(firstName, language));
  const [tempLastName, setTempLastName] = useState(() => formatChildName(lastName, language));
  const [tempDob, setTempDob] = useState(dob);
  const isPurchasingRef = useRef(false);
  const reopenEditAfterDateRef = useRef(false);

  // Silence all audio immediately when this screen loses focus or user navigates to another page
  useFocusEffect(
    useCallback(() => {
      return () => {
        audioService.stop();
        soundEffects.stopAnimalSound();
      };
    }, [])
  );

  const getItemName = (item: AvatarOption) => {
    if (language === 'gu') return item.nameGu;
    if (language === 'hi') return item.nameHi;
    return item.nameEn;
  };

  const handleOpenEditModal = () => {
    soundEffects.playBubblePop();
    setTempFirstName(progress.firstName || '');
    setTempLastName(progress.lastName || '');
    setTempDob(progress.dob || '');
    setIsEditModalOpen(true);
  };

  const handleSaveProfile = async () => {
    const fName = tempFirstName.trim();
    const lName = tempLastName.trim();
    const full = [fName, lName].filter(Boolean).join(' ') || fName || progress.childName || (language === 'gu' ? 'લિટલ ચેમ્પિયન' : language === 'hi' ? 'छोटा चैंपियन' : 'Little Champion');
    const cleanDob = tempDob.trim();

    soundEffects.playTadaaa();
    await updateProgress({
      firstName: fName,
      lastName: lName,
      childName: full,
      dob: cleanDob,
    });
    if (activeProfileId) {
      const pId = typeof activeProfileId === 'number' ? activeProfileId : parseInt(String(activeProfileId), 10) || 1;
      backendService.updateProfileNickname(pId, full).catch(() => {});
    }
    setIsEditModalOpen(false);

    if (language === 'gu') {
      speak(`અરે વાહ ${fName || full}! તમારી પ્રોફાઇલ સેવ થઈ ગઈ!`, 'gu');
    } else if (language === 'hi') {
      speak(`शाबाश ${fName || full}! आपकी प्रोफ़ाइल सेव हो गई!`, 'hi');
    } else {
      speak(`Awesome ${fName || full}! Your profile is updated!`, 'en');
    }
  };

  const handleSelectColor = async (colorHex: string) => {
    soundEffects.playBubblePop();
    await updateProgress({ favoriteColor: colorHex });
  };

  const equipItem = async (item: AvatarOption, unlockedOverride?: string[]) => {
    soundEffects.playBubblePop();
    const updatedAvatar = { ...currentAvatar };

    if (item.type === 'character') {
      updatedAvatar.character = item.emoji;
    } else if (item.type === 'hat') {
      updatedAvatar.hat = item.id === 'hat-none' ? '' : item.emoji;
    } else if (item.type === 'accessory') {
      updatedAvatar.accessory = item.id === 'acc-none' ? '' : item.emoji;
    }

    const finalUnlocked = unlockedOverride ?? unlockedItems;
    await updateProgress({ currentAvatar: updatedAvatar });
    const latestProgress = await storageService.getProgress();
    backendService
      .saveChildAvatar(
        activeProfileId,
        { ...latestProgress, currentAvatar: updatedAvatar, unlockedAvatarItems: finalUnlocked },
        updatedAvatar,
        finalUnlocked
      )
      .catch(() => {});

    const spokenName = getItemName(item);
    if (language === 'gu') {
      speak(`${spokenName} પસંદ કર્યું!`, 'gu');
    } else if (language === 'hi') {
      speak(`${spokenName} चुना गया!`, 'hi');
    } else {
      speak(`${spokenName} equipped!`, 'en');
    }
  };

  const buyItem = async (item: AvatarOption) => {
    if (unlockedItems.includes(item.id) || isPurchasingRef.current) return;
    if ((progress.coins || 0) < item.cost) {
      if (language === 'gu') {
        speak('સિક્કા ખૂટે છે! નવી રમતો રમીને સિક્કા કમાઓ!', 'gu');
      } else if (language === 'hi') {
        speak('सिक्के कम हैं! खेल खेलकर सिक्के कमाएं!', 'hi');
      } else {
        speak('Not enough coins! Play fun games to earn more coins!', 'en');
      }
      return;
    }

    isPurchasingRef.current = true;
    try {
      const newUnlocked = Array.from(new Set([...unlockedItems, item.id]));
      const ok = await spendCoins(item.cost, (current) => ({
        unlockedAvatarItems: Array.from(new Set([...(current.unlockedAvatarItems || []), item.id])),
      }));
      if (ok) {
        soundEffects.playTadaaa();
        await equipItem(item, newUnlocked);

        const spokenName = getItemName(item);
        if (language === 'gu') {
          speak(`અરે વાહ! ${spokenName} ખરીદી લીધું!`, 'gu');
        } else if (language === 'hi') {
          speak(`अरे वाह! ${spokenName} खरीद लिया!`, 'hi');
        } else {
          speak(`Awesome! You unlocked ${spokenName}!`, 'en');
        }
      }
    } finally {
      isPurchasingRef.current = false;
    }
  };

  const getActiveList = () => {
    switch (activeTab) {
      case 'character':
        return CHARACTERS;
      case 'hat':
        return HATS;
      case 'accessory':
        return ACCESSORIES;
    }
  };

  const standardBadgeLabel =
    ageGroup === '2-4'
      ? (language === 'gu' ? '૨-૪ વર્ષ (નર્સરી)' : language === 'hi' ? '२-४ वर्ष (नर्सरी)' : '2-4 Yrs Nursery')
      : ageGroup === '4-6'
        ? (language === 'gu' ? '૪-૬ વર્ષ (વર્ગ ૧-૨)' : language === 'hi' ? '४-६ वर्ष (कक्षा १-२)' : '4-6 Yrs Class 1-2')
        : (language === 'gu' ? '૬-૮ વર્ષ (વર્ગ ૩-૫)' : language === 'hi' ? '६-८ वर्ष (कक्षा ३-५)' : '6-8 Yrs Class 3-5');

  const greetingSpeech =
    language === 'gu'
      ? `નમસ્તે ${childName}! આજે શું નવું શીખીશું?`
      : language === 'hi'
        ? `नमस्ते ${childName}! आज क्या नया खेलेंगे?`
        : `Hi ${childName}! You look super awesome today!`;

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="avatarBgGrad" />
      <Header
        title={language === 'gu' ? 'અવતાર સ્ટુડિયો' : language === 'hi' ? 'अवतार स्टूडियो' : 'Avatar Studio'}
        showBack={true}
        backHref="/home"
      />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* 1. EDITABLE KID IDENTITY CARD WITH 3D BORDER */}
        <View style={[styles.profileCard, { borderColor: favColor, borderBottomColor: favColor }, shadows.card]}>
          <View style={styles.profileCardHeader}>
            <View style={styles.profileBadgePill}>
              <Text style={styles.profileBadgePillText}>{standardBadgeLabel}</Text>
            </View>

            <TouchableOpacity
              style={[styles.editProfileBtn, shadows.soft]}
              onPress={handleOpenEditModal}
              activeOpacity={0.85}
            >
              <Text style={styles.editProfileBtnText}>
                {language === 'gu' ? 'પ્રોફાઇલ એડિટ કરો' : language === 'hi' ? 'प्रोफ़ाइल एडिट करें' : 'Edit Profile'}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.childNameTitle} numberOfLines={1}>{fullName}</Text>
          <Text style={styles.childNameSub}>
            {language === 'gu' ? 'સુપર સ્ટાર શીખનાર' : language === 'hi' ? 'सुपर स्टार विद्यार्थी' : 'Super Star Learning Explorer'}
          </Text>

          {/* Date of Birth (DOB) & Age Badge - Tapping opens visual Date Picker directly */}
          <TouchableOpacity
            style={[styles.dobPillRow, shadows.soft]}
            onPress={() => {
              soundEffects.playBubblePop();
              setIsDatePickerOpen(true);
            }}
            activeOpacity={0.85}
          >
            <Art.GiftArt size={23} />
            <View style={styles.dobPillTextCol}>
              {dob ? (
                <Text style={styles.dobPillTitle}>
                  {language === 'gu' ? 'જન્મ તારીખ: ' : language === 'hi' ? 'जन्म तिथि: ' : 'Birthday: '}
                  <Text style={styles.dobPillHighlight}>{formatNumberDigits(dob, language)}</Text>
                  {childAge !== null ? (
                    language === 'gu'
                      ? ` • ${formatNumberDigits(childAge, language)} વર્ષ`
                      : language === 'hi'
                        ? ` • ${formatNumberDigits(childAge, language)} वर्ष`
                        : ` • ${childAge} Yrs Old`
                  ) : ''}
                </Text>
              ) : (
                <Text style={styles.dobPillPlaceholder}>
                  {language === 'gu' ? 'જન્મ તારીખ પસંદ કરો' : language === 'hi' ? 'जन्म तिथि चुनें' : 'Select Date of Birth'}
                </Text>
              )}
            </View>
            <Art.CalendarArt size={18} />
          </TouchableOpacity>

          {/* Favorite Theme Color Dots */}
          <View style={styles.colorPickerRow}>
            <Text style={styles.colorPickerLabel}>
              {language === 'gu' ? 'મનગમતો રંગ:' : language === 'hi' ? 'पसंदीदा रंग:' : 'Favorite Theme:'}
            </Text>
            <View style={styles.colorDotsContainer}>
              {THEME_COLORS.map((c) => {
                const isSelected = favColor === c.color;
                return (
                  <TouchableOpacity hitSlop={{ top: 11, bottom: 11, left: 5, right: 5 }}
                    key={c.id}
                    style={[
                      styles.colorDot,
                      { backgroundColor: c.color },
                      isSelected && styles.colorDotSelected,
                    ]}
                    onPress={() => handleSelectColor(c.color)}
                    activeOpacity={0.8}
                  >
                    {isSelected && <Glyph name="check" size={14} color={'#FFFFFF'} strokeWidth={3} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        {/* 2. 3D CARTOON AVATAR HERO STAGE */}
        <View style={[styles.avatarStage, shadows.card]}>
          {/* Top Bar: Centered Studio Badge */}
          <View style={styles.stageHeaderRow}>
            <View style={styles.stageHeaderPill}>
              <Glyph name="sparkle" size={13} color="#7C3AED" strokeWidth={2.8} />
              <Text style={styles.stageHeaderPillText}>
                {language === 'gu' ? 'સાથીદાર સ્ટુડિયો' : language === 'hi' ? 'साथीदार स्टूडियो' : 'Buddy Studio'}
              </Text>
            </View>
          </View>

          {/* Interactive Speech Bubble with down-pointing tail */}
          <TouchableOpacity
            style={[styles.speechBubble, shadows.soft]}
            onPress={() => speak(greetingSpeech)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={greetingSpeech}
          >
            <View style={styles.speechBubbleContent}>
              <Text style={styles.speechBubbleText}>{greetingSpeech}</Text>
              <View style={styles.speechBubbleSoundBadge}>
                <Glyph name="volume" size={13} color="#0284C7" strokeWidth={2.8} />
              </View>
            </View>
            <View style={styles.speechBubbleTail} />
          </TouchableOpacity>

          {/* 3D Character Podium with Glowing Halo */}
          <TouchableOpacity
            style={styles.avatarFigure}
            onPress={() => {
              soundEffects.playTadaaa();
              speak(greetingSpeech);
            }}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel={language === 'gu' ? 'સાથીદાર' : language === 'hi' ? 'साथीदार' : 'Learning Companion'}
          >
            {/* Luminous Sunshine Halo Ring */}
            <View style={styles.pedestalHalo}>
              {/* Crisp Vector Sparkle Accents */}
              <View style={styles.haloSparkleTL} pointerEvents="none">
                <Glyph name="sparkle" size={16} color="#F59E0B" strokeWidth={2.5} />
              </View>
              <View style={styles.haloSparkleTR} pointerEvents="none">
                <Art.StarArt size={18} />
              </View>
              <View style={styles.haloSparkleBL} pointerEvents="none">
                <Glyph name="sparkle" size={14} color="#38BDF8" strokeWidth={2.5} />
              </View>

              {/* 3D Golden Podium Ring */}
              <View style={styles.avatarCirclePedestal}>
                {/* Sky Backdrop Inside Pedestal */}
                <View style={styles.pedestalSkyBackdrop}>
                  {(() => {
                    const avatarSrc = get3DAvatarSource(currentAvatar.character);
                    if (avatarSrc) {
                      return (
                        <Remote3DImage
                          source={avatarSrc}
                          style={styles.char3DImage}
                          contentFit="contain"
                          fallback={<Text style={styles.charEmoji}>{currentAvatar.character}</Text>}
                        />
                      );
                    }
                    return <Text style={styles.charEmoji}>{currentAvatar.character}</Text>;
                  })()}
                </View>

                {/* 3D Royal Golden Crown or Hat */}
                {currentAvatar.hat && currentAvatar.hat !== '❌' ? (() => {
                  const hatSrc = getAvatarAccessory3DSource(currentAvatar.hat);
                  return (
                    <View style={styles.hatContainer} pointerEvents="none">
                      {hatSrc ? (
                        <Remote3DImage
                          source={hatSrc}
                          style={styles.crown3DArt}
                          contentFit="contain"
                          fallback={<Text style={styles.hatEmoji}>{currentAvatar.hat}</Text>}
                        />
                      ) : (
                        <Text style={styles.hatEmoji}>{currentAvatar.hat}</Text>
                      )}
                    </View>
                  );
                })() : null}

                {/* 3D Accessory Cameo Badge */}
                {currentAvatar.accessory && currentAvatar.accessory !== '❌' ? (() => {
                  const accSrc = getAvatarAccessory3DSource(currentAvatar.accessory);
                  return (
                    <View style={styles.accContainer} pointerEvents="none">
                      {accSrc ? (
                        <Remote3DImage
                          source={accSrc}
                          style={styles.acc3DThumb}
                          contentFit="contain"
                          fallback={<Text style={styles.accEmoji}>{currentAvatar.accessory}</Text>}
                        />
                      ) : (
                        <Text style={styles.accEmoji}>{currentAvatar.accessory}</Text>
                      )}
                    </View>
                  );
                })() : null}
              </View>
            </View>
          </TouchableOpacity>

          <Text style={styles.stageTitle}>
            {language === 'gu' ? 'તમારો ક્યૂટ સાથીદાર' : language === 'hi' ? 'आपका प्यारा साथीदार' : 'Your Cute Learning Companion'}
          </Text>

          <View style={styles.stageHintPill}>
            <Glyph name="volume" size={12} color="#0284C7" strokeWidth={2.6} />
            <Text style={styles.stageHint}>
              {language === 'gu' ? 'અવાજ સાંભળવા સાથી પર ટચ કરો!' : language === 'hi' ? 'आवाज़ सुनने के लिए साथी पर टैप करें!' : 'Tap buddy to hear friendly greeting!'}
            </Text>
          </View>
        </View>

        {/* 3. 4 BIG 3D METRIC ACHIEVEMENTS BLOCKS */}
        <View style={styles.statsGrid}>
          <View style={[styles.statBox, styles.statBoxStars]}>
            <View style={styles.statIconWrap}>
              <Art.StarArt size={30} />
            </View>
            <Text style={[styles.statNumber, { color: '#B45309' }]}>
              {formatNumberDigits(progress.stars || 0, language)}
            </Text>
            <Text style={styles.statLabel}>
              {language === 'gu' ? 'કુલ તારા' : language === 'hi' ? 'कुल सितारे' : 'Stars'}
            </Text>
          </View>

          <View style={[styles.statBox, styles.statBoxCoins]}>
            <View style={styles.statIconWrap}>
              <GoldCoinIcon size={30} />
            </View>
            <Text style={[styles.statNumber, { color: '#B45309' }]}>
              {formatNumberDigits(progress.coins || 0, language)}
            </Text>
            <Text style={styles.statLabel}>
              {language === 'gu' ? 'સોનાના સિક્કા' : language === 'hi' ? 'सोने के सिक्के' : 'Coins'}
            </Text>
          </View>

          <View style={[styles.statBox, styles.statBoxLevel]}>
            <View style={styles.statIconWrap}>
              <Art.TreasureMapArt size={30} />
            </View>
            <Text style={[styles.statNumber, { color: '#047857' }]}>
              {formatNumberDigits(progress.adventureLevel || 1, language)}
            </Text>
            <Text style={styles.statLabel}>
              {language === 'gu' ? 'લેવલ પાર' : language === 'hi' ? 'स्तर पार' : 'Level'}
            </Text>
          </View>

          <View style={[styles.statBox, styles.statBoxLessons]}>
            <View style={styles.statIconWrap}>
              <Art.BookArt size={30} />
            </View>
            <Text style={[styles.statNumber, { color: '#9D174D' }]}>
              {formatNumberDigits(progress.completedLessons?.length || 0, language)}
            </Text>
            <Text style={styles.statLabel}>
              {language === 'gu' ? 'પાઠ પૂરા' : language === 'hi' ? 'पाठ पूर्ण' : 'Lessons'}
            </Text>
          </View>
        </View>

        {/* 4. DRESS-UP CLOSET TABS */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionHeading}>
            {language === 'gu' ? 'અવતાર કપડાં & એસેસરીઝ' : language === 'hi' ? 'अवतार पोशाक और सामान' : 'Avatar Closet & Shop'}
          </Text>
        </View>

        <View style={styles.tabsRow}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'character' && styles.tabBtnActive]}
            onPress={() => {
              setActiveTab('character');
              soundEffects.playBubblePop();
            }}
          >
            <Text style={[styles.tabBtnText, activeTab === 'character' && styles.tabBtnTextActive]}>
              {language === 'gu' ? 'પાત્ર' : language === 'hi' ? 'पात्र' : 'Characters'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'hat' && styles.tabBtnActive]}
            onPress={() => {
              setActiveTab('hat');
              soundEffects.playBubblePop();
            }}
          >
            <Text style={[styles.tabBtnText, activeTab === 'hat' && styles.tabBtnTextActive]}>
              {language === 'gu' ? 'ટોપીઓ' : language === 'hi' ? 'टोपियां' : 'Hats'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'accessory' && styles.tabBtnActive]}
            onPress={() => {
              setActiveTab('accessory');
              soundEffects.playBubblePop();
            }}
          >
            <Text style={[styles.tabBtnText, activeTab === 'accessory' && styles.tabBtnTextActive]}>
              {language === 'gu' ? 'સામાન' : language === 'hi' ? 'सामान' : 'Items'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Items Grid */}
        <View style={styles.itemsGrid}>
          {getActiveList().map((item) => {
            const isUnlocked = unlockedItems.includes(item.id) || item.cost === 0;
            const isEquipped =
              (item.type === 'character' &&
                (currentAvatar.character === item.emoji ||
                  (item.emoji === 'avatar_3d_boy' &&
                    is3DAvatar(currentAvatar.character) &&
                    currentAvatar.character !== '👧' &&
                    currentAvatar.character?.toLowerCase() !== 'avatar_3d_girl'))) ||
              (item.type === 'hat' && (item.id === 'hat-none' ? (!currentAvatar.hat || currentAvatar.hat === '❌') : currentAvatar.hat === item.emoji)) ||
              (item.type === 'accessory' && (item.id === 'acc-none' ? (!currentAvatar.accessory || currentAvatar.accessory === '❌') : currentAvatar.accessory === item.emoji));

            return (
              <View
                key={item.id}
                style={[
                  styles.itemCard,
                  { width: itemCardWidth },
                  isEquipped && styles.itemCardEquipped,
                  shadows.soft,
                ]}
              >
                {item.type === 'character' ? (
                  (() => {
                    const avatarSrc = get3DAvatarSource(item.emoji);
                    if (avatarSrc) {
                      return (
                        <Remote3DImage
                          source={avatarSrc}
                          style={styles.closet3DThumb}
                          contentFit="contain"
                          fallback={<Text style={styles.itemEmoji}>{item.emoji}</Text>}
                        />
                      );
                    }
                    return <Text style={styles.itemEmoji}>{item.emoji}</Text>;
                  })()
                ) : (
                  (() => {
                    const item3DSrc = getAvatarAccessory3DSource(item.emoji);
                    if (item3DSrc) {
                      return (
                        <Remote3DImage
                          source={item3DSrc}
                          style={styles.closet3DThumb}
                          contentFit="contain"
                          fallback={<Text style={styles.itemEmoji}>{item.emoji}</Text>}
                        />
                      );
                    }
                    return <Text style={styles.itemEmoji}>{item.emoji}</Text>;
                  })()
                )}
                <Text style={styles.itemName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>{getItemName(item)}</Text>

                {isEquipped ? (
                  <View style={styles.equippedBadge}>
                    <Text style={styles.equippedText}>
                      {language === 'gu' ? 'પહેરેલું છે' : language === 'hi' ? 'पहना हुआ' : 'Equipped'}
                    </Text>
                  </View>
                ) : isUnlocked ? (
                  <TouchableOpacity
                    style={styles.equipBtn}
                    onPress={() => equipItem(item)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.equipBtnText}>
                      {language === 'gu' ? 'પહેરો' : language === 'hi' ? 'पहनें' : 'Wear'}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.buyBtn}
                    onPress={() => buyItem(item)}
                    activeOpacity={0.8}
                  >
                    <CoinLabel align="center" size={16} textStyle={styles.buyBtnText}>
                      {formatNumberDigits(item.cost, language)} {language === 'gu' ? 'ખરીદો' : language === 'hi' ? 'खरीदें' : 'Get'}
                    </CoinLabel>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>

        {/* 5. QUICK REWARD ACTIONS */}
        <View style={styles.quickActionsContainer}>
          <TouchableOpacity
            style={[styles.actionCardBtn, { backgroundColor: '#FEF9C3', borderColor: '#FACC15', borderBottomColor: '#CA8A04' }]}
            onPress={() => {
              soundEffects.playLevelUp();
              router.push('/certificate');
            }}
            activeOpacity={0.85}
          >
            <Art.ScrollArt size={36} />
            <View style={styles.actionCardTextCol}>
              <Text style={styles.actionCardTitle}>
                {language === 'gu' ? 'ગોલ્ડ એવોર્ડ સર્ટિફિકેટ' : language === 'hi' ? 'स्वर्ण प्रमाण पत्र' : 'Gold Award Certificate'}
              </Text>
              <Text style={styles.actionCardSub}>
                {language === 'gu' ? 'બાળકના નામનું સર્ટિફિકેટ પ્રિન્ટ કરો' : language === 'hi' ? 'बच्चे के नाम से सर्टिफिकेट प्रिंट करें' : 'Printable gold completion certificate'}
              </Text>
            </View>
            <View style={styles.actionCardArrow}>
              <Glyph name="next" size={18} color="#A16207" strokeWidth={2.8} />
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* EDIT PROFILE (NAME & DOB) MODAL */}
      <KidModal
        visible={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        emblem="✏️"
        tone="lavender"
        title={language === 'gu' ? 'પ્રોફાઇલ એડિટ કરો' : language === 'hi' ? 'प्रोफ़ाइल एडिट करें' : 'Edit Profile'}
        subtitle={language === 'gu' ? 'નામ અને જન્મ તારીખ બદલો' : language === 'hi' ? 'नाम और जन्म तिथि बदलें' : 'Update name and date of birth'}
        maxWidth={460}
      >
        <View style={{ width: '100%' }}>
          {/* Field 1: First Name */}
          <View style={styles.modalFieldGroup}>
            <Text style={styles.modalInputLabel}>
              {language === 'gu' ? '૧. પહેલું નામ:' : language === 'hi' ? '१. पहला नाम:' : '1. First Name:'}
            </Text>
            <TextInput
              style={styles.nameTextInput}
              value={tempFirstName}
              onChangeText={setTempFirstName}
              placeholder={language === 'gu' ? 'દા.ત. આરવ / Aarav' : language === 'hi' ? 'उदा. आरव / Aarav' : 'e.g. Aarav'}
              placeholderTextColor="#7C77A8"
              maxLength={24}
            />
          </View>

          {/* Field 2: Last Name */}
          <View style={styles.modalFieldGroup}>
            <Text style={styles.modalInputLabel}>
              {language === 'gu' ? '૨. અટક / ઉપનામ:' : language === 'hi' ? '२. उपनाम:' : '2. Last Name:'}
            </Text>
            <TextInput
              style={styles.nameTextInput}
              value={tempLastName}
              onChangeText={setTempLastName}
              placeholder={language === 'gu' ? 'દા.ત. પટેલ / Patel' : language === 'hi' ? 'उदा. पटेल / Patel' : 'e.g. Patel'}
              placeholderTextColor="#7C77A8"
              maxLength={24}
            />
          </View>

          {/* Field 3: Date of Birth (DOB) via Interactive Date Picker */}
          <View style={styles.modalFieldGroup}>
            <Text style={styles.modalInputLabel}>
              {language === 'gu'
                ? '૩. જન્મ તારીખ:'
                : language === 'hi'
                  ? '३. जन्म तिथि:'
                  : '3. Date of Birth:'}
            </Text>
            <TouchableOpacity
              style={styles.dobPickerButton}
              onPress={() => {
                soundEffects.playBubblePop();
                // Avoid stacking two simultaneous <Modal> instances on iOS/Web.
                reopenEditAfterDateRef.current = isEditModalOpen;
                if (isEditModalOpen) setIsEditModalOpen(false);
                setIsDatePickerOpen(true);
              }}
              activeOpacity={0.85}
            >
              <View style={{ marginRight: 10 }}><Art.CalendarArt size={29} /></View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.dobPickerButtonText, !tempDob && styles.dobPickerButtonPlaceholder]}>
                  {tempDob
                    ? formatNumberDigits(tempDob, language)
                    : language === 'gu'
                      ? 'તારીખ પસંદ કરવા ટચ કરો'
                      : language === 'hi'
                        ? 'तारीख चुनने के लिए टैप करें'
                        : 'Tap to select birthday (Date Picker)'}
                </Text>
                {calculateAgeFromDob(tempDob) !== null && (
                  <Text style={styles.dobPickerAgeBadge}>
                    {formatNumberDigits(calculateAgeFromDob(tempDob)!, language)}{' '}
                    {language === 'gu' ? 'વર્ષ' : language === 'hi' ? 'वर्ष' : 'Years Old'}
                  </Text>
                )}
              </View>
              <View style={styles.dobPickerActionPill}>
                <Text style={styles.dobPickerActionText}>
                  {language === 'gu' ? 'પસંદ કરો' : language === 'hi' ? 'चुनें' : 'Pick'}
                </Text>
              </View>
            </TouchableOpacity>
            <Text style={styles.dobHelperText}>
              {language === 'gu'
                ? 'કેલેન્ડરમાંથી સરળતાથી તારીખ અને ઉંમર પસંદ કરો'
                : language === 'hi'
                  ? 'कैलेंडर से आसानी से तिथि और आयु चुनें'
                  : 'Easily select day, month, and year with the visual Date Picker'}
            </Text>
          </View>

          {/* Quick Name Chips */}
          <Text style={styles.chipsTitle}>
            {language === 'gu' ? 'ઝડપી નામો:' : language === 'hi' ? 'त्वरित नाम सुझाव:' : 'Quick name ideas:'}
          </Text>
          <View style={styles.chipsRow}>
            {NAME_SUGGESTIONS.map((suggestion) => {
              const displaySuggestion = formatChildName(suggestion, language);
              return (
                <TouchableOpacity
                  key={suggestion}
                  style={styles.nameChip}
                  onPress={() => {
                    soundEffects.playBubblePop();
                    setTempFirstName(displaySuggestion);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.nameChipText}>{displaySuggestion}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Modal Buttons */}
        <View style={styles.funBtnRow}>
          <ClayButton
            tone="white"
            size="md"
            style={styles.funBtn}
            title={language === 'gu' ? 'રદ કરો' : language === 'hi' ? 'रद्द करें' : 'Cancel'}
            textStyle={{ color: kidPalette.inkSoft }}
            onPress={() => setIsEditModalOpen(false)}
          />
          <ClayButton
            tone="mint"
            size="md"
            style={[styles.funBtn, { flexGrow: 1.4 }]}
            title={`${language === 'gu' ? 'પ્રોફાઇલ સેવ કરો' : language === 'hi' ? 'प्रोफ़ाइल सहेजें' : 'Save Profile'}`}
            textStyle={{ color: kidTones.mint.onFill }}
            onPress={handleSaveProfile}
          />
        </View>
      </KidModal>

      {/* Birthday picker: fills the Edit Profile draft, or saves directly when opened from the 🎂 badge */}
      {isDatePickerOpen ? (
        <KidsDatePickerModal
          visible={isDatePickerOpen}
          initialDate={reopenEditAfterDateRef.current ? tempDob : progress.dob || ''}
          language={language}
          onClose={() => {
            setIsDatePickerOpen(false);
            if (reopenEditAfterDateRef.current) {
              reopenEditAfterDateRef.current = false;
              setIsEditModalOpen(true);
            }
          }}
          onConfirm={async (formattedDate) => {
            const shouldReopenEdit = reopenEditAfterDateRef.current;
            reopenEditAfterDateRef.current = false;
            setIsDatePickerOpen(false);
            if (shouldReopenEdit) {
              setTempDob(formattedDate);
              setIsEditModalOpen(true);
            } else {
              soundEffects.playTadaaa();
              await updateProgress({ dob: formattedDate });
            }
          }}
        />
      ) : null}

      {/* Persistent Bottom Nav */}
      <BottomNav activeTab="profile" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    padding: spacing.md,
    paddingBottom: 110,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },

  /* 1. EDITABLE PROFILE CARD */
  profileCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    marginBottom: spacing.md,
    borderBottomWidth: 5,
    // design system: clay
    borderRadius: kidRadii.card,
    borderWidth: 1.5,
    ...clayShadow(2),
    borderColor: kidPalette.border,
  },
  profileCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  profileBadgePill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
  },
  profileBadgePillText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#1E40AF',
  },
  editProfileBtn: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: '#FDE047',
  },
  editProfileBtnText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#92400E',
  },
  childNameTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#2B2757',
    marginBottom: 2,
  },
  childNameSub: {
    fontSize: 15,
    fontWeight: '700',
    color: '#5F5A8E',
    marginBottom: 8,
  },
  dobPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderWidth: 2,
    borderColor: '#BBF7D0',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
    gap: 8,
    borderBottomWidth: 4,
    borderBottomColor: '#6EF19C',
  },
  dobPillIcon: {
    fontSize: 18,
  },
  dobPillTextCol: {
    flex: 1,
  },
  dobPillTitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#166534',
  },
  dobPillHighlight: {
    fontWeight: '500',
    color: '#15803D',
  },
  dobPillPlaceholder: {
    fontSize: 15,
    fontWeight: '500',
    color: '#16A34A',
  },
  dobEditHint: {
    fontSize: 15,
  },

  colorPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1.5,
    borderTopColor: '#F3EDFA',
  },
  colorPickerLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#3D3870',
  },
  colorDotsContainer: {
    flexDirection: 'row',
    gap: 10,
  },
  colorDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    ...shadows.soft,
  },
  colorDotSelected: {
    borderColor: '#2B2757',
    borderWidth: 2.5,
    transform: [{ scale: 1.15 }],
  },
  colorCheckMark: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },

  /* 2. AVATAR STAGE */
  avatarStage: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 18,
    paddingBottom: 20,
    alignItems: 'center',
    marginBottom: spacing.md,
    borderWidth: 2.5,
    borderBottomWidth: 6,
    borderColor: '#FDE68A',
    borderBottomColor: '#F59E0B',
    position: 'relative',
    overflow: 'hidden',
  },
  stageHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    marginBottom: 12,
  },
  stageHeaderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F5F3FF',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: '#DDD6FE',
  },
  stageHeaderPillText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#6D28D9',
    letterSpacing: 0.3,
  },
  speechBubble: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#38BDF8',
    borderBottomWidth: 4,
    borderBottomColor: '#0284C7',
    marginBottom: 16,
    maxWidth: '96%',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speechBubbleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  speechBubbleText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0369A1',
    textAlign: 'center',
    lineHeight: 21,
  },
  speechBubbleSoundBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speechBubbleTail: {
    position: 'absolute',
    bottom: -8,
    alignSelf: 'center',
    width: 14,
    height: 14,
    backgroundColor: '#FFFFFF',
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#0284C7',
    transform: [{ rotate: '45deg' }],
  },
  avatarFigure: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    marginBottom: 10,
  },
  pedestalHalo: {
    width: 158,
    height: 158,
    borderRadius: 79,
    backgroundColor: 'rgba(254, 243, 199, 0.55)',
    borderWidth: 2.5,
    borderColor: 'rgba(251, 191, 36, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  haloSparkleTL: {
    position: 'absolute',
    top: 8,
    left: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 99,
    padding: 3,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  haloSparkleTR: {
    position: 'absolute',
    top: 6,
    right: 8,
  },
  haloSparkleBL: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 99,
    padding: 3,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  avatarCirclePedestal: {
    width: 136,
    height: 136,
    borderRadius: 68,
    backgroundColor: '#FFFFFF',
    borderWidth: 4,
    borderColor: '#FBBF24',
    borderBottomWidth: 7,
    borderBottomColor: '#D97706',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  pedestalSkyBackdrop: {
    width: 124,
    height: 124,
    borderRadius: 62,
    backgroundColor: '#E0F2FE',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 6,
    borderBottomColor: '#65C0FD',
  },
  charEmoji: {
    fontSize: 70,
    textAlign: 'center',
  },
  char3DImage: {
    width: 124,
    height: 124,
    borderRadius: 62,
  },
  closet3DThumb: {
    width: 46,
    height: 46,
    borderRadius: 23,
    marginBottom: 4,
  },
  hatContainer: {
    position: 'absolute',
    top: -22,
    alignSelf: 'center',
    zIndex: 15,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFBEB',
    borderWidth: 2.5,
    borderColor: '#FBBF24',
    borderBottomWidth: 4,
    borderBottomColor: '#D97706',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  crown3DArt: {
    width: 34,
    height: 30,
  },
  hatEmoji: {
    fontSize: 28,
    textAlign: 'center',
  },
  accContainer: {
    position: 'absolute',
    bottom: -2,
    right: -4,
    backgroundColor: '#FFFBEB',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#F59E0B',
    borderBottomWidth: 4,
    borderBottomColor: '#D97706',
    overflow: 'hidden',
    zIndex: 15,
  },
  acc3DThumb: {
    width: 28,
    height: 28,
  },
  accEmoji: {
    fontSize: 22,
    textAlign: 'center',
  },
  stageTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2B2757',
    marginTop: 2,
    letterSpacing: 0.2,
  },
  stageHintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F0F9FF',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    marginTop: 6,
  },
  stageHint: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0369A1',
  },

  /* 3. METRIC STATS BLOCKS */
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: spacing.md,
  },
  statBox: {
    flex: 1,
    borderRadius: 20,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderBottomWidth: 5,
  },
  statBoxStars: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
    borderBottomColor: '#D97706',
  },
  statBoxCoins: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FBBF24',
    borderBottomColor: '#B45309',
  },
  statBoxLevel: {
    backgroundColor: '#ECFDF5',
    borderColor: '#6EE7B7',
    borderBottomColor: '#059669',
  },
  statBoxLessons: {
    backgroundColor: '#FDF2F8',
    borderColor: '#F472B6',
    borderBottomColor: '#BE185D',
  },
  statIconWrap: {
    marginBottom: 3,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statNumber: {
    fontSize: 17,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5F5A8E',
    marginTop: 1,
  },

  /* 4. DRESS-UP TABS & GRID */
  sectionHeaderRow: {
    marginBottom: 8,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2B2757',
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: spacing.md,
  },
  tabBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#EFE7F8',
    // design system: clay
    minHeight: 52,
    borderRadius: kidRadii.pill,
    justifyContent: 'center',
    borderBottomWidth: 5,
    borderBottomColor: 'rgba(15, 23, 42, 0.22)',
  },
  tabBtnActive: {
    backgroundColor: '#5CC6FF',
    borderColor: '#8ED7FF',
    borderBottomColor: '#2D93D6',
  },
  tabBtnText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#5F5A8E',
  },
  tabBtnTextActive: {
    color: '#0B4A75',
  },
  itemsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: spacing.lg,
  },
  itemCard: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: '45%',
    minWidth: 120,
    backgroundColor: '#FFFFFF',
    padding: 12,
    alignItems: 'center',
    borderBottomWidth: 5,
    borderColor: '#EFE7F8',
    borderBottomColor: '#E3D8F1',
    // design system: clay
    borderRadius: kidRadii.card,
    borderWidth: 1.5,
    ...clayShadow(2),
  },
  itemCardEquipped: {
    borderColor: '#22C55E',
    borderBottomColor: '#16A34A',
    backgroundColor: '#F0FDF4',
  },
  itemEmoji: {
    fontSize: 40,
    marginVertical: 4,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2B2757',
    marginBottom: 8,
    textAlign: 'center',
  },
  equippedBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#86EFAC',
    width: '100%',
    alignItems: 'center',
    borderBottomWidth: 4,
    borderBottomColor: '#39E979',
  },
  equippedText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#166534',
  },
  equipBtn: {
    backgroundColor: '#7FD86C',
    paddingVertical: 6,
    width: '100%',
    alignItems: 'center',
    // design system: clay
    minHeight: 52,
    borderRadius: kidRadii.pill,
    justifyContent: 'center',
    borderBottomWidth: 5,
    borderBottomColor: '#46A835',
    borderTopWidth: 2,
    borderTopColor: '#A5E496',
  },
  equipBtnText: {
    color: '#1F5A14',
    fontWeight: '900',
    fontSize: 15,
  },
  buyBtn: {
    backgroundColor: '#EAB308',
    paddingVertical: 6,
    width: '100%',
    alignItems: 'center',
    // design system: clay
    minHeight: 52,
    borderRadius: kidRadii.pill,
    justifyContent: 'center',
    borderBottomWidth: 5,
    borderBottomColor: 'rgba(15, 23, 42, 0.22)',
  },
  buyBtnText: {
    color: '#FFFFFF',
    fontWeight: '500',
    fontSize: 13,
  },

  /* 5. QUICK ACTIONS */
  quickActionsContainer: {
    marginBottom: spacing.md,
  },
  actionCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 5,
    gap: 12,
    // design system: clay
    borderRadius: kidRadii.card,
    borderWidth: 1.5,
    ...clayShadow(2),
    borderColor: kidPalette.border,
  },
  actionCardIcon: {
    fontSize: 28,
  },
  actionCardTextCol: {
    flex: 1,
  },
  actionCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2B2757',
  },
  actionCardSub: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5F5A8E',
    marginTop: 1,
  },
  actionCardArrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* MODAL STYLES */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    maxWidth: 450,
    width: '100%',
    padding: spacing.lg,
    borderColor: '#EFE7F8',
    // design system: clay
    borderRadius: kidRadii.card,
    borderWidth: 1.5,
    ...clayShadow(2),
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  modalIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalIconText: {
    fontSize: 20,
  },
  modalHeading: {
    fontSize: 18,
    fontWeight: '900',
    color: '#2B2757',
  },
  modalHeaderTitleCol: {
    flex: 1,
  },
  modalSubheading: {
    fontSize: 15,
    color: '#5F5A8E',
    fontWeight: '700',
    marginTop: 1,
  },
  modalScroll: {
    maxHeight: 380,
  },
  modalFieldGroup: {
    marginBottom: 12,
  },
  modalInputLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#5F5A8E',
    marginBottom: 6,
  },
  // Soft pastel input (radius 18, 2px border)
  nameTextInput: {
    backgroundColor: kidTones.lavender.tint,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: kidTones.lavender.tintBorder,
    paddingHorizontal: 16,
    minHeight: 54,
    fontSize: 16.5,
    fontWeight: '700',
    color: '#2B2757',
    ...webStyle({ outlineStyle: 'none' }),
  },
  funBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    width: '100%',
    marginTop: 6,
  },
  funBtn: {
    flexGrow: 1,
    flexBasis: 130,
  },
  dobHelperText: {
    fontSize: 13,
    color: '#5F5A8E',
    fontWeight: '700',
    marginTop: 4,
  },
  chipsTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#5F5A8E',
    marginBottom: 8,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 18,
  },
  nameChip: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  nameChipText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#1D4ED8',
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E3D8F1',
    // design system: clay
    minHeight: 52,
    borderRadius: kidRadii.pill,
    justifyContent: 'center',
    borderBottomWidth: 5,
    borderBottomColor: 'rgba(15, 23, 42, 0.22)',
  },
  modalCancelBtnText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#5F5A8E',
  },
  modalSaveBtn: {
    flex: 1.5,
    backgroundColor: '#7FD86C',
    paddingVertical: 12,
    alignItems: 'center',
    // design system: clay
    minHeight: 52,
    borderRadius: kidRadii.pill,
    justifyContent: 'center',
    borderBottomWidth: 5,
    borderBottomColor: '#46A835',
  },
  modalSaveBtnText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  dobPickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 4,
    borderBottomColor: '#E6DCF2',
  },
  dobPickerButtonIcon: {
    fontSize: 22,
    marginRight: 10,
  },
  dobPickerButtonText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#2B2757',
  },
  dobPickerButtonPlaceholder: {
    color: '#6366F1',
    fontWeight: '500',
  },
  dobPickerAgeBadge: {
    fontSize: 15,
    fontWeight: '500',
    color: '#8B5CF6',
    marginTop: 2,
  },
  dobPickerActionPill: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  dobPickerActionText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#FFFFFF',
  },
});
