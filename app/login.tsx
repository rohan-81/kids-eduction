import { accessibilityText } from '../src/localization/accessibility';
import {
  AuthUserIcon,
  AuthLockIcon,
  AuthEyeOpenIcon,
  AuthEyeClosedIcon,
  AuthHeadline,
  AuthHero,
  AuthTabs,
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
  Modal,
  useWindowDimensions,
} from 'react-native';
import { ScriptText as Text } from '../src/components/home/ScriptText';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { useRouter, Href } from 'expo-router';
import * as Linking from 'expo-linking';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { CloudIcon, GhostButton, PeachButton } from '../src/components/cloud';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { cloudColors, cloudFont, cloudShadow, cloudSpace } from '../src/theme/cloudTheme';
import { useReduceMotion } from '../src/hooks/useReduceMotion';
import { soundEffects } from '../src/services/soundEffects';
import { GuestNameModal } from '../src/components/common/GuestNameModal';
import { AuthErrorBanner } from '../src/components/common/AuthErrorBanner';
import { WebForm } from '../src/components/common/WebForm';
import { UserIcon, LogoutIcon } from '../src/components/fun';
import { AgeGroup } from '../src/types';
import { localizeAuthError } from '../src/utils/authErrorTranslators';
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
  const reduceMotion = useReduceMotion();
  const { height: windowHeight } = useWindowDimensions();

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

  // Badge shrinks on short phones so every button stays on the first screen.
  const heroSize = Math.round(Math.max(96, Math.min(164, windowHeight * 0.18)));

  if (!isAppLoading && isAuthenticated) {
    return null;
  }

  return (
    <SafeAreaView style={styles.safeContainer} edges={['top', 'bottom']}>
      <AppGlobalBackground id="loginBgGrad" />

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
                  transform: reduceMotion ? [] : [{ translateY: floatAnim }],
                },
              ]}
            >
              <AuthHero size={heroSize} />
            </Animated.View>

            <AuthHeadline title={t('auth.loginTitle')} />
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
            <AuthTabs
              active="login"
              loginLabel={t('auth.loginBtn')}
              registerLabel={t('auth.registerBtn')}
              disabled={isLoading}
              onSwitch={() => {
                soundEffects.playBubblePop();
                router.push('/register');
              }}
            />

            {/* Already Logged In Notice */}
            {isAuthenticated && (
              <View style={styles.alreadyLoggedInBanner}>
                <UserIcon size={16} color="#2FA472" />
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
              <View style={[styles.inputContainer, isUserFieldError && styles.inputContainerError]}>
                <View style={styles.fieldIconWrap}><AuthUserIcon size={20} color={isUserFieldError ? cloudColors.heart : cloudColors.hint} /></View>
                <TextInput
                  style={styles.textInput}
                  placeholder={
                    language === 'gu'
                      ? 'યુઝરનેમ અથવા ઈમેલ'
                      : language === 'hi'
                      ? 'उपयोगकर्ता नाम या ईमेल'
                      : 'e.g. sarah_parent or sarah@email.com'
                  }
                  placeholderTextColor={cloudColors.hint}
                  accessibilityLabel={t('auth.usernameOrEmail')}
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
              <View style={[styles.inputContainer, isPasswordFieldError && styles.inputContainerError]}>
                <View style={styles.fieldIconWrap}><AuthLockIcon size={20} color={isPasswordFieldError ? cloudColors.heart : cloudColors.hint} /></View>
                <TextInput
                  style={styles.textInput}
                  placeholder={
                    language === 'gu'
                      ? 'તમારો પાસવર્ડ દાખલ કરો'
                      : language === 'hi'
                      ? 'अपना पासवर्ड दर्ज करें'
                      : 'Enter your password'
                  }
                  placeholderTextColor={cloudColors.hint}
                  accessibilityLabel={t('auth.password')}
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
                  {showPassword ? <AuthEyeOpenIcon size={20} color={cloudColors.indigoBottom} /> : <AuthEyeClosedIcon size={20} color={cloudColors.hint} />}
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
                  <ActivityIndicator size="small" color={cloudColors.indigoBottom} />
                  <Text style={styles.loadingText}>{t('auth.loggingIn')}</Text>
                </View>
              ) : (
                <PeachButton
                  label={t('auth.loginBtn')}
                  onPress={handleLogin}
                  trailingIcon="arrowRight"
                  fullWidth
                />
              )}
            </View>

            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text style={styles.orText}>{language === 'gu' ? 'અથવા' : language === 'hi' ? 'या' : 'or continue with'}</Text>
              <View style={styles.orLine} />
            </View>

            {/* Google + Continue as Guest */}
            {GOOGLE_WEB_CLIENT_ID ? (
              <Text style={styles.googleConsentText} onPress={() => router.push('/privacy' as Href)}>
                {language === 'gu'
                  ? 'Google થી આગળ વધીને તમે ખાતરી આપો છો કે તમે ૧૮+ વર્ષનાં માતા-પિતા/વાલી છો અને પ્રાઇવસી પોલિસી સાથે સંમત છો.'
                  : language === 'hi'
                  ? 'Google से आगे बढ़कर आप पुष्टि करते हैं कि आप 18+ माता-पिता/अभिभावक हैं और गोपनीयता नीति से सहमत हैं।'
                  : 'By continuing with Google you confirm you are a parent or guardian aged 18+ and agree to the Privacy Policy.'}
              </Text>
            ) : null}
            <View style={styles.altRow}>
              {GOOGLE_WEB_CLIENT_ID ? (
                <TouchableOpacity
                    disabled={isLoading}
                    onPress={handleGoogleSignIn}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    style={[styles.altHalf, styles.googleButton]}
                    accessibilityLabel={
                      language === 'gu'
                        ? 'Google સાથે આગળ વધો'
                        : language === 'hi'
                        ? 'Google से जारी रखें'
                        : 'Continue with Google'
                    }
                >
                  <Text style={styles.googleBadge}>G</Text>
                  <Text style={styles.googleButtonText}>Google</Text>
                </TouchableOpacity>
              ) : null}
              <View style={styles.altHalf}>
                <GhostButton
                  disabled={isLoading}
                  style={styles.guestButton}
                  onPress={handleContinueAsGuest}
                  icon={<UserIcon size={18} color={cloudColors.navy} />}
                  fullWidth
                  label={
                    language === 'gu'
                      ? 'હમણાં માટે મહેમાન તરીકે રમો'
                      : language === 'hi'
                      ? 'अभी के लिए अतिथि के रूप में खेलें'
                      : 'Play as Guest for Now'
                  }
                />
              </View>
            </View>
          </Animated.View>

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
                  placeholderTextColor={cloudColors.hint}
                  value={resetIdentifier}
                  onChangeText={setResetIdentifier}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <PeachButton
                  fullWidth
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
                  label={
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
                  placeholderTextColor={cloudColors.hint}
                  value={resetOtp}
                  onChangeText={(val) => {
                    setResetOtp(val.replace(/[^0-9]/g, '').slice(0, 6));
                    if (forgotErrorMsg) setForgotErrorMsg('');
                  }}
                  keyboardType="number-pad"
                  maxLength={6}
                />

                <PeachButton
                  fullWidth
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
                  label={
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
                  placeholderTextColor={cloudColors.hint}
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
                  placeholderTextColor={cloudColors.hint}
                  value={confirmResetPassword}
                  onChangeText={(val) => {
                    setConfirmResetPassword(val);
                    if (forgotErrorMsg) setForgotErrorMsg('');
                  }}
                  secureTextEntry
                  autoCapitalize="none"
                />
                <PeachButton
                  fullWidth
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
                  label={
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
  googleConsentText: { fontSize: 12, lineHeight: 18, textAlign: 'center', color: '#5B6180', marginBottom: 8 },
  ...authCloudStyles,
  alreadyLoggedInBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cloudColors.mint,
    borderRadius: 20,
    padding: 10,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  alreadyLoggedInText: { ...cloudFont('bold'), fontSize: 14, color: cloudColors.navy },
  logoutBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: cloudColors.navy,
  },
  logoutBannerBtnText: { ...cloudFont('bold'), fontSize: 13, color: '#FFFFFF' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: cloudColors.dim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: cloudColors.popupBottom,
    borderRadius: 38,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    padding: 24,
    gap: 12,
    ...cloudShadow.popup,
  },
  modalTitle: { ...cloudFont('extrabold'), fontSize: 22, color: cloudColors.navy, textAlign: 'center' },
  modalDesc: { ...cloudFont('medium'), fontSize: 15, lineHeight: 22, color: cloudColors.grey, textAlign: 'center' },
  modalInput: {
    ...cloudFont('semibold'),
    minHeight: 58,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#ECE9FB',
    paddingHorizontal: 16,
    fontSize: 16,
    color: cloudColors.navy,
  },
  modalSuccessBox: { backgroundColor: cloudColors.mint, borderRadius: 18, padding: 12 },
  modalSuccessText: { ...cloudFont('semibold'), fontSize: 14, color: cloudColors.navy, textAlign: 'center' },
  modalAccountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: cloudColors.lav,
    borderRadius: 18,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  modalAccountLabel: { ...cloudFont('semibold'), flex: 1, fontSize: 15, color: cloudColors.navy },
  modalEditLink: { ...cloudFont('bold'), fontSize: 14, color: cloudColors.indigoBottom },
  modalSwitchBtn: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  modalSwitchText: { ...cloudFont('bold'), fontSize: 14, color: cloudColors.indigoBottom },
  modalCloseBtn: { alignSelf: 'center', minHeight: 48, justifyContent: 'center', paddingHorizontal: 18 },
  modalCloseText: { ...cloudFont('bold'), fontSize: 15, color: cloudColors.grey },
});
