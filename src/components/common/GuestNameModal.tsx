import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Dimensions,
  Platform,
  ScrollView,
  KeyboardAvoidingView,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AgeGroup, AppLanguage } from '../../types';
import { soundEffects } from '../../services/soundEffects';
import { Image } from 'react-native';
import { AVATAR_3D_BOY, AVATAR_3D_GIRL, STORY_CHARACTER_IMAGES } from '../../utils/imageHelper';
import * as Art from '../art3d/Art3D';
import { Glyph } from '../fun';
import { Remote3DImage } from './Remote3DImage';
import { cloudButtonFace, cloudButtonText, cloudColors, cloudFont, cloudModal, cloudShadow, type CloudWeight } from '../../theme/cloudTheme';
import { CloudIcon } from '../cloud/CloudIcon';
import { GradientFill } from '../cloud/primitives';

interface GuestNameModalProps {
  visible: boolean;
  language: AppLanguage;
  initialAgeGroup?: AgeGroup;
  initialName?: string;
  onConfirm: (childName: string, ageGroup: AgeGroup, avatar: string) => void;
  onCancel: () => void;
}

const AVATAR_OPTIONS = [
  { id: 'avatar_3d_boy', image: AVATAR_3D_BOY, labelEn: 'Boy', labelGu: 'છોકરો', labelHi: 'लड़का' },
  { id: 'avatar_3d_girl', image: AVATAR_3D_GIRL, labelEn: 'Girl', labelGu: 'છોકરી', labelHi: 'लड़की' },
  { id: '🦁', image: STORY_CHARACTER_IMAGES['🦁'], labelEn: 'Lion', labelGu: 'સિંહ', labelHi: 'शेर' },
  { id: '🦊', image: STORY_CHARACTER_IMAGES['🦊'], labelEn: 'Fox', labelGu: 'શિયાળ', labelHi: 'लोमड़ी' },
  { id: '🐻', image: STORY_CHARACTER_IMAGES['🐻'], labelEn: 'Bear', labelGu: 'રીંછ', labelHi: 'भालू' },
];

export const GuestNameModal: React.FC<GuestNameModalProps> = ({
  visible,
  language,
  initialAgeGroup = '2-4',
  initialName = '',
  onConfirm,
  onCancel,
}) => {
  const [nickname, setNickname] = useState(
    initialName && initialName !== 'aa' && initialName !== 'bb' && initialName !== 'Little Star'
      ? initialName
      : ''
  );
  const [selectedAge, setSelectedAge] = useState<AgeGroup>(initialAgeGroup);
  const [selectedAvatar, setSelectedAvatar] = useState('avatar_3d_boy');
  const f = (w: CloudWeight) => cloudFont(w, language);

  useEffect(() => {
    if (!visible) return;
    setSelectedAge(initialAgeGroup);
    if (
      initialName &&
      initialName !== 'aa' &&
      initialName !== 'bb' &&
      initialName !== 'Little Star'
    ) {
      setNickname(initialName);
    } else {
      setNickname('');
    }
  }, [visible, initialAgeGroup, initialName]);

  const ageOptions: { group: AgeGroup; label: string; icon: React.FC<{ size?: number }>; range: string }[] = [
    {
      group: '2-4',
      icon: Art.AppleArt,
      label: language === 'gu' ? 'બાલવાટિકા' : language === 'hi' ? 'प्री-स्कूल' : 'Pre-School',
      range: language === 'gu' ? '૨-૪ વર્ષ' : language === 'hi' ? '२-४ वर्ष' : '2-4 yrs',
    },
    {
      group: '4-6',
      icon: Art.WordTilesArt,
      label: language === 'gu' ? 'ધોરણ ૧-૨' : language === 'hi' ? 'कक्षा १-२' : 'Class 1-2',
      range: language === 'gu' ? '૪-૬ વર્ષ' : language === 'hi' ? '४-६ वर्ष' : '4-6 yrs',
    },
    {
      group: '6-8',
      icon: Art.TrophyArt,
      label: language === 'gu' ? 'ધોરણ ૩-૫' : language === 'hi' ? 'कक्षा ३-५' : 'Class 3-5',
      range: language === 'gu' ? '૬-૮ વર્ષ' : language === 'hi' ? '६-८ वर्ष' : '6-8 yrs',
    },
  ];

  const handleStart = () => {
    soundEffects.playLevelUp();
    const cleanName = nickname.trim() || (language === 'gu' ? 'નાનો તારો' : language === 'hi' ? 'छोटा तारा' : 'Little Star');
    onConfirm(cleanName, selectedAge, selectedAvatar);
  };

  const handleSkip = () => {
    soundEffects.playBubblePop();
    const fallbackName = language === 'gu' ? 'નાનો તારો' : language === 'hi' ? 'छोटा तारा' : 'Little Star';
    onConfirm(fallbackName, selectedAge, selectedAvatar);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onCancel}
        />

        <View style={styles.modalCard}>
          {/* Close button */}
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => {
              soundEffects.playBubblePop();
              onCancel();
            }}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path
                d="M18 6L6 18M6 6L18 18"
                stroke={cloudColors.navy}
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </TouchableOpacity>

          <View style={styles.grab} />
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollInside}
          >
            {/* Selected avatar + title (mockup 58) */}
            <View style={styles.headRow}>
              <View style={styles.headAvatar}>
                <Remote3DImage
                  source={(AVATAR_OPTIONS.find((a) => a.id === selectedAvatar) ?? AVATAR_OPTIONS[0]).image}
                  style={styles.headAvatarImg}
                />
              </View>
              <View style={styles.headText}>
            <Text style={[styles.modalTitle, f('extrabold')]}>
              {language === 'gu'
                ? 'બાળકનું સ્વાગત છે!'
                : language === 'hi'
                  ? 'बच्चे का स्वागत है!'
                  : 'Welcome, Little Star!'}
            </Text>

            <Text style={[styles.modalSubtitle, f('medium')]}>
              {language === 'gu'
                ? 'શીખવાનું શરૂ કરતા પહેલાં તમારા બાળકનું નામ દાખલ કરો:'
                : language === 'hi'
                  ? 'सीखना शुरू करने से पहले अपने बच्चे का नाम दर्ज करें:'
                  : 'Enter your child’s nickname to personalize their learning adventure:'}
            </Text>

              </View>
            </View>

            {/* Child's Name Input */}
            <View style={styles.inputContainer}>
              <View style={styles.inputBoxRow}>
                <View style={styles.inputEmoji}>
                  <CloudIcon name="user" size={20} color={cloudColors.indigo} />
                </View>
                <TextInput
                  style={[styles.textInput, f('semibold')]}
                  value={nickname}
                  onChangeText={setNickname}
                  placeholder={
                    language === 'gu'
                      ? 'દા.ત. આરવ, પિયા...'
                      : language === 'hi'
                        ? 'उदा. आरव, प्रिया...'
                        : 'e.g. Aarav, Riya, Little Star'
                  }
                  placeholderTextColor="#94A3B8"
                  maxLength={24}
                  autoCapitalize="words"
                />
                {nickname.length > 0 && (
                  <TouchableOpacity
                    onPress={() => setNickname('')}
                    style={styles.clearBtn}
                  >
                    <Glyph name="close" size={13} color="#94A3B8" strokeWidth={3} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Class / Age Group Selector */}
            <View style={styles.sectionWrapper}>
              <Text style={[styles.inputLabel, f('bold')]}>
                {language === 'gu'
                  ? 'બાળકનો વર્ગ / વયજૂથ (Class / Age Group)'
                  : language === 'hi'
                    ? 'बच्चे की कक्षा / आयु वर्ग (Class / Age Group)'
                    : 'Child’s Class / Age Group'}
              </Text>
              <View style={styles.ageRow}>
                {ageOptions.map((opt) => {
                  const isSelected = selectedAge === opt.group;
                  return (
                    <TouchableOpacity
                      key={opt.group}
                      style={[
                        styles.ageCard,
                        isSelected && styles.ageCardActive,
                      ]}
                      onPress={() => {
                        soundEffects.playBubblePop();
                        setSelectedAge(opt.group);
                      }}
                      activeOpacity={0.8}
                    >
                      {React.createElement(opt.icon, { size: 26 })}
                      <Text style={[styles.ageTitle, f('bold'), isSelected && styles.ageTitleActive]}>
                        {opt.label}
                      </Text>
                      <Text style={[styles.ageRange, f('semibold'), isSelected && styles.ageRangeActive]}>
                        {opt.range}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Avatar Selector */}
            <View style={styles.sectionWrapper}>
              <Text style={[styles.inputLabel, f('bold')]}>
                {language === 'gu'
                  ? 'અવતાર પસંદ કરો (Choose Avatar)'
                  : language === 'hi'
                    ? 'अवतार चुनें (Choose Avatar)'
                    : 'Choose an Avatar'}
              </Text>
              <View style={styles.avatarRow}>
                {AVATAR_OPTIONS.map((av) => {
                  const isSelected = selectedAvatar === av.id;
                  return (
                    <TouchableOpacity
                      key={av.id}
                      style={styles.avatarChip}
                      onPress={() => {
                        soundEffects.playBubblePop();
                        setSelectedAvatar(av.id);
                      }}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.avatarRing, isSelected && styles.avatarRingActive]}>
                        <Remote3DImage
                          source={av.image}
                          style={styles.avatarImg}
                          fallback={<Text style={{ fontSize: 24 }}>{av.id}</Text>}
                        />
                      </View>
                      <Text style={[styles.avatarLabel, f('semibold'), isSelected && styles.avatarLabelActive]}>
                        {language === 'gu' ? av.labelGu : language === 'hi' ? av.labelHi : av.labelEn}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.startBtn}
                onPress={handleStart}
                activeOpacity={0.85}
              >
                <GradientFill colors={['#FFB98E', '#F79A63']} radius={28} />
                <Text style={[styles.startBtnText, f('bold')]}>
                  {language === 'gu'
                    ? 'શીખવાનું શરૂ કરો'
                    : language === 'hi'
                      ? 'सीखना शुरू करें'
                      : 'Start Learning'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.skipBtn}
                onPress={handleSkip}
                activeOpacity={0.7}
              >
                <Text style={[styles.skipBtnText, f('bold')]}>
                  {language === 'gu'
                    ? 'પછીથી નામ બદલો (Skip)'
                    : language === 'hi'
                      ? 'बाद में नाम बदलें (Skip)'
                      : 'Skip for now'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    ...cloudModal.overlay,
    justifyContent: 'flex-end',
    padding: 0,
  },
  modalCard: {
    ...cloudModal.sheet,
    width: '100%',
    maxWidth: 560,
    maxHeight: '92%',
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 34,
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    ...cloudShadow.small,
  },
  scrollInside: {
    paddingTop: 14,
    paddingBottom: 4,
  },
  grab: { width: 44, height: 5, borderRadius: 3, backgroundColor: '#D9D6F2', alignSelf: 'center' },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingRight: 46, marginBottom: 16 },
  headAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.small,
  },
  headAvatarImg: { width: 58, height: 58, borderRadius: 29 },
  headText: { flex: 1 },
  modalTitle: {
    ...cloudModal.title,
    fontSize: 21,
    lineHeight: 30,
  },
  modalSubtitle: {
    ...cloudModal.body,
    fontSize: 14,
    lineHeight: 20,
  },
  inputContainer: {
    width: '100%',
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 13,
    letterSpacing: 0.6,
    color: cloudColors.hint,
    marginBottom: 8,
    marginLeft: 4,
  },
  // White 58px field with the indigo focus look
  inputBoxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: cloudColors.indigo,
    borderRadius: 20,
    paddingHorizontal: 14,
    height: 58,
    boxShadow: '0px 0px 0px 4px rgba(124,121,230,0.14)',
  },
  inputEmoji: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 17,
    color: cloudColors.navy,
    height: '100%',
  },
  clearBtn: {
    padding: 8,
  },
  sectionWrapper: {
    width: '100%',
    marginBottom: 14,
  },
  ageRow: {
    flexDirection: 'row',
    gap: 8,
  },
  ageCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.chip,
  },
  ageCardActive: {
    backgroundColor: cloudColors.navy,
    borderColor: cloudColors.navy,
  },
  ageTitle: {
    fontSize: 15,
    color: cloudColors.navy,
    textAlign: 'center',
  },
  ageTitleActive: {
    color: '#FFFFFF',
  },
  ageRange: {
    fontSize: 13,
    color: cloudColors.grey,
    marginTop: 2,
  },
  ageRangeActive: {
    color: 'rgba(255,255,255,0.8)',
  },
  avatarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  avatarChip: {
    alignItems: 'center',
    borderRadius: 20,
    width: 58,
  },
  avatarRing: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.small,
  },
  avatarRingActive: { borderColor: cloudColors.indigo },
  avatarImg: { width: 48, height: 48, borderRadius: 24 },

  avatarLabel: {
    fontSize: 13,
    color: cloudColors.grey,
    marginTop: 4,
  },
  avatarLabelActive: {
    color: cloudColors.navy,
  },
  actionRow: {
    width: '100%',
    marginTop: 4,
    gap: 2,
  },
  startBtn: {
    ...cloudButtonFace('peach'),
  },
  startBtnText: {
    ...cloudButtonText('peach'),
  },
  skipBtn: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  skipBtnText: {
    fontSize: 15,
    color: cloudColors.grey,
    textDecorationLine: 'underline',
  },
});
