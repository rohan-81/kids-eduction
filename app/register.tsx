import { accessibilityText } from '../src/localization/accessibility';
import {
  AuthUserIcon,
  AuthMailIcon,
  AuthLockIcon,
  AuthEyeOpenIcon,
  AuthEyeClosedIcon,
  AuthStarIcon,
  AuthHeadline,
  authCloudStyles,
} from '../src/components/AuthIcons';
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Animated,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { ScriptText as Text } from '../src/components/home/ScriptText';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { useRouter, Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { authService } from '../src/services/authService';
import { CloudIcon, PeachButton } from '../src/components/cloud';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { cloudColors, cloudFont, cloudShadow } from '../src/theme/cloudTheme';
import { useReduceMotion } from '../src/hooks/useReduceMotion';
import { soundEffects } from '../src/services/soundEffects';
import { AgeGroup } from '../src/types';
import { GuestNameModal } from '../src/components/common/GuestNameModal';
import { AuthErrorBanner } from '../src/components/common/AuthErrorBanner';
import { WebForm } from '../src/components/common/WebForm';
import { localizeAuthError } from '../src/utils/authErrorTranslators';

const AGE_GROUP_OPTIONS: { id: AgeGroup; labelEn: string; labelGu: string; labelHi: string; icon: string }[] = [
  { id: '2-4', labelEn: 'Pre-School (2–4 yrs)', labelGu: 'પ્રી-સ્કૂલ (૨-૪ વર્ષ)', labelHi: 'प्री-स्कूल (२-४ वर्ष)', icon: '🎒' },
  { id: '4-6', labelEn: 'Class 1–2 (4–6 yrs)', labelGu: 'વર્ગ ૧-૨ (૪-૬ વર્ષ)', labelHi: 'कक्षा १-२ (४-६ वर्ष)', icon: '📘' },
  { id: '6-8', labelEn: 'Class 3–5 (6–8 yrs)', labelGu: 'વર્ગ ૩-૫ (૬-૮ વર્ષ)', labelHi: 'कक्षा ३-५ (६-८ वर्ष)', icon: '🏆' },
];

export default function RegisterScreen() {
  const router = useRouter();
  const {
    registerUser,
    language,
    setLanguage,
    t,
    continueAsGuest,
    isAuthenticated,
    currentUser,
    logoutUser,
    isLoading: isAppLoading,
    ageGroup,
    progress,
    isGuest,
  } = useApp();

  useEffect(() => {
    if (!isAppLoading && isAuthenticated) {
      router.replace('/home');
    }
  }, [isAppLoading, isAuthenticated, router]);

  const [parentName, setParentName] = useState('');
  const [consent, setConsent] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [childNickname, setChildNickname] = useState(() => {
    if (progress?.childName && progress.childName !== 'Little Star' && progress.childName !== 'Little Learner') {
      return progress.childName;
    }
    return 'Little Star';
  });
  const [selectedAgeGroup, setSelectedAgeGroup] = useState<AgeGroup>(() => {
    if (ageGroup === '2-4' || ageGroup === '4-6' || ageGroup === '6-8') {
      return ageGroup;
    }
    return '2-4';
  });

  useEffect(() => {
    if (ageGroup === '2-4' || ageGroup === '4-6' || ageGroup === '6-8') {
      setSelectedAgeGroup(ageGroup);
    } else {
      setSelectedAgeGroup('2-4');
    }
  }, [ageGroup]);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpInfoMsg, setOtpInfoMsg] = useState('');
  const [pendingAction, setPendingAction] = useState<'sendOtp' | 'register' | null>(null);
  const isLoading = pendingAction !== null;

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 40000);
    void authService.warmRegistrationOtp(controller.signal).catch(() => {}).finally(() => clearTimeout(timeout));
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, []);
  const [errorMessage, setErrorMessage] = useState('');
  const [showGuestModal, setShowGuestModal] = useState(false);
  const hasGuestProgressToCarry =
    isGuest &&
    ((progress?.stars || 0) > 0 ||
      (progress?.completedLessons?.length || 0) > 0 ||
      (progress?.coins || 0) > (progress?.coinsBaseline ?? 50));
  const [keepGuestProgress, setKeepGuestProgress] = useState(true);

  const localizedError = errorMessage ? localizeAuthError(errorMessage, language) : '';
  const lowerErr = errorMessage.toLowerCase();
  const errorField: 'username' | 'email' | 'password' | 'confirmPassword' | null = !errorMessage
    ? null
    : lowerErr.includes('match') || lowerErr.includes('confirm')
    ? 'confirmPassword'
    : lowerErr.includes('password') || lowerErr.includes('at least 8') || lowerErr.includes('at least 6') || lowerErr.includes('too common') || lowerErr.includes('numeric')
    ? 'password'
    : lowerErr.includes('email')
    ? 'email'
    : lowerErr.includes('username')
    ? 'username'
    : null;

  // Entrance animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;
  const reduceMotion = useReduceMotion();

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 8,
        tension: 45,
        useNativeDriver: true,
      }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cycleLanguage = () => {
    soundEffects.playBubblePop();
    const next = language === 'gu' ? 'en' : language === 'en' ? 'hi' : 'gu';
    setLanguage(next);
  };

  const handleBack = () => {
    soundEffects.playBubblePop();
    try {
      if (router.canGoBack()) {
        router.back();
        return;
      }
    } catch {}
    router.replace(isAuthenticated ? '/profile' : '/login');
  };

  const handleRegister = async () => {
    if (isLoading) return; // keyboard 'submit' while a request is in flight sent a second one
    soundEffects.playBubblePop();
    setErrorMessage('');

    const cleanUser = username.trim();
    if (!cleanUser || cleanUser.length < 3) {
      setErrorMessage(
        language === 'gu'
          ? 'યુઝરનેમ ઓછામાં ઓછા ૩ અક્ષરોનું હોવું જોઈએ.'
          : language === 'hi'
          ? 'उपयोगकर्ता नाम कम से कम ३ अक्षरों का होना चाहिए।'
          : 'Username must be at least 3 characters long.'
      );
      soundEffects.playWrongSound();
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage(
        language === 'gu'
          ? 'કૃપા કરીને માન્ય ઈમેલ સરનામું દાખલ કરો (OTP ચકાસણી જરૂરી છે).'
          : language === 'hi'
          ? 'कृपया एक मान्य ईमेल पता दर्ज करें (OTP सत्यापन आवश्यक है)।'
          : 'Please enter a valid email address (required for OTP verification).'
      );
      soundEffects.playWrongSound();
      return;
    }

    if (!password || password.length < 8) {
      setErrorMessage(
        language === 'gu'
          ? 'પાસવર્ડ ઓછામાં ઓછા ૮ અક્ષરોનો હોવો જોઈએ.'
          : language === 'hi'
          ? 'पासवर्ड कम से कम ८ अक्षरों का होना चाहिए।'
          : 'Password must be at least 8 characters long.'
      );
      soundEffects.playWrongSound();
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage(
        language === 'gu'
          ? 'પાસવર્ડ અને કન્ફર્મ પાસવર્ડ મેળ ખાતા નથી.'
          : language === 'hi'
          ? 'पासवर्ड और पुष्टि पासवर्ड मेल नहीं खाते।'
          : 'Passwords do not match. Please re-enter.'
      );
      soundEffects.playWrongSound();
      return;
    }

    if (/^\d+$/.test(password)) {
      setErrorMessage('This password is entirely numeric.');
      soundEffects.playWrongSound();
      return;
    }

    if (!consent) {
      setErrorMessage(
        language === 'gu'
          ? 'ખાતું બનાવવા માટે માતા-પિતાની મંજૂરી પર ટિક કરો.'
          : language === 'hi'
          ? 'खाता बनाने के लिए माता-पिता की सहमति पर टिक करें।'
          : 'Please tick the parent consent box to create an account.'
      );
      soundEffects.playWrongSound();
      return;
    }

    if (!otpStep) {
      setPendingAction('sendOtp');
      try {
        const otpRes = await authService.sendRegistrationOtp(cleanEmail, {
          username: cleanUser,
          password,
        });
        if (otpRes.success) {
          soundEffects.playBubblePop();
          setEmail(cleanEmail);
          setOtpStep(true);
          setOtpCode('');
          setOtpInfoMsg(
            language === 'gu'
              ? `${cleanEmail} પર ૬-અંકનો OTP મોકલ્યો છે.`
              : language === 'hi'
              ? `${cleanEmail} पर ६-अंकों का OTP भेजा गया है।`
              : `A 6-digit verification OTP has been sent to ${cleanEmail}.`
          );
        } else {
          soundEffects.playWrongSound();
          setErrorMessage(otpRes.error || 'Failed to send verification OTP.');
        }
      } catch {
        soundEffects.playWrongSound();
        setErrorMessage('Unable to connect to the server. Please check your network connection.');
      } finally {
        setPendingAction(null);
      }
      return;
    }

    const cleanOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrorMessage(
        language === 'gu'
          ? 'ઈમેલ પર આવેલો ૬-અંકનો OTP દાખલ કરો.'
          : language === 'hi'
          ? 'ईमेल पर आया ६-अंकों का OTP दर्ज करें।'
          : 'Please enter the 6-digit OTP sent to your email.'
      );
      soundEffects.playWrongSound();
      return;
    }

    setPendingAction('register');
    try {
      const res = await registerUser(
        {
          username: cleanUser,
          password,
          email: cleanEmail,
          otp: cleanOtp,
          parent_name: parentName.trim() || undefined,
          child_nickname: childNickname.trim() || 'Little Star',
          child_age_group: selectedAgeGroup,
          parental_consent: consent,
          consent_language: language,
        },
        { carryOverGuestProgress: keepGuestProgress }
      );

      if (res.success) {
        soundEffects.playTadaaa();
        router.replace('/home');
      } else {
        soundEffects.playWrongSound();
        setErrorMessage(res.error || 'Registration failed. Please try again.');
      }
    } catch {
      soundEffects.playWrongSound();
      setErrorMessage('Unable to connect to the server. Please check your network connection.');
    } finally {
      setPendingAction(null);
    }
  };

  const handleContinueAsGuest = () => {
    soundEffects.playBubblePop();
    setShowGuestModal(true);
  };

  const handleConfirmGuest = async (childName: string, selectedAge: AgeGroup, avatar: string) => {
    setShowGuestModal(false);
    await continueAsGuest(childName, selectedAge, avatar, true);
    router.replace('/home');
  };

  if (!isAppLoading && isAuthenticated) {
    return null;
  }

  return (
    <SafeAreaView style={styles.safeContainer} edges={['top', 'bottom']}>
      <AppGlobalBackground id="regBgGrad" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Top Navigation Row */}
          <View style={styles.topBar}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBack}
              activeOpacity={0.75}
              accessibilityLabel={accessibilityText(language, "Back")}
              accessibilityRole="button"
            >
              <CloudIcon name="arrowLeft" size={22} color={cloudColors.navy} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.langPill}
              onPress={cycleLanguage}
              activeOpacity={0.8}
              accessibilityLabel={accessibilityText(language, "Change Language")}
              accessibilityRole="button"
            >
              <CloudIcon name="globe" size={18} color={cloudColors.navy} />
              <Text style={styles.langPillText}>
                {language === 'gu' ? 'ગુજરાતી' : language === 'hi' ? 'हिन्दी' : 'English'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Header Title Section */}
          <Animated.View
            style={[
              styles.headerSection,
              styles.headerLeft,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            <AuthHeadline title={t('auth.registerTitle')} align="left" />
            <Text style={[styles.subtitle, styles.subtitleLeft]}>{t('auth.registerSubtitle')}</Text>
          </Animated.View>

          {/* Main Registration Form Card */}
          <Animated.View
            style={[
              styles.formCard,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            <WebForm testID="register-form">
            {/* Parent Full Name */}
            <View style={styles.inputGroup}>
              <View style={styles.inputContainer}>
                <View style={styles.fieldIconWrap}><AuthUserIcon size={20} color={cloudColors.hint} /></View>
                <TextInput
                  style={styles.textInput}
                  placeholder={t('auth.parentName')}
                  accessibilityLabel={t('auth.parentName')}
                  placeholderTextColor={cloudColors.hint}
                  value={parentName}
                  autoComplete="name"
                  textContentType="name"
                  onChangeText={setParentName}
                  autoCapitalize="words"
                />
              </View>
            </View>

            {/* Username */}
            <View style={styles.inputGroup}>
              <View style={[styles.inputContainer, errorField === 'username' && styles.inputContainerError]}>
                <View style={styles.fieldIconWrap}><AuthUserIcon size={20} color={errorField === 'username' ? cloudColors.heart : cloudColors.hint} /></View>
                <TextInput
                  style={styles.textInput}
                  placeholder={`${t('auth.username')} *`}
                  accessibilityLabel={t('auth.username')}
                  placeholderTextColor={cloudColors.hint}
                  value={username}
                  autoComplete="username"
                  textContentType="username"
                  onChangeText={(text) => {
                    setUsername(text);
                    if (errorMessage) setErrorMessage('');
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              {errorField === 'username' && !!localizedError && (
                <Text style={styles.fieldErrorText}>{localizedError}</Text>
              )}
            </View>

            {/* Email Address */}
            <View style={styles.inputGroup}>
              <View style={[styles.inputContainer, errorField === 'email' && styles.inputContainerError]}>
                <View style={styles.fieldIconWrap}><AuthMailIcon size={20} color={errorField === 'email' ? cloudColors.heart : cloudColors.hint} /></View>
                <TextInput
                  style={styles.textInput}
                  placeholder={`${t('auth.email')} *`}
                  accessibilityLabel={t('auth.email')}
                  placeholderTextColor={cloudColors.hint}
                  value={email}
                  autoComplete="email"
                  textContentType="emailAddress"
                  editable={!isLoading && !otpStep}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (errorMessage) setErrorMessage('');
                  }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              {errorField === 'email' && !!localizedError && (
                <Text style={styles.fieldErrorText}>{localizedError}</Text>
              )}
            </View>

            {/* Password */}
            <View style={styles.inputGroup}>
              <View style={[styles.inputContainer, errorField === 'password' && styles.inputContainerError]}>
                <View style={styles.fieldIconWrap}><AuthLockIcon size={20} color={errorField === 'password' ? cloudColors.heart : cloudColors.hint} /></View>
                <TextInput
                  style={styles.textInput}
                  placeholder={`${t('auth.password')} *`}
                  accessibilityLabel={t('auth.password')}
                  placeholderTextColor={cloudColors.hint}
                  value={password}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  onChangeText={(text) => {
                    setPassword(text);
                    if (errorMessage) setErrorMessage('');
                  }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.eyeBtn}
                  onPress={() => setShowPassword(!showPassword)}
                  activeOpacity={0.7}
                  hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <AuthEyeOpenIcon size={20} color={cloudColors.indigoBottom} /> : <AuthEyeClosedIcon size={20} color={cloudColors.hint} />}
                </TouchableOpacity>
              </View>
              {errorField === 'password' && !!localizedError && (
                <Text style={styles.fieldErrorText}>{localizedError}</Text>
              )}
            </View>

            {/* Confirm Password */}
            <View style={styles.inputGroup}>
              <View style={[styles.inputContainer, errorField === 'confirmPassword' && styles.inputContainerError]}>
                <View style={styles.fieldIconWrap}><AuthLockIcon size={20} color={errorField === 'confirmPassword' ? cloudColors.heart : cloudColors.hint} /></View>
                <TextInput
                  style={styles.textInput}
                  placeholder={`${t('auth.confirmPassword')} *`}
                  accessibilityLabel={t('auth.confirmPassword')}
                  placeholderTextColor={cloudColors.hint}
                  value={confirmPassword}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  onChangeText={(text) => {
                    setConfirmPassword(text);
                    if (errorMessage) setErrorMessage('');
                  }}
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.eyeBtn}
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  activeOpacity={0.7}
                  hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                  accessibilityLabel={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPassword ? <AuthEyeOpenIcon size={20} color={cloudColors.indigoBottom} /> : <AuthEyeClosedIcon size={20} color={cloudColors.hint} />}
                </TouchableOpacity>
              </View>
              {errorField === 'confirmPassword' && !!localizedError && (
                <Text style={styles.fieldErrorText}>{localizedError}</Text>
              )}
            </View>
            </WebForm>

            {/* Child Profile Section Card */}
            <View style={styles.childSectionCard}>
              <View style={styles.childSectionHeader}>
                <Text style={styles.childSectionTitle}>
                  {language === 'gu'
                    ? 'બાળકની વિગતો (વૈકલ્પિક)'
                    : language === 'hi'
                    ? 'बच्चे की जानकारी (वैकल्पिक)'
                    : "Child's Details (Optional)"}
                </Text>
                <Text style={styles.childSectionSubtitle}>
                  {language === 'gu'
                    ? 'પ્રથમ પ્રોફાઇલ આપોઆપ બની જશે'
                    : language === 'hi'
                    ? 'पहला प्रोफाइल स्वतः बन जाएगा'
                    : 'Initial profile will be created for you'}
                </Text>
              </View>

              {/* Child Nickname */}
              <View style={styles.inputGroup}>
                  <View style={styles.inputContainer}>
                  <View style={styles.fieldIconWrap}><AuthStarIcon size={20} /></View>
                  <TextInput
                    style={styles.textInput}
                    placeholder={t('auth.childNickname')}
                    accessibilityLabel={t('auth.childNickname')}
                    placeholderTextColor={cloudColors.hint}
                    value={childNickname}
                    autoComplete="off"
                    onChangeText={setChildNickname}
                  />
                </View>
              </View>

              {/* Age Group Selector Chips */}
              <View style={styles.ageSelectorGroup}>
                <Text style={styles.inputLabel}>{t('auth.childAge')}</Text>
                <View style={styles.chipsRow}>
                  {AGE_GROUP_OPTIONS.map((item) => {
                    const isSelected = selectedAgeGroup === item.id;
                    const label =
                      language === 'gu' ? item.labelGu : language === 'hi' ? item.labelHi : item.labelEn;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[styles.chipBtn, isSelected && styles.chipBtnActive]}
                        onPress={() => {
                          soundEffects.playBubblePop();
                          setSelectedAgeGroup(item.id);
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                          {label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Optional Guest Progress Carry-Over Toggle */}
            {hasGuestProgressToCarry && (
              <View style={styles.carryOverBox}>
                <View style={styles.carryOverTextCol}>
                  <Text style={styles.carryOverTitle}>
                    {language === 'gu'
                      ? 'ગેસ્ટ મોડની પ્રગતિ આ એકાઉન્ટમાં લાવવી?'
                      : language === 'hi'
                      ? 'गेस्ट मोड की प्रगति इस खाते में लाएं?'
                      : 'Keep existing Guest progress?'}
                  </Text>
                  <Text style={styles.carryOverDesc}>
                    {language === 'gu'
                      ? `આ ઉપકરણ પર ${progress?.stars || 0} સ્ટાર્સ, ${progress?.coins || 0} સિક્કા અને ${progress?.completedLessons?.length || 0} પાઠ છે. નવા ખાતા માટે OFF કરો.`
                      : language === 'hi'
                      ? `इस डिवाइस पर ${progress?.stars || 0} सितारे, ${progress?.coins || 0} सिक्के और ${progress?.completedLessons?.length || 0} पाठ हैं। बिल्कुल नए खाते के लिए OFF करें।`
                      : `This device has ${progress?.stars || 0} stars, ${progress?.coins || 0} coins & ${progress?.completedLessons?.length || 0} lessons. Turn OFF for a fresh start.`}
                  </Text>
                </View>
                <Switch
                  value={keepGuestProgress}
                  onValueChange={setKeepGuestProgress}
                  trackColor={{ false: cloudColors.toggleOff, true: cloudColors.indigo }}
                  thumbColor="#FFFFFF"
                />
              </View>
            )}

            {/* Email OTP Verification Step */}
            {otpStep && (
              <View style={[styles.inputGroup, { backgroundColor: cloudColors.lav, padding: 14, borderRadius: 24, borderWidth: 1.5, borderColor: '#FFFFFF', marginBottom: 12 }]}>
                <Text style={[styles.inputLabel, { color: cloudColors.navy, marginBottom: 4 }]}>
                  {language === 'gu'
                    ? 'ઈમેલ OTP ચકાસણી'
                    : language === 'hi'
                    ? 'ईमेल OTP सत्यापन'
                    : 'Email OTP Verification'} <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                {!!otpInfoMsg && (
                  <Text style={{ fontSize: 14.5, color: cloudColors.grey, marginBottom: 8 }}>{otpInfoMsg}</Text>
                )}
                <View style={styles.inputContainer}>
                  <TextInput
                    style={[styles.textInput, { letterSpacing: 6, fontWeight: '700', fontSize: 18 }]}
                    placeholder="123456"
                    placeholderTextColor={cloudColors.hint}
                    value={otpCode}
                    autoComplete="one-time-code"
                    textContentType="oneTimeCode"
                    onChangeText={(txt) => {
                      setOtpCode(txt.replace(/[^0-9]/g, '').slice(0, 6));
                      if (errorMessage) setErrorMessage('');
                    }}
                    keyboardType="number-pad"
                    maxLength={6}
                    testID="register-otp-input"
                  />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                  <TouchableOpacity
                    disabled={isLoading}
                    onPress={() => {
                      setOtpStep(false);
                      setOtpCode('');
                      setErrorMessage('');
                    }}
                  >
                    <Text style={{ fontSize: 14.5, fontWeight: '700', color: cloudColors.grey }}>
                      {language === 'gu' ? 'ઈમેલ બદલો' : language === 'hi' ? 'ईमेल बदलें' : 'Edit Email'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={isLoading}
                    onPress={async () => {
                      const cleanUser = username.trim();
                      if (!password || password.length < 8) {
                        setErrorMessage(
                          language === 'gu'
                            ? 'પાસવર્ડ ઓછામાં ઓછા ૮ અક્ષરોનો હોવો જોઈએ.'
                            : language === 'hi'
                            ? 'पासवर्ड कम से कम ८ अक्षरों का होना चाहिए।'
                            : 'Password must be at least 8 characters long.'
                        );
                        soundEffects.playWrongSound();
                        return;
                      }
                      if (password !== confirmPassword) {
                        setErrorMessage(
                          language === 'gu'
                            ? 'પાસવર્ડ અને કન્ફર્મ પાસવર્ડ મેળ ખાતા નથી.'
                            : language === 'hi'
                            ? 'पासवर्ड और पुष्टि पासवर्ड मेल नहीं खाते।'
                            : 'Passwords do not match. Please re-enter.'
                        );
                        soundEffects.playWrongSound();
                        return;
                      }
                      setPendingAction('sendOtp');
                      setErrorMessage('');
                      try {
                        const resend = await authService.sendRegistrationOtp(email.trim().toLowerCase(), {
                          username: cleanUser,
                          password,
                        });
                        if (resend.success) {
                          setOtpCode('');
                          setOtpInfoMsg(
                            language === 'gu'
                              ? 'નવો ૬-અંકનો OTP મોકલ્યો છે.'
                              : language === 'hi'
                              ? 'नया ६-अंकों का OTP भेजा गया है।'
                              : 'A new 6-digit verification OTP has been sent.'
                          );
                        } else {
                          setErrorMessage(resend.error || 'Failed to resend OTP.');
                        }
                      } finally {
                        setPendingAction(null);
                      }
                    }}
                  >
                    <Text style={{ fontSize: 14.5, fontWeight: '700', color: cloudColors.indigoBottom }}>
                      {language === 'gu' ? 'OTP ફરી મોકલો' : language === 'hi' ? 'OTP पुनः भेजें' : 'Resend OTP'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Parental consent (DPDP Act): unticked by default */}
            <TouchableOpacity
              style={styles.consentRow}
              onPress={() => {
                soundEffects.playBubblePop();
                setConsent(value => !value);
                setErrorMessage('');
              }}
              activeOpacity={0.75}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: consent }}
              testID="register-consent"
            >
              <View style={[styles.consentBox, consent && styles.consentBoxChecked]}>
                {consent ? <Text style={styles.consentTick}>✓</Text> : null}
              </View>
              <Text style={styles.consentText}>
                {language === 'gu'
                  ? 'હું આ બાળકનાં માતા/પિતા અથવા વાલી છું, મારી ઉંમર ૧૮ વર્ષ કે વધુ છે, અને પ્રાઇવસી પોલિસી મુજબ મારા બાળકની માહિતી વાપરવા હું મંજૂરી આપું છું.'
                  : language === 'hi'
                  ? 'मैं इस बच्चे का माता/पिता या अभिभावक हूँ, मेरी आयु 18 वर्ष या अधिक है, और गोपनीयता नीति के अनुसार मेरे बच्चे की जानकारी के उपयोग की सहमति देता/देती हूँ।'
                  : 'I am this child\'s parent or guardian, aged 18 or older, and I consent to my child\'s data being used as described in the Privacy Policy.'}
              </Text>
            </TouchableOpacity>

            {/* Error Message Banner directly above Submit so it is never hidden off-screen */}
            <AuthErrorBanner message={localizedError} testID="register-error-banner" />
          </Animated.View>

          {/* Continue as Guest Button */}
          <TouchableOpacity
            disabled={isLoading}
            style={styles.guestButton}
            onPress={handleContinueAsGuest}
            activeOpacity={0.75}
          >
            <Text style={styles.guestButtonText}>
              {language === 'gu'
                ? 'હમણાં માટે મહેમાન તરીકે રમો'
                : language === 'hi'
                ? 'अभी के लिए अतिथि के रूप में खेलें'
                : 'Play as Guest for Now'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.privacyFooterBtn}
            onPress={() => {
              soundEffects.playBubblePop();
              router.push('/privacy' as Href);
            }}
            activeOpacity={0.75}
          >
            <Text style={styles.privacyFooterText}>
              {language === 'gu'
                ? 'પ્રાઇવસી પોલિસી'
                : language === 'hi'
                ? 'गोपनीयता नीति'
                : 'Privacy Policy'}
            </Text>
          </TouchableOpacity>
        </ScrollView>

        <View style={styles.footer}>
          {/* Submit Button */}
          <View style={styles.btnWrapper}>
            {isLoading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={cloudColors.indigoBottom} />
                <Text style={styles.loadingText}>{t(pendingAction === 'sendOtp' ? 'auth.sendingOtp' : 'auth.registering')}</Text>
              </View>
            ) : (
              <PeachButton
                fullWidth
                trailingIcon="arrowRight"
                label={
                  otpStep
                    ? language === 'gu'
                      ? 'ચકાસો અને ખાતું બનાવો'
                      : language === 'hi'
                      ? 'सत्यापित करें और खाता बनाएं'
                      : 'Verify OTP & Create Account'
                    : language === 'gu'
                    ? 'OTP મોકલો અને આગળ વધો'
                    : language === 'hi'
                    ? 'OTP भेजें और आगे बढ़ें'
                    : 'Send Verification OTP'
                }
                onPress={handleRegister}
              />
            )}
          </View>

          {/* Login Link */}
          <View style={styles.switchAuthRow}>
            <Text style={styles.switchAuthPrompt}>{t('auth.alreadyHaveAccount')}</Text>
            <TouchableOpacity
              disabled={isLoading}
              onPress={() => {
                soundEffects.playBubblePop();
                router.push('/login');
              }}
              activeOpacity={0.7}
            >
              <Text style={styles.switchAuthLink}>{t('auth.loginBtn')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      <GuestNameModal
        visible={showGuestModal}
        language={language}
        initialAgeGroup={selectedAgeGroup}
        onConfirm={handleConfirmGuest}
        onCancel={() => setShowGuestModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  ...authCloudStyles,
  headerLeft: { alignItems: 'flex-start', marginTop: 8 },
  subtitleLeft: { textAlign: 'left' },
  footer: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 14, paddingTop: 6, paddingBottom: 8 },
  switchAuthRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6 },
  btnWrapper: {},
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 4,
    marginBottom: 12,
    paddingVertical: 6,
  },
  consentBox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: cloudColors.indigoBottom,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  consentBoxChecked: { backgroundColor: cloudColors.indigoBottom },
  consentTick: { color: '#FFFFFF', fontSize: 16, lineHeight: 20 },
  consentText: { ...cloudFont('semibold'), flex: 1, fontSize: 13, lineHeight: 20, color: cloudColors.navy },
  guestButton: {
    marginTop: 14,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    ...cloudShadow.small,
  },
  childSectionCard: {
    backgroundColor: cloudColors.lav,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    padding: 14,
    marginBottom: 14,
  },
  childSectionHeader: { marginBottom: 10 },
  childSectionTitle: { ...cloudFont('extrabold'), fontSize: 18, color: cloudColors.navy },
  childSectionSubtitle: { ...cloudFont('medium'), fontSize: 14, lineHeight: 20, color: cloudColors.grey, marginTop: 2 },
  ageSelectorGroup: { marginTop: 4 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  chipBtnActive: { backgroundColor: cloudColors.navy, borderColor: cloudColors.navy },
  chipText: { ...cloudFont('bold'), fontSize: 15, color: cloudColors.navy },
  chipTextActive: { color: '#FFFFFF' },
  carryOverBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: cloudColors.sun,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    padding: 14,
    marginBottom: 14,
  },
  carryOverTextCol: { flex: 1 },
  carryOverTitle: { ...cloudFont('bold'), fontSize: 15, color: cloudColors.navy },
  carryOverDesc: { ...cloudFont('medium'), fontSize: 14, lineHeight: 20, color: cloudColors.grey, marginTop: 2 },
});
