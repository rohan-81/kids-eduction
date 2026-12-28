import { accessibilityText } from '../src/localization/accessibility';
import {
  AuthUserIcon,
  AuthLockIcon,
  AuthEyeOpenIcon,
  AuthEyeClosedIcon,
  AuthBadgeLockIcon,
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
  Modal,
} from 'react-native';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { useRouter, Href } from 'expo-router';
import * as Linking from 'expo-linking';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Stop, Rect, Circle, Path } from 'react-native-svg';
import { useApp } from '../src/context/AppContext';
import { PurpleGradientButton } from '../src/components/PurpleGradientButton';
import { ClayButton } from '../src/components/clay/ClayButton';
import { kidPalette, kidTones, claySurface } from '../src/theme/kidTheme';
import { soundEffects } from '../src/services/soundEffects';
import { GuestNameModal } from '../src/components/common/GuestNameModal';
import { AuthErrorBanner } from '../src/components/common/AuthErrorBanner';
import { WebForm } from '../src/components/common/WebForm';
import { GlobeIcon, UserIcon, LogoutIcon } from '../src/components/fun';
import { AgeGroup } from '../src/types';
import { localizeAuthError } from '../src/utils/authErrorTranslators';
import { webStyle } from '../src/utils/webStyle';
import { authService } from '../src/services/authService';
/** Google Sign-In is offered only when the build has a Google web client ID. */
const GOOGLE_WEB_CLIENT_ID = (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '').trim();

export default function LoginScreen() {
  const router = useRouter();
  const { login, loginWithGoogle, language, setLanguage, t, continueAsGuest, isAuthenticated, currentUser, logoutUser, isLoading: isAppLoading } = useApp();

  useEffect(() => {
    if (!isAppLoading && isAuthenticated) {
      router.replace('/home');
    }
  }, [isAppLoading, isAuthenticated, router]);

  useEffect(() => {
    const extractIdToken = (rawUrl: string): string | null => {
      const hashIdx = rawUrl.indexOf('#');
      const queryIdx = rawUrl.indexOf('?');
      const fragment = hashIdx >= 0 ? rawUrl.slice(hashIdx + 1) : queryIdx >= 0 ? rawUrl.slice(queryIdx + 1) : '';
      if (!fragment) return null;
      const params = new URLSearchParams(fragment);
      return params.get('id_token');
    };

    const completeGoogleRedirect = async (rawUrl: string) => {
      const idToken = extractIdToken(rawUrl);
      if (!idToken) return;
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.history.replaceState(null, '', window.location.pathname);
      }
      setIsLoading(true);
      setErrorMessage('');
      try {
        const result = await loginWithGoogle(idToken);
        if (result.success) {
          soundEffects.playCorrectSound();
          router.replace('/home');
        } else {
          soundEffects.playWrongSound();
          setErrorMessage(result.error || 'Google sign-in failed.');
        }
      } catch {
        soundEffects.playWrongSound();
        setErrorMessage('Google sign-in failed.');
      } finally {
        setIsLoading(false);
      }
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location.hash.includes('id_token=')) {
      completeGoogleRedirect(window.location.href);
    }
    const sub = Linking.addEventListener('url', ({ url }) => {
      if (url.includes('id_token=')) {
        completeGoogleRedirect(url);
      }
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showGuestModal, setShowGuestModal] = useState(false);
  const localizedError = errorMessage ? localizeAuthError(errorMessage, language) : '';
  const lowerLoginErr = errorMessage.toLowerCase();
  const isLoginFieldError =
    !!errorMessage &&
    !lowerLoginErr.includes('network') &&
    !lowerLoginErr.includes('connect') &&
    !lowerLoginErr.includes('time');
  // Which box was left empty, so only that box turns red (null = both, e.g. wrong password).
  const [emptyLoginField, setEmptyLoginField] = useState<'user' | 'password' | null>(null);
  const isUserFieldError = isLoginFieldError && emptyLoginField !== 'password';
  const isPasswordFieldError = isLoginFieldError && emptyLoginField !== 'user';
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotStep, setForgotStep] = useState<'request' | 'verify' | 'newPassword'>('request');
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');
  const [forgotStatusMsg, setForgotStatusMsg] = useState('');
  const [forgotErrorMsg, setForgotErrorMsg] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);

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
    router.replace('/');
  };

  const handleGoogleSignIn = async () => {
    if (isLoading) return;
    soundEffects.playBubblePop();
    setErrorMessage('');

    const clientId = GOOGLE_WEB_CLIENT_ID;
    if (!clientId) return; // the button is hidden when Google Sign-In is not configured

    const redirectUri =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? `${window.location.origin}/login`
        : Linking.createURL('/login');
    const nonce = `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'id_token',
      scope: 'openid email profile',
      nonce,
      prompt: 'select_account',
    });
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.assign(authUrl);
      return;
    }
    await Linking.openURL(authUrl);
  };

  const handleLogin = async () => {
    if (isLoading) return; // keyboard 'submit' while a request is in flight sent a second one
    soundEffects.playBubblePop();
    setErrorMessage('');
    setEmptyLoginField(null);

    const trimmedUser = username.trim();
    if (!trimmedUser && !password) {
      setErrorMessage(
        language === 'gu'
          ? 'કૃપા કરીને યુઝરનેમ (અથવા ઈમેલ) અને પાસવર્ડ બંને દાખલ કરો.'
          : language === 'hi'
          ? 'कृपया उपयोगकर्ता नाम (या ईमेल) और पासवर्ड दोनों दर्ज करें।'
          : 'Please enter your username (or email) and password.'
      );
      soundEffects.playWrongSound();
      return;
    }

    if (!trimmedUser) {
      setErrorMessage(
        language === 'gu'
          ? 'કૃપા કરીને તમારું યુઝરનેમ અથવા ઈમેલ દાખલ કરો.'
          : language === 'hi'
          ? 'कृपया अपना उपयोगकर्ता नाम या ईमेल दर्ज करें।'
          : 'Please enter your username or email.'
      );
      setEmptyLoginField('user');
      soundEffects.playWrongSound();
      return;
    }

    if (!password) {
      setErrorMessage(
        language === 'gu'
          ? 'કૃપા કરીને તમારો પાસવર્ડ દાખલ કરો.'
          : language === 'hi'
          ? 'कृपया अपना पासवर्ड दर्ज करें।'
          : 'Please enter your password.'
      );
      setEmptyLoginField('password');
      soundEffects.playWrongSound();
      return;
    }

    setIsLoading(true);
    try {
      const res = await login({ username: trimmedUser, password });
      if (res.success) {
        soundEffects.playLevelUp();
        router.replace('/home');
      } else {
        soundEffects.playWrongSound();
        setErrorMessage(res.error || 'Invalid username/email or password.');
      }
    } catch {
      soundEffects.playWrongSound();
      setErrorMessage('Unable to connect to the server. Please check your network connection.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleContinueAsGuest = () => {
    soundEffects.playBubblePop();
    setShowGuestModal(true);
  };

  const handleConfirmGuest = async (childName: string, selectedAge: AgeGroup, avatar: string) => {
    setShowGuestModal(false);
    // The guest just answered the welcome popup here, so Home must not ask again (even if the name was skipped).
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
            <LinearGradient id="loginBgGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#CDEEFF" stopOpacity="1" />
              <Stop offset="35%" stopColor="#E8F7FF" stopOpacity="1" />
              <Stop offset="70%" stopColor="#FFF6EA" stopOpacity="1" />
              <Stop offset="100%" stopColor="#FFF3E4" stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#loginBgGrad)" />

          {/* Playful floating bubbles in the approved palette */}
          <Circle cx="12%" cy="15%" r="48" fill={kidPalette.sky} fillOpacity="0.18" />
          <Circle cx="88%" cy="12%" r="64" fill={kidPalette.sun} fillOpacity="0.2" />
          <Circle cx="92%" cy="80%" r="56" fill={kidPalette.lavender} fillOpacity="0.18" />
          <Circle cx="10%" cy="88%" r="44" fill={kidPalette.mint} fillOpacity="0.2" />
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
              <GlobeIcon size={15} color="#5F5A8E" />
              <Text style={styles.langPillText}>
                {language === 'gu' ? 'ગુજરાતી' : language === 'hi' ? 'हिन्दी' : 'English'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Animated Header Badge */}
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
                <AuthBadgeLockIcon size={38} />
              </View>
            </Animated.View>

            <Text style={styles.title}>{t('auth.loginTitle')}</Text>
            <Text style={styles.subtitle}>{t('auth.loginSubtitle')}</Text>
          </Animated.View>

          {/* Card Form */}
          <Animated.View
            style={[
              styles.formCard,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            {/* Already Logged In Notice */}
            {isAuthenticated && (
              <View style={styles.alreadyLoggedInBanner}>
                <UserIcon size={16} color="#15803D" />
                <Text style={[styles.alreadyLoggedInText, { flex: 1, marginLeft: 6 }]}>
                  {currentUser?.username ? `Logged in as: ${currentUser.username}` : 'Logged In'}
                </Text>
                <TouchableOpacity
                  style={styles.logoutBannerBtn}
                  onPress={async () => {
                    soundEffects.playBubblePop();
                    await logoutUser();
                  }}
                  activeOpacity={0.8}
                >
                  <LogoutIcon size={14} color="#FFFFFF" strokeWidth={2.8} />
                  <Text style={styles.logoutBannerBtnText}>
                    {language === 'gu' ? 'લૉગ આઉટ' : language === 'hi' ? 'लॉग आउट' : 'Log Out'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Error Message Banner */}
            <AuthErrorBanner message={localizedError} testID="login-error-banner" />

            <WebForm testID="login-form">
            {/* Username or Email Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>{t('auth.usernameOrEmail')}</Text>
              <View style={[styles.inputContainer, isUserFieldError && styles.inputContainerError]}>
                <View style={styles.fieldIconWrap}><AuthUserIcon size={20} color={isUserFieldError ? '#E11D48' : '#5F5A8E'} /></View>
                <TextInput
                  style={styles.textInput}
                  placeholder={
                    language === 'gu'
                      ? 'યુઝરનેમ અથવા ઈમેલ'
                      : language === 'hi'
                      ? 'उपयोगकर्ता नाम या ईमेल'
                      : 'e.g. sarah_parent or sarah@email.com'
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
                  returnKeyType="next"
                />
              </View>
            </View>

            {/* Password Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>{t('auth.password')}</Text>
              <View style={[styles.inputContainer, isPasswordFieldError && styles.inputContainerError]}>
                <View style={styles.fieldIconWrap}><AuthLockIcon size={20} color={isPasswordFieldError ? '#E11D48' : '#5F5A8E'} /></View>
                <TextInput
                  style={styles.textInput}
                  placeholder={
                    language === 'gu'
                      ? 'તમારો પાસવર્ડ દાખલ કરો'
                      : language === 'hi'
                      ? 'अपना पासवर्ड दर्ज करें'
                      : 'Enter your password'
                  }
                  placeholderTextColor="#7C77A8"
                  value={password}
                  autoComplete="current-password"
                  textContentType="password"
                  onChangeText={(text) => {
                    setPassword(text);
                    if (errorMessage) setErrorMessage('');
                  }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={handleLogin}
                />
                <TouchableOpacity
                  style={styles.eyeBtn}
                  onPress={() => setShowPassword(!showPassword)}
                  activeOpacity={0.7}
                  hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <AuthEyeOpenIcon size={20} color={kidTones.sky.edge} /> : <AuthEyeClosedIcon size={20} color="#7C77A8" />}
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={styles.forgotLinkBtn}
                onPress={() => {
                  soundEffects.playBubblePop();
                  setForgotStep('request');
                  setResetIdentifier(username);
                  setResetOtp('');
                  setNewResetPassword('');
                  setConfirmResetPassword('');
                  setForgotErrorMsg('');
                  setForgotStatusMsg('');
                  setShowForgotModal(true);
                }}
                activeOpacity={0.75}
              >
                <Text style={styles.forgotLinkText}>
                  {language === 'gu'
                    ? 'પાસવર્ડ ભૂલી ગયા?'
                    : language === 'hi'
                    ? 'पासवर्ड भूल गए?'
                    : 'Forgot Password?'}
                </Text>
              </TouchableOpacity>
            </View>
            </WebForm>

            {/* Submit Button */}
            <View style={styles.btnWrapper}>
              {isLoading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color={kidTones.sky.edge} />
                  <Text style={styles.loadingText}>{t('auth.loggingIn')}</Text>
                </View>
              ) : (
                <PurpleGradientButton
                  title={t('auth.loginBtn')}
                  onPress={handleLogin}
                  height={56}
                  borderRadius={28}
                  id="login-btn-grad"
                  tone="mint"
                />
              )}
            </View>

            {GOOGLE_WEB_CLIENT_ID ? (
            <TouchableOpacity
              disabled={isLoading}
              onPress={handleGoogleSignIn}
              activeOpacity={0.85}
              style={styles.googleButton}
            >
              <Text style={styles.googleBadge}>G</Text>
              <Text style={styles.googleButtonText}>
                {language === 'gu'
                  ? 'Google સાથે આગળ વધો'
                  : language === 'hi'
                  ? 'Google से जारी रखें'
                  : 'Continue with Google'}
              </Text>
            </TouchableOpacity>
            ) : null}

            {/* Register Link */}
            <View style={styles.switchAuthRow}>
              <Text style={styles.switchAuthPrompt}>{t('auth.dontHaveAccount')}</Text>
              <TouchableOpacity
                disabled={isLoading}
                onPress={() => {
                  soundEffects.playBubblePop();
                  router.push('/register');
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.switchAuthLink}>{t('auth.registerBtn')}</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>

          {/* Continue as Guest Button */}
          <ClayButton
            tone="white"
            size="sm"
            sound={false}
            disabled={isLoading}
            style={styles.guestButton}
            onPress={handleContinueAsGuest}
            icon={<UserIcon size={18} color={kidPalette.inkSoft} />}
            title={
              language === 'gu'
                ? 'હમણાં માટે મહેમાન તરીકે રમો'
                : language === 'hi'
                ? 'अभी के लिए अतिथि के रूप में खेलें'
                : 'Play as Guest for Now'
            }
            textStyle={styles.guestButtonText}
          />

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
        onConfirm={handleConfirmGuest}
        onCancel={() => setShowGuestModal(false)}
      />

      <Modal
        visible={showForgotModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowForgotModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {language === 'gu'
                ? 'પાસવર્ડ રીસેટ કરો'
                : language === 'hi'
                ? 'पासवर्ड रीसेट करें'
                : 'Reset Parent Password'}
            </Text>

            <AuthErrorBanner message={forgotErrorMsg ? localizeAuthError(forgotErrorMsg, language) : ''} style={{ marginBottom: 12 }} />

            {forgotStatusMsg ? (
              <View style={styles.modalSuccessBox}>
                <Text style={styles.modalSuccessText}>{forgotStatusMsg}</Text>
              </View>
            ) : null}

            {forgotStep === 'request' ? (
              <>
                <Text style={styles.modalDesc}>
                  {language === 'gu'
                    ? 'તમારું રજિસ્ટર્ડ ઈમેલ અથવા યુઝરનેમ દાખલ કરો. અમે ૬-અંકનો OTP મોકલીશું.'
                    : language === 'hi'
                    ? 'अपना पंजीकृत ईमेल या उपयोगकर्ता नाम दर्ज करें। हम 6-अंकों का OTP भेजेंगे।'
                    : 'Enter your registered email or username to receive a 6-digit OTP.'}
                </Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder={language === 'gu' ? 'ઈમેલ અથવા યુઝરનેમ' : language === 'hi' ? 'ईमेल या उपयोगकर्ता नाम' : 'Email or username'}
                  placeholderTextColor="#7C77A8"
                  value={resetIdentifier}
                  onChangeText={setResetIdentifier}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <ClayButton
                  tone="sky"
                  size="md"
                  disabled={forgotLoading}
                  onPress={async () => {
                    if (!resetIdentifier.trim()) {
                      setForgotErrorMsg('Please enter your email or username.');
                      return;
                    }
                    setForgotLoading(true);
                    setForgotErrorMsg('');
                    const res = await authService.requestPasswordReset(resetIdentifier);
                    setForgotLoading(false);
                    if (res.success) {
                      setForgotStatusMsg(res.message || 'If an account with a registered email exists, a 6-digit OTP has been sent.');
                      setForgotStep('verify');
                    } else {
                      setForgotErrorMsg(res.error || 'Could not send OTP.');
                    }
                  }}
                  title={
                    forgotLoading
                      ? 'Sending...'
                      : language === 'gu'
                      ? 'OTP મોકલો'
                      : language === 'hi'
                      ? 'OTP भेजें'
                      : 'Send 6-Digit OTP'
                  }
                />
              </>
            ) : forgotStep === 'verify' ? (
              <>
                <View style={styles.modalAccountRow}>
                  <Text style={styles.modalAccountLabel} numberOfLines={1}>
                    {(() => {
                      const clean = resetIdentifier.trim();
                      if (!clean) {
                        return language === 'gu'
                          ? 'ઈમેલ/યુઝરનેમ દાખલ કરો'
                          : language === 'hi'
                          ? 'ईमेल/यूज़रनेम दर्ज करें'
                          : 'No email/username';
                      }
                      if (!clean.includes('@')) return clean;
                      const [local, domain] = clean.split('@', 2);
                      const maskedLocal = `${local.slice(0, local.length <= 2 ? 1 : 2)}${'x'.repeat(Math.max(3, local.length - 2))}`;
                      if (!domain.includes('.')) return `${maskedLocal}@${domain}`;
                      const lastDot = domain.lastIndexOf('.');
                      const domName = domain.slice(0, lastDot);
                      const tld = domain.slice(lastDot + 1);
                      const maskedDom = `${domName.slice(0, domName.length <= 2 ? 1 : 2)}${'x'.repeat(Math.max(3, domName.length - 2))}.${tld}`;
                      return `${maskedLocal}@${maskedDom}`;
                    })()}
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      setForgotErrorMsg('');
                      setForgotStatusMsg('');
                      setForgotStep('request');
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.modalEditLink}>
                      {language === 'gu' ? 'બદલો (Edit)' : language === 'hi' ? 'बदलें (Edit)' : 'Edit'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <TextInput
                  style={styles.modalInput}
                  placeholder={language === 'gu' ? '૬-અંકનો OTP દાખલ કરો' : language === 'hi' ? '6-अंकों का OTP दर्ज करें' : 'Enter 6-digit OTP'}
                  placeholderTextColor="#7C77A8"
                  value={resetOtp}
                  onChangeText={(val) => {
                    setResetOtp(val.replace(/[^0-9]/g, '').slice(0, 6));
                    if (forgotErrorMsg) setForgotErrorMsg('');
                  }}
                  keyboardType="number-pad"
                  maxLength={6}
                />

                <ClayButton
                  tone="sky"
                  size="md"
                  disabled={forgotLoading}
                  onPress={async () => {
                    if (!resetIdentifier.trim()) {
                      setForgotErrorMsg('Please tap Edit and enter your email or username first.');
                      return;
                    }
                    if (resetOtp.trim().length !== 6) {
                      setForgotErrorMsg('Please enter the 6-digit OTP.');
                      return;
                    }
                    setForgotLoading(true);
                    setForgotErrorMsg('');
                    const res = await authService.verifyPasswordResetOtp({
                      otp: resetOtp,
                      identifier: resetIdentifier,
                    });
                    setForgotLoading(false);
                    if (res.success) {
                      setForgotStatusMsg(res.message || 'OTP verified. Enter your new password.');
                      setForgotStep('newPassword');
                    } else {
                      setForgotErrorMsg(res.error || 'Incorrect or expired OTP.');
                    }
                  }}
                  title={
                    forgotLoading
                      ? 'Verifying...'
                      : language === 'gu'
                      ? 'OTP ચકાસો'
                      : language === 'hi'
                      ? 'OTP सत्यापित करें'
                      : 'Verify OTP'
                  }
                />
              </>
            ) : (
              <>
                <TextInput
                  style={styles.modalInput}
                  placeholder={language === 'gu' ? 'નવો પાસવર્ડ (૬+ અક્ષરો)' : language === 'hi' ? 'नया पासवर्ड (6+ अक्षर)' : 'New password (min 6 chars)'}
                  placeholderTextColor="#7C77A8"
                  value={newResetPassword}
                  onChangeText={(val) => {
                    setNewResetPassword(val);
                    if (forgotErrorMsg) setForgotErrorMsg('');
                  }}
                  secureTextEntry
                  autoCapitalize="none"
                />
                <TextInput
                  style={styles.modalInput}
                  placeholder={language === 'gu' ? 'નવો પાસવર્ડ ફરીથી દાખલ કરો' : language === 'hi' ? 'नया पासवर्ड फिर से दर्ज करें' : 'Confirm new password'}
                  placeholderTextColor="#7C77A8"
                  value={confirmResetPassword}
                  onChangeText={(val) => {
                    setConfirmResetPassword(val);
                    if (forgotErrorMsg) setForgotErrorMsg('');
                  }}
                  secureTextEntry
                  autoCapitalize="none"
                />
                <ClayButton
                  tone="mint"
                  size="md"
                  disabled={forgotLoading}
                  onPress={async () => {
                    if (newResetPassword.length < 8) {
                      setForgotErrorMsg(
                        language === 'gu'
                          ? 'પાસવર્ડ ઓછામાં ઓછા ૮ અક્ષરનો હોવો જોઈએ.'
                          : language === 'hi'
                            ? 'पासवर्ड कम से कम ८ अक्षरों का होना चाहिए।'
                            : 'Password must be at least 8 characters.'
                      );
                      return;
                    }
                    if (newResetPassword !== confirmResetPassword) {
                      setForgotErrorMsg('Passwords do not match.');
                      return;
                    }
                    setForgotLoading(true);
                    setForgotErrorMsg('');
                    const res = await authService.confirmPasswordReset({
                      otp: resetOtp,
                      newPassword: newResetPassword,
                      identifier: resetIdentifier,
                    });
                    setForgotLoading(false);
                    if (res.success) {
                      setShowForgotModal(false);
                      setErrorMessage('');
                      setPassword('');
                    } else {
                      setForgotErrorMsg(res.error || 'Could not reset password.');
                    }
                  }}
                  title={
                    forgotLoading
                      ? 'Updating...'
                      : language === 'gu'
                      ? 'નવો પાસવર્ડ સેટ કરો'
                      : language === 'hi'
                      ? 'नया पासवर्ड सेट करें'
                      : 'Set New Password'
                  }
                />
                <TouchableOpacity
                  style={styles.modalSwitchBtn}
                  onPress={() => {
                    setForgotErrorMsg('');
                    setForgotStep('request');
                  }}
                >
                  <Text style={styles.modalSwitchText}>
                    {language === 'gu' ? 'પાછા જાઓ' : language === 'hi' ? 'वापस जाएं' : 'Back to Request'}
                  </Text>
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setShowForgotModal(false)}
            >
              <Text style={styles.modalCloseText}>
                {language === 'gu' ? 'બંધ કરો' : language === 'hi' ? 'बंद करें' : 'Cancel'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: kidPalette.tintSky,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 36,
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
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
    color: kidTones.sky.text,
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  badgeWrap: {
    marginBottom: 12,
  },
  badgeInner: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: kidTones.sun.edge,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 4,
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  badgeIcon: {
    fontSize: 34,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: '#2B2757',
    textAlign: 'center',
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#5F5A8E',
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 16,
  },
  formCard: {
    ...claySurface('plain', 3),
    paddingHorizontal: 22,
    paddingVertical: 26,
    marginBottom: 20,
    backgroundColor: '#FFF9F0',
    borderColor: '#FFFFFF',
    borderBottomWidth: 8,
    borderBottomColor: '#E8D3B4',
    borderRadius: 30,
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
  errorText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#DC2626',
    lineHeight: 21,
  },
  inputGroup: {
    marginBottom: 18,
  },
  inputLabel: {
    fontSize: 15,
    fontWeight: '900',
    color: '#2B2757',
    marginBottom: 7,
    marginLeft: 2,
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
  btnWrapper: {
    marginTop: 8,
    marginBottom: 18,
  },
  googleButton: {
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 18,
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  googleBadge: {
    fontSize: 17,
    fontWeight: '800',
    color: '#4285F4',
  },
  googleButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2B2757',
  },
  loadingContainer: {
    height: 56,
    borderRadius: 28,
    backgroundColor: kidTones.sky.tint,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 15,
    fontWeight: '700',
    color: kidTones.sky.text,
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
    color: kidTones.sky.text,
    textDecorationLine: 'underline',
  },
  guestButton: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 340,
  },
  guestButtonText: {
    fontSize: 15,
    fontWeight: '500',
    color: kidPalette.inkSoft,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#DC2626',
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
  forgotLinkBtn: {
    alignSelf: 'flex-end',
    marginTop: 6,
    paddingVertical: 2,
  },
  forgotLinkText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0284C7',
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    gap: 12,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#2B2757',
    textAlign: 'center',
  },
  modalDesc: {
    fontSize: 15,
    lineHeight: 20,
    color: '#5F5A8E',
    textAlign: 'center',
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E3D8F1',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: '#2B2757',
  },
  modalErrorBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  modalErrorText: {
    fontSize: 15,
    color: '#DC2626',
    fontWeight: '700',
    textAlign: 'center',
  },
  modalSuccessBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  modalSuccessText: {
    fontSize: 15,
    color: '#15803D',
    fontWeight: '700',
    textAlign: 'center',
  },
  modalSwitchBtn: {
    paddingVertical: 4,
    alignItems: 'center',
  },
  modalSwitchText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0284C7',
    textDecorationLine: 'underline',
  },
  modalCloseBtn: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  modalCloseText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#5F5A8E',
  },
  modalAccountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    gap: 10,
    borderBottomWidth: 4,
    borderBottomColor: '#E6DCF2',
  },
  modalAccountLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#3D3870',
  },
  modalEditLink: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0284C7',
    textDecorationLine: 'underline',
  },
});

