/** A label or sentence in the three app languages. */
export interface Tri {
  gu: string;
  hi: string;
  en: string;
}

/** Sanskrit text is always Devanagari; `lines` are the on-screen lines of one verse. */
export interface Verse {
  id: string;
  lines: readonly string[];
  meaning: Tri;
}
