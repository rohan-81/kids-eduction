import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ClayToneName } from '../../theme/clayTheme';
import { cloudColors, cloudFont, cloudFontFor, cloudShadow } from '../../theme/cloudTheme';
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

/** One keypad key: white glass with navy digits; the check key is navy, delete is a quiet ghost key. */
const Key: React.FC<{ label?: string; glyph?: 'backspace' | 'check'; tone: ClayToneName; onPress: () => void; a11y: string }> = ({
  label,
  glyph,
  tone,
  onPress,
  a11y,
}) => {
  const press = useRef(new Animated.Value(0)).current;
  const scale = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] });
  // `tone` is kept for API compatibility; the look follows the key's role.
  void tone;
  const kind = glyph === 'check' ? 'navy' : glyph === 'backspace' ? 'ghost' : 'glass';
  const ink = kind === 'navy' ? '#FFFFFF' : kind === 'ghost' ? cloudColors.grey : cloudColors.navy;
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => Animated.timing(press, { toValue: 1, duration: 90, useNativeDriver: useNative }).start()}
      onPressOut={() => Animated.spring(press, { toValue: 0, damping: 14, stiffness: 260, useNativeDriver: useNative }).start()}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={[styles.keyWrap, webStyle({ cursor: 'pointer', userSelect: 'none' })]}
    >
      <Animated.View
        style={[
          styles.keyFace,
          kind === 'navy' ? styles.keyNavy : kind === 'ghost' ? styles.keyGhost : styles.keyGlass,
          { transform: [{ scale }] },
        ]}
      >
        {glyph ? (
          <Glyph name={glyph} size={24} color={ink} strokeWidth={2.6} />
        ) : (
          <Text style={[styles.keyText, cloudFontFor(label, 'bold'), { color: ink }]}>{label}</Text>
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
      <Text style={[styles.reason, cloudFont('medium', language)]}>
        {reason ||
          tr(language, {
            gu: 'બાળકો આકસ્મિક ફેરફાર ન કરે તે માટે આ સવાલનો જવાબ આપો:',
            hi: 'बच्चे गलती से बदलाव न करें, इसलिए इस सवाल का जवाब दें:',
            en: 'Grown-ups only! Solve this to continue:',
          })}
      </Text>

      <Animated.View style={[styles.questionCard, { transform: [{ translateX }] }]}>
        <Text
          style={[styles.questionText, cloudFont('extrabold', language)]}
          accessibilityLabel={`${challenge.a} ${challenge.op === '+' ? 'plus' : 'times'} ${challenge.b}`}
        >
          {formatNumberDigits(challenge.a, language)} {challenge.op === '+' ? '+' : '×'} {formatNumberDigits(challenge.b, language)} = ?
        </Text>
      </Animated.View>

      <View style={[styles.display, error && styles.displayError]}>
        <Text style={[styles.displayText, cloudFont(answer ? 'extrabold' : 'semibold', language), !answer && styles.displayPlaceholder]}>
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
          icon={<Glyph name="back" size={18} color={cloudColors.navy} />}
          title={cancelLabel || tr(language, { gu: 'રદ કરો', hi: 'रद्द करें', en: 'Cancel' })}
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
    gap: 12,
  },
  reason: {
    fontSize: 15,
    color: cloudColors.grey,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 4,
  },
  // Big white glass question card
  questionCard: {
    width: '100%',
    maxWidth: 300,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    paddingVertical: 16,
    alignItems: 'center',
    ...cloudShadow.small,
  },
  questionText: {
    fontSize: 34,
    color: cloudColors.navy,
    letterSpacing: 1,
  },
  // Answer field: white, indigo focus ring
  display: {
    width: '60%',
    maxWidth: 196,
    minHeight: 58,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: cloudColors.indigo,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 0px 0px 4px rgba(124,121,230,0.18)',
  },
  displayError: {
    backgroundColor: cloudColors.errorTint,
    borderColor: cloudColors.heart,
    boxShadow: '0px 0px 0px 4px rgba(255,107,129,0.18)',
  },
  displayText: {
    fontSize: 26,
    color: cloudColors.navy,
    letterSpacing: 2,
  },
  displayPlaceholder: {
    fontSize: 16,
    color: cloudColors.hint,
    letterSpacing: 0,
  },
  errorText: {
    fontSize: 15,
    color: '#D9435E',
    textAlign: 'center',
  },
  keypad: {
    width: '100%',
    maxWidth: 300,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  keypadLocked: {
    opacity: 0.4,
  },
  keyWrap: {
    width: '31%',
    height: 56,
  },
  keyFace: {
    flex: 1,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyGlass: {
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.chip,
  },
  keyNavy: {
    backgroundColor: cloudColors.navy,
    ...cloudShadow.navy,
  },
  keyGhost: {
    backgroundColor: 'transparent',
  },
  keyText: {
    fontSize: 24,
  },
  cancel: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 300,
    marginTop: 6,
  },
});
