import React, { useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import { CloudIcon, CloudText, GlassCard, PeachButton, RoundButton } from '../../src/components/cloud';
import { ParentGateModal, ShareIcon } from '../../src/components/fun';
import { Art, Deva, SanskritScreen, VoiceNote, useSanskritLang } from '../../src/components/sanskrit/kit';
import { useSanskritVoice } from '../../src/components/sanskrit/useSanskritVoice';
import { SUBHASHITAS, subhashitaIndexForDay } from '../../src/data/sanskrit';
import { cloudColors } from '../../src/theme/cloudTheme';
import { pronunciation } from '../../src/utils/sanskritText';

export default function Subhashit() {
  const { language, tr } = useSanskritLang();
  const voice = useSanskritVoice();
  const [gate, setGate] = useState(false);
  const [copied, setCopied] = useState(false);
  const s = SUBHASHITAS[subhashitaIndexForDay()];

  const share = async () => {
    setGate(false);
    const message = `${s.lines.join('\n')}\n\n${tr(s.thought)} ${tr(s.meaning)}\n\nClevo Kids`;
    try {
      if (Platform.OS === 'web' && !navigator.share) {
        await navigator.clipboard.writeText(message);
        setCopied(true);
      } else if (Platform.OS === 'web') await navigator.share({ text: message });
      else await Share.share({ message });
    } catch {
      // Closed without sharing.
    }
  };

  return (
    <SanskritScreen
      title={tr({ gu: 'આજનો સુવિચાર', hi: 'आज का सुविचार', en: 'Thought for today' })}
      sub={tr({ gu: 'સુભાષિત · રોજ નવું', hi: 'सुभाषित · रोज़ नया', en: 'Subhashita · new every day' })}
      footer={
        <>
          <VoiceNote muted={voice.muted} failed={voice.failed} />
          <View style={styles.footer}>
            <RoundButton tone="white" icon={voice.playing ? 'pause' : 'volume'} onPress={() => (voice.playing ? voice.stop() : voice.say(s.lines))} accessibilityLabel={tr({ gu: 'સુભાષિત સાંભળો', hi: 'सुभाषित सुनो', en: 'Hear the verse' })} />
            <View style={styles.grow}>
              <PeachButton
                fullWidth
                icon={copied ? 'check' : <ShareIcon size={20} color={cloudColors.navy} />}
                label={copied ? tr({ gu: 'કૉપિ થઈ ગયું', hi: 'कॉपी हो गया', en: 'Copied' }) : tr({ gu: 'મમ્મી-પપ્પા શેર કરે', hi: 'मम्मी-पापा शेयर करें', en: 'Parents can share' })}
                onPress={() => {
                  voice.stop();
                  setGate(true);
                }}
              />
            </View>
          </View>
        </>
      }
    >
      <GlassCard tint="sun" padding={16} radius={32} style={styles.card}>
        {s.lines.map((line, i) => {
          const sound = pronunciation(line, language);
          return (
            <View key={line} style={[styles.line, voice.at === i && styles.on]}>
              <Deva size={22} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
                {line}
              </Deva>
              {sound ? (
                <CloudText variant="small" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {sound}
                </CloudText>
              ) : null}
            </View>
          );
        })}
        <View style={styles.art}>
          {s.art.map((a) => (
            <Art key={a} art={a} size={112} />
          ))}
        </View>
        <View style={styles.thought}>
          <CloudText variant="title" align="center">
            {tr(s.thought)}
          </CloudText>
          <CloudText variant="bodyStrong" weight="medium" align="center">
            {tr(s.meaning)}
          </CloudText>
        </View>
      </GlassCard>
      <View style={styles.safe}>
        <CloudIcon name="shield" size={18} color={cloudColors.success} />
        <CloudText variant="small" style={styles.shrink}>
          {tr({ gu: 'શેર કરતાં તમારું નામ કે ફોટો જતાં નથી.', hi: 'शेयर करने पर तुम्हारा नाम या फ़ोटो नहीं जाता।', en: 'Sharing never sends your name or photo.' })}
        </CloudText>
      </View>
      <ParentGateModal
        visible={gate}
        language={language}
        reason={tr({ gu: 'આ સુવિચાર શેર કરવા માટે', hi: 'यह सुविचार शेयर करने के लिए', en: 'To share this thought' })}
        onSuccess={share}
        onCancel={() => setGate(false)}
      />
    </SanskritScreen>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  card: { gap: 2 },
  line: { borderRadius: 14, paddingHorizontal: 6, paddingVertical: 2 },
  on: { backgroundColor: cloudColors.peachHighlight },
  art: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginVertical: 6 },
  thought: { backgroundColor: 'rgba(255,255,255,0.75)', borderRadius: 22, padding: 14, gap: 4 },
  safe: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
});
