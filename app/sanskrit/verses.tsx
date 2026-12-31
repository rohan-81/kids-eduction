import React, { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { CloudEntrance, ChipRow } from '../../src/components/cloud';
import { SanskritScreen, VerseRow, tintAt, useSanskritLang } from '../../src/components/sanskrit/kit';
import { useSanskritProgress } from '../../src/components/sanskrit/useSanskritProgress';
import { SHLOKAS, SHLOK_GROUPS, STOTRAS, type ShlokGroup } from '../../src/data/sanskrit';
import { useSafeRouter } from '../../src/utils/navigationHelper';

export default function VerseList() {
  const router = useSafeRouter();
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const { tr } = useSanskritLang();
  const { done } = useSanskritProgress();
  const [group, setGroup] = useState<ShlokGroup | 'all'>('all');
  const stotra = kind === 'stotra';
  const total = stotra ? STOTRAS.length : SHLOKAS.length;
  const finished = stotra
    ? STOTRAS.filter((s) => done.includes(`stotra:${s.id}`)).length
    : SHLOKAS.filter((s) => done.includes(`shlok:${s.id}`)).length;

  return (
    <SanskritScreen
      title={stotra ? tr({ gu: 'સ્તોત્ર', hi: 'स्तोत्र', en: 'Stotras' }) : tr({ gu: 'શ્લોક', hi: 'श्लोक', en: 'Shlokas' })}
      sub={tr({ gu: `${total} માંથી ${finished} પૂરા થયા`, hi: `${total} में से ${finished} पूरे हुए`, en: `${finished} of ${total} done` })}
    >
      {stotra ? (
        STOTRAS.map((s, i) => (
          <CloudEntrance key={s.id} index={i}>
            <VerseRow art={s.art} tint={tintAt(i + 3)} sa={s.name} title={tr(s.title)} note={tr(s.part)} done={done.includes(`stotra:${s.id}`)} onPress={() => router.push(`/sanskrit/stotra/${s.id}`)} />
          </CloudEntrance>
        ))
      ) : (
        <>
          <ChipRow
            contentPadding={0}
            selected={group}
            onSelect={setGroup}
            items={[{ key: 'all' as const, label: tr({ gu: 'બધા', hi: 'सभी', en: 'All' }) }, ...SHLOK_GROUPS.map((g) => ({ key: g.key, label: tr(g.label) }))]}
          />
          {SHLOKAS.filter((s) => group === 'all' || s.group === group).map((s, i) => (
            <CloudEntrance key={s.id} index={i}>
              <VerseRow art={s.art} tint={tintAt(i)} sa={s.name} title={tr(s.title)} done={done.includes(`shlok:${s.id}`)} onPress={() => router.push(`/sanskrit/shlok/${s.id}`)} />
            </CloudEntrance>
          ))}
        </>
      )}
    </SanskritScreen>
  );
}
