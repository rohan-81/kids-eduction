import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { clayInk, clayTones, type ClayToneName } from '../../theme/clayTheme';

const KEY_LIP = 5;
const KEY_FONT = Platform.OS === 'web' ? '"Baloo 2", "Noto Sans Gujarati", "Noto Sans Devanagari", "Shruti", sans-serif' : undefined;
import { soundEffects } from '../../services/soundEffects';
import {
  createGateChallenge,
  checkGateAnswer,
  GateChallenge,
  getGateLockRemainingMs,
  loadGateLockout,
  registerGateFailure,
  registerGateSuccess,
} from '../../utils/parentGate';
import { formatNumberDigits } from '../../utils/languageData';
import { AppLanguage } from '../../types';
import { Glyph } from './KidIcons';
import { KidModal } from './KidModal';
import { ClayButton } from '../clay/ClayButton';
import { webStyle } from '../../utils/webStyle';

const useNative = Platform.OS !== 'web';
type Tri = { gu: string; hi: string; en: string };
const tr = (lang: AppLanguage, s: Tri) => (lang === 'gu' ? s.gu : lang === 'hi' ? s.hi : s.en);

/** One tactile clay keypad key: rim light on top, darker lip below, squashes when pressed. */
const Key: React.FC<{ label?: string; glyph?: 'backspace' | 'check'; tone: ClayToneName; onPress: () => void; a11y: string }> = ({
  label,
  glyph,
  tone,
  onPress,
  a11y,
}) => {
  const t = clayTones[tone];
  const press = useRef(new Animated.Value(0)).current;
  const translateY = press.interpolate({ inputRange: [0, 1], outputRange: [0, KEY_LIP - 1] });
  const scale = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] });
  const dark = tone === 'white' || tone === 'yellow' || tone === 'sky' || tone === 'green' || tone === 'orange';
  const ink = dark ? (tone === 'white' ? clayInk.ink : t.ink) : '#FFFFFF';
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => Animated.timing(press, { toValue: 1, duration: 60, useNativeDriver: useNative }).start()}
      onPressOut={() => Animated.spring(press, { toValue: 0, friction: 4, tension: 180, useNativeDriver: useNative }).start()}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={[styles.keyWrap, webStyle({ cursor: 'pointer', userSelect: 'none' })]}
    >
      <View style={[styles.keyLip, { backgroundColor: t.d }]} />
      <Animated.View
        style={[
          styles.keyFace,
          { backgroundColor: t.c, borderTopColor: t.hi, transform: [{ translateY }, { scale }] },
        ]}
      >
        <View pointerEvents="none" style={styles.keyGloss} />
        {glyph ? (
          <Glyph name={glyph} size={24} color={ink} strokeWidth={2.8} />
        ) : (
          <Text
            style={[
              styles.keyText,
              { color: ink },
              !dark && { textShadowColor: t.d, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 1 },
            ]}
          >
            {label}
          </Text>
        )}
      </Animated.View>
    </Pressable>
  );
};

export interface ParentGateProps {
  language: AppLanguage;
  onSuccess: () => void;
  onCancel?: () => void;
  cancelLabel?: string;
  /** Explains what the parent is unlocking. */
  reason?: string;
}

/** Math-gate content (question card + keypad). Use inline or inside <ParentGateModal>. */
export const ParentGate: React.FC<ParentGateProps> = ({ language, onSuccess, onCancel, cancelLabel, reason }) => {
  const [challenge, setChallenge] = useState<GateChallenge>(() => createGateChallenge());
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState(false);
  const [lockSeconds, setLockSeconds] = useState(() => Math.ceil(getGateLockRemainingMs() / 1000));
  const shake = useRef(new Animated.Value(0)).current;
  const isLocked = lockSeconds > 0;

  // Restore a lockout persisted before the app was closed (audit P3).
  useEffect(() => {
    let alive = true;
    loadGateLockout().then((ms) => {
      if (alive && ms > 0) setLockSeconds(Math.ceil(ms / 1000));
    });
    return () => {
      alive = false;
    };
  }, []);

  // Count down the 30s lockout (also resumes correctly if the gate is reopened mid-lockout)
  useEffect(() => {
    if (!isLocked) return;
    const id = setInterval(() => {
      const secs = Math.ceil(getGateLockRemainingMs() / 1000);
      setLockSeconds(secs);
      if (secs <= 0) setError(false);
    }, 500);
    return () => clearInterval(id);
  }, [isLocked]);

  const fail = () => {
    soundEffects.playWrongSound();
    const lockMs = registerGateFailure();
    if (lockMs > 0) setLockSeconds(Math.ceil(lockMs / 1000));
    setError(true);
    setAnswer('');
    setChallenge(createGateChallenge()); // fresh question after every wrong attempt
    shake.setValue(0);
    Animated.sequence(
      [1, -1, 1, -1, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 55, useNativeDriver: useNative }))
    ).start();
  };

  const submit = () => {
    if (checkGateAnswer(challenge, answer)) {
      registerGateSuccess();
      soundEffects.playTadaaa();
      setError(false);
      setAnswer('');
      onSuccess();
    } else {
      fail();
    }
  };

  const press = (k: string) => {
    if (getGateLockRemainingMs() > 0) return; // locked after too many wrong answers
    soundEffects.playBubblePop();
    setError(false);
    if (k === 'del') setAnswer((a) => a.slice(0, -1));
    else if (k === 'ok') submit();
    else setAnswer((a) => (a.length < 3 ? a + k : a));
  };

  const translateX = shake.interpolate({ inputRange: [-1, 1], outputRange: [-10, 10] });

  return (
    <View style={styles.gate}>
      <Text style={styles.reason}>
        {reason ||
          tr(language, {
            gu: 'બાળકો આકસ્મિક ફેરફાર ન કરે તે માટે આ સવાલનો જવાબ આપો:',
            hi: 'बच्चे गलती से बदलाव न करें, इसलिए इस सवाल का जवाब दें:',
            en: 'Grown-ups only! Solve this to continue:',
          })}
      </Text>

      <Animated.View style={[styles.questionCard, { transform: [{ translateX }] }]}>
        <Text
          style={styles.questionText}
          accessibilityLabel={`${challenge.a} ${challenge.op === '+' ? 'plus' : 'times'} ${challenge.b}`}
        >
          {formatNumberDigits(challenge.a, language)} {challenge.op === '+' ? '+' : '×'} {formatNumberDigits(challenge.b, language)} = ?
        </Text>
      </Animated.View>

      <View style={[styles.display, error && styles.displayError]}>
        <Text style={[styles.displayText, !answer && styles.displayPlaceholder]}>
          {answer ? formatNumberDigits(parseInt(answer, 10), language) : tr(language, { gu: 'જવાબ', hi: 'उत्तर', en: 'Answer' })}
        </Text>
      </View>
      {isLocked ? (
        <Text style={styles.errorText} accessibilityLiveRegion="polite">
          {tr(language, {
            gu: `ઘણા ખોટા જવાબ! ${formatNumberDigits(lockSeconds, language)} સેકન્ડ રાહ જુઓ`,
            hi: `बहुत सारे गलत जवाब! ${formatNumberDigits(lockSeconds, language)} सेकंड रुकें`,
            en: `Too many tries! Wait ${lockSeconds} seconds`,
          })}
        </Text>
      ) : error ? (
        <Text style={styles.errorText}>
          {tr(language, { gu: 'ઓહ! નવો સવાલ અજમાવો', hi: 'ओह! नया सवाल आज़माएं', en: 'Oops! Try this new one' })}
        </Text>
      ) : null}

      <View style={[styles.keypad, isLocked && styles.keypadLocked]} pointerEvents={isLocked ? 'none' : 'auto'}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k, i) => (
          <Key key={k} label={formatNumberDigits(parseInt(k, 10), language)} tone={(['sky', 'yellow', 'green', 'purple', 'coral'] as ClayToneName[])[i % 5]} onPress={() => press(k)} a11y={k} />
        ))}
        <Key glyph="backspace" tone="white" onPress={() => press('del')} a11y="Delete" />
        <Key label={formatNumberDigits(0, language)} tone="sky" onPress={() => press('0')} a11y="0" />
        <Key glyph="check" tone="green" onPress={() => press('ok')} a11y="Submit" />
      </View>

      {onCancel ? (
        <ClayButton
          tone="white"
          size="sm"
          onPress={onCancel}
          style={styles.cancel}
          icon={<Glyph name="back" size={18} color={clayInk.sub} />}
          title={cancelLabel || tr(language, { gu: 'રદ કરો', hi: 'रद्द करें', en: 'Cancel' })}
          textStyle={{ color: clayInk.sub }}
        />
      ) : null}
    </View>
  );
};

/** Parental gate as a popup (🛡️ emblem). */
export const ParentGateModal: React.FC<ParentGateProps & { visible: boolean }> = ({ visible, ...props }) => (
  <KidModal
    visible={visible}
    emblem="🛡️"
    tone="sky"
    title={tr(props.language, { gu: 'વાલી સુરક્ષા', hi: 'अभिभावक सुरक्षा', en: 'Grown-ups Only' })}
    onClose={props.onCancel}
  >
    {visible ? <ParentGate {...props} /> : null}
  </KidModal>
);

const styles = StyleSheet.create({
  gate: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
  reason: {
    fontSize: 16,
    fontWeight: '800',
    color: clayInk.sub,
    textAlign: 'center',
    lineHeight: 23,
    paddingHorizontal: 4,
  },
  questionCard: {
    width: '100%',
    maxWidth: 260,
    backgroundColor: clayTones.purple.c,
    borderRadius: 22,
    borderTopWidth: 2,
    borderTopColor: clayTones.purple.hi,
    borderBottomWidth: 6,
    borderBottomColor: clayTones.purple.d,
    paddingVertical: 12,
    alignItems: 'center',
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 4,
  },
  questionText: {
    fontSize: 30,
    fontWeight: '900',
    fontFamily: KEY_FONT,
    color: '#FFFFFF',
    letterSpacing: 1,
    textShadowColor: clayTones.purple.d,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 1,
  },
  display: {
    width: '60%',
    maxWidth: 196,
    minHeight: 48,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 4,
    borderTopColor: '#EDE4F7',
    borderBottomWidth: 2,
    borderBottomColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  displayError: {
    backgroundColor: '#FFEDEA',
    borderTopColor: '#FFC7BE',
  },
  displayText: {
    fontSize: 24,
    fontWeight: '900',
    fontFamily: KEY_FONT,
    color: clayInk.ink,
    letterSpacing: 2,
  },
  displayPlaceholder: {
    fontSize: 16,
    fontWeight: '700',
    color: clayInk.faint,
    letterSpacing: 0,
  },
  errorText: {
    fontSize: 15,
    fontWeight: '800',
    color: clayTones.coral.d,
    textAlign: 'center',
  },
  keypad: {
    width: '100%',
    maxWidth: 252,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  keypadLocked: {
    opacity: 0.4,
  },
  keyWrap: {
    width: '31%',
    height: 48 + KEY_LIP,
  },
  keyLip: {
    position: 'absolute',
    top: KEY_LIP,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 16,
  },
  keyFace: {
    height: 48,
    borderRadius: 16,
    borderTopWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  keyGloss: {
    position: 'absolute',
    top: 5,
    left: 8,
    width: 18,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  keyText: {
    fontSize: 22,
    fontWeight: '900',
    fontFamily: KEY_FONT,
  },
  cancel: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 252,
    marginTop: 6,
  },
});
