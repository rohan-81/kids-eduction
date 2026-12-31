import type { AppLanguage } from '../../types';
import { RUSHIS, type Rushi, type RushiGroup } from './rushis';

/** One list item of the gallery: a heading or a row of up to three rushis. */
export type RushiRow =
  | { type: 'title'; key: string; group?: RushiGroup; count: number }
  | { type: 'cards'; key: string; first: number; rushis: readonly Rushi[] };

/** First letters that really occur in this language, in alphabet order. */
export function firstLetters(language: AppLanguage): string[] {
  return [...new Set(RUSHIS.map((r) => r.name[language][0]))].sort();
}

/** Flat rows for the list; `grouped` adds a heading for every tradition, otherwise there is one heading. */
export function rushiRows(rushis: readonly Rushi[], grouped: boolean): RushiRow[] {
  const rows: RushiRow[] = [];
  const add = (list: readonly Rushi[], group?: RushiGroup) => {
    if (!list.length) return;
    rows.push({ type: 'title', key: `title:${group ?? 'found'}`, group, count: list.length });
    for (let i = 0; i < list.length; i += 3) {
      const row = list.slice(i, i + 3);
      rows.push({ type: 'cards', key: row.map((r) => r.id).join('+'), first: RUSHIS.indexOf(row[0]), rushis: row });
    }
  };
  if (!grouped) add(rushis);
  else for (const group of new Set(rushis.map((r) => r.group))) add(rushis.filter((r) => r.group === group), group);
  return rows;
}
