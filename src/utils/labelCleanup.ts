/**
 * Removes redundant parenthetical translation/alias suffixes (e.g. `આકારો (Shapes)`, `પલંગ (બેડ)`,
 * `૨૦ (વીસ)`) while preserving meaningful math notation (`(૨ × ૩ = ?)`).
 */
export function stripRedundantAlias(text: string): string {
  if (!text || typeof text !== 'string') return text || '';
  const cleaned = text
    .replace(/\s*\(([^()]+)\)/g, (full, inner: string) => {
      // Keep mathematical expressions / equations inside parentheses.
      if (/[+\-−×÷=]/.test(inner)) {
        return full;
      }
      return '';
    })
    .replace(/\s{2,}/g, ' ')
    .trim();
  return cleaned || text.trim();
}

