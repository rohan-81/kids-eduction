import { accessibilityText } from '../src/localization/accessibility';
import {
  AuthUserIcon,
  AuthMailIcon,
  AuthLockIcon,
  AuthEyeOpenIcon,
  AuthEyeClosedIcon,
  AuthStarIcon,
  AuthBadgeSparkleIcon,
} from '../src/components/AuthIcons';
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Animated,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { useRouter, Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Stop, Rect, Circle, Path } from 'react-native-svg';
import { useApp } from '../src/context/AppContext';
import { authService } from '../src/services/authService';
import { PurpleGradientButton } from '../src/components/PurpleGradientButton';
import { soundEffects } from '../src/services/soundEffects';
import { AgeGroup } from '../src/types';
import { GuestNameModal } from '../src/components/common/GuestNameModal';
import { AuthErrorBanner } from '../src/components/common/AuthErrorBanner';
import { WebForm } from '../src/components/common/WebForm';
import { localizeAuthError } from '../src/utils/authErrorTranslators';
import { webStyle } from '../src/utils/webStyle';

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
  const floatAnim = useRef(new Animated.Value(0)).current;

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

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -8,
          duration: 1800,
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1800,
          useNativeDriver: true,
        }),
      ])
    );
    floatLoop.start();
    return () => floatLoop.stop();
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
      {/* Background Pastel Gradient */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="regBgGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#CDEEFF" stopOpacity="1" />
              <Stop offset="35%" stopColor="#E8F7FF" stopOpacity="1" />
              <Stop offset="70%" stopColor="#FFF6EA" stopOpacity="1" />
              <Stop offset="100%" stopColor="#FFF3E4" stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#regBgGrad)" />

          <Circle cx="8%" cy="10%" r="52" fill="#E0E7FF" fillOpacity="0.4" />
          <Circle cx="90%" cy="14%" r="68" fill="#FED7AA" fillOpacity="0.35" />
          <Circle cx="94%" cy="75%" r="60" fill="#DDD6FE" fillOpacity="0.35" />
          <Circle cx="6%" cy="85%" r="48" fill="#BAE6FD" fillOpacity="0.4" />
        </Svg>
      </View>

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
              <View pointerEvents="none">
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M19 12H5M12 19L5 12L12 5"
                    stroke="#2B2757"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.langPill}
              onPress={cycleLanguage}
              activeOpacity={0.8}
              accessibilityLabel={accessibilityText(language, "Change Language")}
              accessibilityRole="button"
            >
              <Text style={styles.langPillText}>
                {language === 'gu' ? 'ગુજરાતી' : language === 'hi' ? 'हिन्दी' : 'English'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Header Title Section */}
          <Animated.View
            style={[
              styles.headerSection,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            <Animated.View
              style={[
                styles.badgeWrap,
                {
                  transform: [{ translateY: floatAnim }],
                },
              ]}
            >
              <View style={styles.badgeInner}>
                <AuthBadgeSparkleIcon size={38} />
              </View>
            </Animated.View>

            <Text style={styles.title}>{t('auth.registerTitle')}</Text>
            <Text style={styles.subtitle}>{t('auth.registerSubtitle')}</Text>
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
              <Text style={styles.inputLabel}>{t('auth.parentName')}</Text>
              <View style={styles.inputContainer}>
                <View style={styles.fieldIconWrap}><AuthUserIcon size={20} color="#5F5A8E" /></View>
                <TextInput
                  style={styles.textInput}
                  placeholder={
                    language === 'gu'
                      ? 'દા.ત. રમેશભાઈ પટેલ'
                      : language === 'hi'
                      ? 'उदा. रमेश शर्मा'
                      : 'e.g. Sarah Jenkins'
                  }
                  placeholderTextColor="#7C77A8"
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
              <Text style={styles.inputLabel}>
                {t('auth.username')} <Text style={styles.requiredAsterisk}>*</Text>
              </Text>
              <View style={[styles.inputContainer, errorField === 'username' && styles.inputContainerError]}>
                <View style={styles.fieldIconWrap}><AuthUserIcon size={20} color={errorField === 'username' ? '#DC2626' : '#5F5A8E'} /></View>
                <TextInput
                  style={styles.textInput}
                  placeholder={
                    language === 'gu'
                      ? 'યુઝરનેમ (ઓછામાં ઓછા ૩ અક્ષરો)'
                      : language === 'hi'
                      ? 'उपयोगकर्ता नाम (कम से कम ३ अक्षर)'
                      : 'e.g. sarah_parent'
                  }
                  placeholderTextColor="#7C77A8"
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
              <Text style={styles.inputLabel}>
                {t('auth.email')} <Text style={styles.requiredAsterisk}>*</Text>
              </Text>
              <View style={[styles.inputContainer, errorField === 'email' && styles.inputContainerError]}>
                <View style={styles.fieldIconWrap}><AuthMailIcon size={20} color={errorField === 'email' ? '#DC2626' : '#5F5A8E'} /></View>
                <TextInput
                  style={styles.textInput}
                  placeholder={
                    language === 'gu'
                      ? 'તમારું ઈમેલ સરનામું'
                      : language === 'hi'
                      ? 'आपका ईमेल पता'
                      : 'sarah@example.com'
                  }
                  placeholderTextColor="#7C77A8"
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
              <Text style={styles.inputLabel}>
                {t('auth.password')} <Text style={styles.requiredAsterisk}>*</Text>
              </Text>
              <View style={[styles.inputContainer, errorField === 'password' && styles.inputContainerError]}>
                <View style={styles.fieldIconWrap}><AuthLockIcon size={20} color={errorField === 'password' ? '#DC2626' : '#5F5A8E'} /></View>
                <TextInput
                  style={styles.textInput}
                  placeholder={
                    language === 'gu'
                      ? 'ઓછામાં ઓછા ૬ અક્ષરો'
                      : language === 'hi'
                      ? 'कम से कम ६ अक्षर'
                      : 'At least 6 characters'
                  }
                  placeholderTextColor="#7C77A8"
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
                  {showPassword ? <AuthEyeOpenIcon size={20} color="#7C3AED" /> : <AuthEyeClosedIcon size={20} color="#7C77A8" />}
                </TouchableOpacity>
              </View>
              {errorField === 'password' && !!localizedError && (
                <Text style={styles.fieldErrorText}>{localizedError}</Text>
              )}
            </View>

            {/* Confirm Password */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                {t('auth.confirmPassword')} <Text style={styles.requiredAsterisk}>*</Text>
              </Text>
              <View style={[styles.inputContainer, errorField === 'confirmPassword' && styles.inputContainerError]}>
                <View style={styles.fieldIconWrap}><AuthLockIcon size={20} color={errorField === 'confirmPassword' ? '#DC2626' : '#5F5A8E'} /></View>
                <TextInput
                  style={styles.textInput}
                  placeholder={
                    language === 'gu'
                      ? 'પાસવર્ડ ફરી લખો'
                      : language === 'hi'
                      ? 'पासवर्ड पुनः दर्ज करें'
                      : 'Re-enter your password'
                  }
                  placeholderTextColor="#7C77A8"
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
                  {showConfirmPassword ? <AuthEyeOpenIcon size={20} color="#7C3AED" /> : <AuthEyeClosedIcon size={20} color="#7C77A8" />}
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
                <Text style={styles.inputLabel}>{t('auth.childNickname')}</Text>
                <View style={styles.inputContainer}>
                  <View style={styles.fieldIconWrap}><AuthStarIcon size={20} /></View>
                  <TextInput
                    style={styles.textInput}
                    placeholder={
                      language === 'gu' ? 'દા.ત. આયાન' : language === 'hi' ? 'उदा. आरव' : 'e.g. Leo, Little Star'
                    }
                    placeholderTextColor="#7C77A8"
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
                        <Text style={styles.chipIcon}>{item.icon}</Text>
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
                  trackColor={{ false: '#CBD5E1', true: '#8B5CF6' }}
                  thumbColor="#FFFFFF"
                />
              </View>
            )}

            {/* Email OTP Verification Step */}
            {otpStep && (
              <View style={[styles.inputGroup, { backgroundColor: '#F0F9FF', padding: 14, borderRadius: 16, borderWidth: 1.5, borderColor: '#BAE6FD', marginBottom: 12 }]}>
                <Text style={[styles.inputLabel, { color: '#0369A1', marginBottom: 4 }]}>
                  {language === 'gu'
                    ? 'ઈમેલ OTP ચકાસણી'
                    : language === 'hi'
                    ? 'ईमेल OTP सत्यापन'
                    : 'Email OTP Verification'} <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                {!!otpInfoMsg && (
                  <Text style={{ fontSize: 12.5, color: '#0C4A6E', marginBottom: 8 }}>{otpInfoMsg}</Text>
                )}
                <View style={styles.inputContainer}>
                  <TextInput
                    style={[styles.textInput, { letterSpacing: 6, fontWeight: '700', fontSize: 18 }]}
                    placeholder="123456"
                    placeholderTextColor="#7C77A8"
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
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#5F5A8E' }}>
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
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#0284C7' }}>
                      {language === 'gu' ? 'OTP ફરી મોકલો' : language === 'hi' ? 'OTP पुनः भेजें' : 'Resend OTP'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Error Message Banner directly above Submit so it is never hidden off-screen */}
            <AuthErrorBanner message={localizedError} testID="register-error-banner" />

            {/* Submit Button */}
            <View style={styles.btnWrapper}>
              {isLoading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color="#7C3AED" />
                  <Text style={styles.loadingText}>{t(pendingAction === 'sendOtp' ? 'auth.sendingOtp' : 'auth.registering')}</Text>
                </View>
              ) : (
                <PurpleGradientButton
                  title={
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
                  height={56}
                  borderRadius={28}
                  id="reg-btn-grad"
                  tone="mint"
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
  safeContainer: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 40,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 16,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#EFE7F8',
    shadowColor: '#2B2757',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
    borderBottomWidth: 4,
    borderBottomColor: '#E6DCF2',
  },
  backButtonText: {
    fontSize: 22,
    fontWeight: '500',
    color: '#3D3870',
  },
  langPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: 1,
    borderColor: '#EFE7F8',
    shadowColor: '#2B2757',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
    borderBottomWidth: 4,
    borderBottomColor: '#E6DCF2',
  },
  langPillText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#6D28D9',
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  badgeWrap: {
    marginBottom: 10,
  },
  badgeInner: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#6D28D9',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 4,
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  badgeIcon: {
    fontSize: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: '#2B2757',
    textAlign: 'center',
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#5F5A8E',
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 12,
  },
  formCard: {
    backgroundColor: '#FFF9F0',
    borderRadius: 30,
    paddingHorizontal: 22,
    paddingVertical: 24,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#2B2757',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 5,
    marginBottom: 20,
    borderBottomWidth: 8,
    borderBottomColor: '#E8D3B4',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 2,
    borderColor: '#FECACA',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 18,
    gap: 8,
    borderBottomWidth: 4,
    borderBottomColor: '#FE7777',
  },
  errorIcon: {
    fontSize: 16,
  },
  errorText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#DC2626',
    lineHeight: 21,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 15,
    fontWeight: '900',
    color: '#2B2757',
    marginBottom: 6,
    marginLeft: 2,
  },
  requiredAsterisk: {
    color: '#EF4444',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 2.5,
    borderColor: '#E6DCF2',
    paddingLeft: 14,
    paddingRight: 8,
    height: 56,
    overflow: 'hidden',
    borderBottomWidth: 5,
    borderBottomColor: '#CFC0E8',
  },
  inputContainerError: {
    borderColor: '#FF7563',
    backgroundColor: '#FFF1F2',
    borderBottomColor: '#CF4232',
  },
  fieldErrorText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#BE123C',
    marginTop: 5,
    marginLeft: 4,
    lineHeight: 21,
  },
  fieldIconWrap: {
    marginRight: 10,
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldIcon: {
    fontSize: 17,
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    fontWeight: '700',
    color: '#2B2757',
    paddingVertical: 0,
    height: '100%',
    backgroundColor: 'transparent',
    ...webStyle({
          outlineStyle: 'none',
        }),
  },
  eyeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  eyeIcon: {
    fontSize: 18,
  },
  childSectionCard: {
    backgroundColor: '#FAF5FF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 2,
    borderColor: '#E9D5FF',
    marginVertical: 12,
    borderBottomWidth: 6,
    borderBottomColor: '#BE83FF',
  },
  childSectionHeader: {
    marginBottom: 14,
  },
  childSectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#581C87',
    marginBottom: 2,
  },
  childSectionSubtitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#7E22CE',
  },
  ageSelectorGroup: {
    marginTop: 4,
  },
  chipsRow: {
    gap: 8,
  },
  chipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    gap: 8,
    borderBottomWidth: 4,
    borderBottomColor: '#E6DCF2',
  },
  chipBtnActive: {
    backgroundColor: '#F3E8FF',
    borderColor: '#7C3AED',
  },
  chipIcon: {
    fontSize: 18,
  },
  chipText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#5F5A8E',
  },
  chipTextActive: {
    color: '#6D28D9',
    fontWeight: '500',
  },
  btnWrapper: {
    marginTop: 14,
    marginBottom: 16,
  },
  loadingContainer: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F5F3FF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderBottomWidth: 6,
    borderBottomColor: '#8F78FE',
  },
  loadingText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#6D28D9',
  },
  switchAuthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  switchAuthPrompt: {
    fontSize: 15,
    fontWeight: '500',
    color: '#5F5A8E',
  },
  switchAuthLink: {
    fontSize: 15,
    fontWeight: '700',
    color: '#6D28D9',
    textDecorationLine: 'underline',
  },
  guestButton: {
    alignSelf: 'center',
    minHeight: 52,
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: '#E6DCF2',
  },
  guestButtonText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#5F5A8E',
  },  alreadyLoggedInBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
  },
  alreadyLoggedInText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#166534',
    flex: 1,
  },
  logoutBannerBtn: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    marginLeft: 8,
  },
  logoutBannerBtnText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  privacyFooterBtn: {
    marginTop: 14,
    paddingVertical: 8,
    alignItems: 'center',
  },
  privacyFooterText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0369A1',
    textDecorationLine: 'underline',
  },
  carryOverBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F5F3FF',
    borderWidth: 2,
    borderColor: '#DDD6FE',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
    gap: 10,
    borderBottomWidth: 4,
    borderBottomColor: '#9983FF',
  },
  carryOverTextCol: {
    flex: 1,
  },
  carryOverTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#4C1D95',
    marginBottom: 2,
  },
  carryOverDesc: {
    fontSize: 15,
    lineHeight: 21,
    color: '#5B21B6',
    fontWeight: '500',
  },
});
