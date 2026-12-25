import { BRAND_LOGO_DATA_URI } from './brandLogoData';
import { Platform } from 'react-native';
import { loadFileSystemLegacy } from '../services/nativeModules';

export type WorksheetPdfKind = 'kakko' | 'numbers' | 'ghadiya' | 'coloring';

export interface WorksheetPdfInput {
  kind: WorksheetPdfKind;
  language: 'gu' | 'hi' | 'en';
  ageGroup: string;
  ghadiyaMode: 'blank' | 'filled';
  brandLine: string;
  title: string;
  nameLabel: string;
  dateLabel: string;
  instructionText?: string;
  footerPraise: string;
  footerSignature: string;
  alphabetLetters?: string[];
  numbersList?: string[];
  formatDigits: (val: number | string) => string;
  getTableHeading?: (tNum: number) => string;
  coloringItems?: Array<{ key: 'apple' | 'mango' | 'lion' | 'elephant'; label: string; hint: string }>;
}

export interface CertificatePdfInput {
  academyTitle: string;
  academySubtitle: string;
  honorific: string;
  heading: string;
  conferralText: string;
  studentName: string;
  citationBody: string;
  subjectTitle: string;
  subjectBadge: string;
  evaluationNote: string;
  dateValue: string;
  dateLabel: string;
  serialLabel: string;
  serialValue: string;
  directorName: string;
  directorLabel: string;
  parentLabel: string;
  sealTopText: string;
  sealBottomText: string;
}

export type PdfExportOutcome =
  | { ok: true; status: 'completed'; uri?: string }
  | { ok: false; status: 'cancelled' | 'unavailable' | 'permission-denied' | 'failed'; reason?: string };

export function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const COLORING_SVG_PATHS: Record<'apple' | 'mango' | 'lion' | 'elephant', string> = {
  apple: `
    <svg viewBox="0 0 120 120" width="96" height="96">
      <path d="M60,30 Q62,14 70,10" fill="none" stroke="#0F172A" stroke-width="4" stroke-linecap="round"/>
      <path d="M62,25 Q82,12 90,26 Q76,36 62,25 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="3" stroke-linejoin="round"/>
      <path d="M65,25 Q76,23 84,25" fill="none" stroke="#0F172A" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M60,34 C44,24 18,32 18,62 C18,90 38,108 52,106 C57,105 60,103 60,103 C60,103 63,105 68,106 C82,108 102,90 102,62 C102,32 76,24 60,34 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M30,48 Q26,59 29,71" fill="none" stroke="#0F172A" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="46" cy="62" r="3.5" fill="#0F172A"/>
      <circle cx="74" cy="62" r="3.5" fill="#0F172A"/>
      <path d="M50,74 Q60,83 70,74" fill="none" stroke="#0F172A" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
  mango: `
    <svg viewBox="0 0 120 120" width="96" height="96">
      <path d="M60,23 Q63,11 71,8" fill="none" stroke="#0F172A" stroke-width="4" stroke-linecap="round"/>
      <path d="M62,20 Q84,10 92,24 Q77,33 62,20 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="3" stroke-linejoin="round"/>
      <path d="M65,20 Q78,19 86,23" fill="none" stroke="#0F172A" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M60,22 C88,22 98,42 94,66 C90,88 70,102 48,108 C34,111 22,104 26,93 C30,83 34,76 31,62 C27,44 38,22 60,22 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M81,42 Q85,56 81,70" fill="none" stroke="#0F172A" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="53" cy="56" r="3.5" fill="#0F172A"/>
      <circle cx="73" cy="56" r="3.5" fill="#0F172A"/>
      <path d="M56,67 Q63,74 70,67" fill="none" stroke="#0F172A" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
  lion: `
    <svg viewBox="0 0 120 120" width="96" height="96">
      <path d="M60,14 Q74,10 80,22 Q94,20 96,34 Q108,42 104,56 Q112,70 100,82 Q102,96 86,98 Q76,110 60,106 Q44,110 34,98 Q18,96 20,82 Q8,70 16,56 Q12,42 24,34 Q26,20 40,22 Q46,10 60,14 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="3.2" stroke-linejoin="round"/>
      <circle cx="36" cy="36" r="10" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.8"/>
      <circle cx="84" cy="36" r="10" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.8"/>
      <circle cx="60" cy="64" r="30" fill="#FFFFFF" stroke="#0F172A" stroke-width="3"/>
      <circle cx="49" cy="58" r="3.5" fill="#0F172A"/>
      <circle cx="71" cy="58" r="3.5" fill="#0F172A"/>
      <polygon points="54,66 66,66 60,73" fill="#0F172A"/>
      <path d="M60,73 L60,78 M50,78 Q55,84 60,78 Q65,84 70,78" fill="none" stroke="#0F172A" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M40,68 L28,65 M40,73 L28,74 M80,68 L92,65 M80,73 L92,74" stroke="#0F172A" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
  elephant: `
    <svg viewBox="0 0 120 120" width="96" height="96">
      <path d="M42,30 C16,14 8,54 22,72 C32,82 44,74 44,58 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="3" stroke-linejoin="round"/>
      <path d="M78,30 C104,14 112,54 98,72 C88,82 76,74 76,58 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="3" stroke-linejoin="round"/>
      <path d="M36,64 C28,74 28,98 36,108 L84,108 C92,98 92,74 84,64 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="3" stroke-linejoin="round"/>
      <path d="M33,86 C31,97 34,110 46,110 C56,110 58,97 56,86 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M64,86 C62,97 64,110 74,110 C86,110 89,97 87,86 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.8" stroke-linejoin="round"/>
      <circle cx="60" cy="48" r="25" fill="#FFFFFF" stroke="#0F172A" stroke-width="3.2"/>
      <circle cx="48" cy="43" r="3.8" fill="#0F172A"/>
      <circle cx="72" cy="43" r="3.8" fill="#0F172A"/>
      <path d="M53,54 C52,70 50,86 62,88 C74,89 75,78 70,74 C67,72 65,77 62,77 C58,77 63,66 64,54" fill="none" stroke="#0F172A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
};

const FONT_STACK =
  '"Noto Sans Gujarati", "Noto Sans Devanagari", "Kohinoor Gujarati", "Kohinoor Devanagari", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Builds an A4 portrait print/PDF HTML document matching Clevo Kids worksheets in Gujarati, Hindi, and English. */
export function buildWorksheetPdfHtml(input: WorksheetPdfInput): string {
  let bodyHtml = '';

  if (input.kind === 'kakko') {
    const letters = input.alphabetLetters || [];
    bodyHtml = `
      <div class="kakko-grid">
        ${letters
          .map(
            (ch) => `
          <div class="letter-box">
            <div class="letter-solid">${escapeHtml(ch)}</div>
            <div class="trace-row">
              <span class="letter-dotted">${escapeHtml(ch)}</span>
              <span class="letter-dotted">${escapeHtml(ch)}</span>
            </div>
          </div>`
          )
          .join('')}
      </div>`;
  } else if (input.kind === 'numbers') {
    const nums = input.numbersList || [];
    bodyHtml = `
      <div class="numbers-list">
        ${nums
          .map((num, idx) => {
            const count = Math.min(idx + 1, 10);
            const dots = Array.from({ length: count })
              .map(() => '<span class="apple-dot"></span>')
              .join('');
            const extra = idx + 1 > 10 ? `<span class="more-count">+${escapeHtml(input.formatDigits(idx + 1 - 10))}</span>` : '';
            return `
          <div class="number-row">
            <div class="num-circle">${escapeHtml(num)}</div>
            <div class="num-trace">
              <span class="num-dotted">${escapeHtml(num)}</span>
              <span class="num-dotted">${escapeHtml(num)}</span>
              <span class="num-dotted">${escapeHtml(num)}</span>
            </div>
            <div class="num-counters">${dots}${extra}</div>
          </div>`;
          })
          .join('')}
      </div>`;
  } else if (input.kind === 'ghadiya') {
    bodyHtml = `
      ${input.instructionText ? `<div class="instruction-box">${escapeHtml(input.instructionText)}</div>` : ''}
      <div class="ghadiya-grid">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
          .map((tNum) => {
            const heading = input.getTableHeading ? input.getTableHeading(tNum) : `Table of ${tNum}`;
            const rows = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
              .map((step) => {
                const ans = input.ghadiyaMode === 'filled' ? escapeHtml(input.formatDigits(tNum * step)) : '';
                return `
                  <div class="g-row">
                    <span>${escapeHtml(input.formatDigits(tNum))} &times; ${escapeHtml(input.formatDigits(step))} =</span>
                    <span class="g-box ${input.ghadiyaMode === 'blank' ? 'g-box-blank' : ''}">${ans}</span>
                  </div>`;
              })
              .join('');
            return `
              <div class="ghadiya-card">
                <div class="ghadiya-title">${escapeHtml(heading)}</div>
                ${rows}
              </div>`;
          })
          .join('')}
      </div>`;
  } else {
    const items = input.coloringItems || [];
    bodyHtml = `
      <div class="coloring-grid">
        ${items
          .map(
            (item) => `
          <div class="coloring-card">
            <div class="coloring-art">${COLORING_SVG_PATHS[item.key]}</div>
            <div class="coloring-label">${escapeHtml(item.label)}</div>
            <div class="coloring-hint">${escapeHtml(item.hint)}</div>
          </div>`
          )
          .join('')}
      </div>`;
  }

  return `<!DOCTYPE html>
<html lang="${escapeHtml(input.language)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(input.title)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: ${FONT_STACK};
      color: #0F172A;
      background: #FFFFFF;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      border: 2px solid #CBD5E1;
      border-radius: 12px;
      padding: 16px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #E2E8F0;
      padding-bottom: 10px;
      margin-bottom: 14px;
      gap: 12px;
    }
    .brand-logo { height: 30px; display: block; margin-bottom: 4px; }
    .brand { font-size: 11px; font-weight: 700; color: #0284C7; text-transform: uppercase; letter-spacing: 0.4px; }
    h1 { font-size: 18px; margin: 4px 0 0 0; color: #0F172A; }
    .meta { font-size: 11px; color: #334155; text-align: right; line-height: 1.8; white-space: nowrap; }
    .instruction-box {
      background: #FEF9C3;
      border: 1px solid #FDE047;
      border-radius: 8px;
      padding: 8px 12px;
      font-size: 12px;
      font-weight: 600;
      margin-bottom: 12px;
    }
    .kakko-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
    }
    .letter-box {
      border: 1.5px solid #94A3B8;
      border-radius: 10px;
      padding: 8px 6px;
      text-align: center;
      break-inside: avoid;
    }
    .letter-solid { font-size: 24px; font-weight: 700; color: #0F172A; line-height: 1.2; }
    .trace-row { display: flex; justify-content: space-around; border-top: 1px dashed #CBD5E1; margin-top: 6px; padding-top: 4px; }
    .letter-dotted { font-size: 20px; color: #CBD5E1; border-bottom: 1px dashed #94A3B8; padding: 0 4px; }
    .numbers-list { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .number-row {
      display: flex;
      align-items: center;
      gap: 8px;
      border: 1px solid #CBD5E1;
      border-radius: 8px;
      padding: 6px 8px;
      break-inside: avoid;
    }
    .num-circle {
      width: 28px; height: 28px; border-radius: 14px;
      background: #E0F2FE; border: 1.5px solid #0284C7;
      display: flex; align-items: center; justify-content: center;
      font-weight: 700; font-size: 13px; flex-shrink: 0;
    }
    .num-trace { display: flex; gap: 6px; font-size: 14px; color: #CBD5E1; }
    .num-dotted { border-bottom: 1px dashed #94A3B8; min-width: 16px; text-align: center; }
    .num-counters { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; margin-left: auto; max-width: 92px; }
    .apple-dot { width: 7px; height: 7px; border-radius: 4px; background: #EF4444; border: 1px solid #B91C1C; display: inline-block; }
    .more-count { font-size: 10px; font-weight: 700; color: #475569; margin-left: 2px; }
    .ghadiya-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
    .ghadiya-card {
      border: 1.5px solid #CBD5E1;
      border-radius: 10px;
      padding: 8px 10px;
      break-inside: avoid;
    }
    .ghadiya-title { font-size: 13px; font-weight: 700; color: #1E3A8A; border-bottom: 1px solid #E2E8F0; padding-bottom: 4px; margin-bottom: 6px; text-align: center; }
    .g-row { display: flex; justify-content: space-between; align-items: center; font-size: 12px; padding: 2px 0; }
    .g-box { min-width: 34px; text-align: center; font-weight: 700; }
    .g-box-blank { height: 18px; border: 1.2px dashed #64748B; border-radius: 4px; }
    .coloring-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 6px; }
    .coloring-card {
      border: 2px dashed #94A3B8;
      border-radius: 12px;
      padding: 16px;
      text-align: center;
      break-inside: avoid;
    }
    .coloring-art { display: flex; justify-content: center; margin-bottom: 8px; }
    .coloring-label { font-size: 17px; font-weight: 700; color: #0F172A; }
    .coloring-hint { font-size: 12px; color: #475569; margin-top: 4px; }
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 2px solid #E2E8F0;
      margin-top: 14px;
      padding-top: 10px;
      font-size: 12px;
      font-weight: 600;
      color: #334155;
      break-inside: avoid;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <img class="brand-logo" src="${BRAND_LOGO_DATA_URI}" alt="Clevo Kids" />
        <div class="brand">${escapeHtml(input.brandLine)}</div>
        <h1>${escapeHtml(input.title)}</h1>
      </div>
      <div class="meta">
        <div>${escapeHtml(input.nameLabel)}</div>
        <div>${escapeHtml(input.dateLabel)}</div>
      </div>
    </div>
    ${bodyHtml}
    <div class="footer">
      <span>★ ${escapeHtml(input.footerPraise)}</span>
      <span>${escapeHtml(input.footerSignature)}</span>
    </div>
  </div>
</body>
</html>`;
}

/** Builds an A4 landscape HTML document preserving the official gold certificate design. */
export function buildCertificatePdfHtml(input: CertificatePdfInput): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(input.heading)}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: ${FONT_STACK};
      background: #FFFDF5;
      color: #1E293B;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .outer-frame {
      border: 6px solid #B45309;
      padding: 8px;
      border-radius: 16px;
      background: linear-gradient(135deg, #FFFDF5 0%, #FEF9C3 100%);
      min-height: 184mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      break-inside: avoid;
    }
    .inner-frame {
      border: 2.5px solid #F59E0B;
      border-radius: 10px;
      padding: 18px 28px;
      text-align: center;
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .academy-title { font-size: 16px; font-weight: 800; color: #78350F; letter-spacing: 1px; }
    .academy-sub { font-size: 11px; font-weight: 600; color: #92400E; margin-top: 3px; }
    .divider { margin: 8px auto; color: #D97706; font-size: 13px; letter-spacing: 6px; }
    .honorific { font-size: 12px; font-weight: 700; color: #B45309; letter-spacing: 1.4px; }
    .heading { font-size: 28px; font-weight: 900; color: #1E3A8A; margin: 4px 0 8px 0; }
    .conferral { font-size: 12px; font-weight: 600; color: #475569; }
    .student-name {
      font-size: 32px;
      font-weight: 900;
      color: #0F172A;
      margin: 8px auto 4px auto;
      padding-bottom: 6px;
      border-bottom: 2px solid #D97706;
      display: inline-block;
      min-width: 280px;
    }
    .citation { font-size: 13px; line-height: 1.5; color: #334155; max-width: 640px; margin: 6px auto; }
    .diploma-card {
      background: #FFFFFF;
      border: 2px solid #FDE68A;
      border-radius: 12px;
      padding: 10px 24px;
      margin: 6px auto;
      display: inline-block;
      min-width: 340px;
    }
    .subject-title { font-size: 18px; font-weight: 800; color: #1E40AF; }
    .subject-badge { font-size: 12px; font-weight: 700; color: #B45309; margin-top: 2px; }
    .eval-note { font-size: 11.5px; color: #475569; margin: 6px auto 10px auto; }
    .auth-row {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 20px;
      margin-top: 10px;
      padding-top: 6px;
    }
    .auth-col { flex: 1; text-align: center; }
    .auth-val { font-size: 13px; font-weight: 700; color: #0F172A; min-height: 18px; }
    .auth-line { border-top: 1.5px solid #94A3B8; margin: 4px 12px; }
    .auth-lbl { font-size: 11px; font-weight: 700; color: #64748B; }
    .serial { font-size: 10.5px; font-weight: 700; color: #92400E; margin-top: 4px; }
    .cert-logo { height: 44px; display: block; margin: 0 auto 6px; }
    .seal-col { width: 120px; text-align: center; flex-shrink: 0; }
  </style>
</head>
<body>
  <div class="outer-frame">
    <div class="inner-frame">
      <div>
        <img class="cert-logo" src="${BRAND_LOGO_DATA_URI}" alt="Clevo Kids" />
        <div class="academy-title">${escapeHtml(input.academyTitle)}</div>
        <div class="academy-sub">${escapeHtml(input.academySubtitle)}</div>
        <div class="divider">&#x2756; &#x2726; &#x2756;</div>
        <div class="honorific">${escapeHtml(input.honorific)}</div>
        <div class="heading">${escapeHtml(input.heading)}</div>
      </div>

      <div>
        <div class="conferral">${escapeHtml(input.conferralText)}</div>
        <div class="student-name">${escapeHtml(input.studentName)}</div>
        <div class="citation">${escapeHtml(input.citationBody)}</div>
        <div class="diploma-card">
          <div class="subject-title">${escapeHtml(input.subjectTitle)}</div>
          <div class="subject-badge">${escapeHtml(input.subjectBadge)}</div>
        </div>
        <div class="eval-note">${escapeHtml(input.evaluationNote)}</div>
      </div>

      <div class="auth-row">
        <div class="auth-col">
          <div class="auth-val">${escapeHtml(input.dateValue)}</div>
          <div class="auth-line"></div>
          <div class="auth-lbl">${escapeHtml(input.dateLabel)}</div>
          <div class="serial">${escapeHtml(input.serialLabel)}: ${escapeHtml(input.serialValue)}</div>
        </div>

        <div class="seal-col">
          <svg viewBox="0 0 110 110" width="84" height="84">
            <circle cx="55" cy="55" r="46" fill="#F59E0B" stroke="#B45309" stroke-width="3"/>
            <circle cx="55" cy="55" r="37" fill="#FEF3C7" stroke="#D97706" stroke-width="1.5" stroke-dasharray="3 2"/>
            <text x="55" y="47" text-anchor="middle" font-size="9.5" font-weight="800" fill="#78350F">${escapeHtml(input.sealTopText)}</text>
            <text x="55" y="61" text-anchor="middle" font-size="14" font-weight="800" fill="#B45309">&#x2605;</text>
            <text x="55" y="74" text-anchor="middle" font-size="9" font-weight="800" fill="#78350F">${escapeHtml(input.sealBottomText)}</text>
          </svg>
        </div>

        <div class="auth-col">
          <div class="auth-val">${escapeHtml(input.directorName)}</div>
          <div class="auth-line"></div>
          <div class="auth-lbl">${escapeHtml(input.directorLabel)}</div>
          <div class="serial">${escapeHtml(input.parentLabel)}: _______________</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function getPrintModule(): typeof import('expo-print') | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-print');
  } catch {
    return null;
  }
}

function getSharingModule(): typeof import('expo-sharing') | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-sharing');
  } catch {
    return null;
  }
}

function getErrorString(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message?: unknown }).message || '');
  }
  return String(err || '');
}

function classifyPdfError(err: unknown): 'cancelled' | 'permission-denied' | 'failed' {
  const msg = getErrorString(err).toLowerCase();
  if (/cancel|dismiss|aborted|did not finish/.test(msg)) return 'cancelled';
  if (/permission|eacces|eperm|security/.test(msg)) return 'permission-denied';
  return 'failed';
}

/** Prints an HTML document directly (browser print dialog on web; Android Print Manager on mobile). */
export async function printPdfHtml(
  html: string,
  orientation: 'portrait' | 'landscape' = 'portrait'
): Promise<PdfExportOutcome> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      try {
        window.print();
        return { ok: true, status: 'completed' };
      } catch (err) {
        return { ok: false, status: classifyPdfError(err), reason: getErrorString(err) };
      }
    }
    return { ok: false, status: 'unavailable' };
  }

  const Print = getPrintModule();
  if (!Print || typeof Print.printAsync !== 'function') {
    return { ok: false, status: 'unavailable' };
  }

  try {
    await Print.printAsync({ html, orientation });
    return { ok: true, status: 'completed' };
  } catch (err) {
    return { ok: false, status: classifyPdfError(err), reason: getErrorString(err) };
  }
}

/**
 * Renders HTML into a real A4 PDF file in the app's private cache directory (no external storage
 * permissions required), verifies the output file exists and is non-empty, and uses non-PII filenames.
 */
export async function generatePdfFile(
  html: string,
  filePrefix: string,
  landscape = false
): Promise<PdfExportOutcome> {
  if (Platform.OS === 'web') {
    return printPdfHtml(html, landscape ? 'landscape' : 'portrait');
  }

  const Print = getPrintModule();
  if (!Print || typeof Print.printToFileAsync !== 'function') {
    return { ok: false, status: 'unavailable' };
  }

  try {
    // A4 points at 72 DPI: 595 x 842 (portrait) or 842 x 595 (landscape)
    const width = landscape ? 842 : 595;
    const height = landscape ? 595 : 842;
    const result = await Print.printToFileAsync({ html, width, height });
    if (!result?.uri) {
      return { ok: false, status: 'failed', reason: 'Empty PDF output URI' };
    }

    let finalUri = result.uri;
    const fs = loadFileSystemLegacy();
    if (fs?.getInfoAsync) {
      const info = await fs.getInfoAsync(finalUri);
      if (!info?.exists || (info.size ?? 0) <= 0) {
        return { ok: false, status: 'failed', reason: 'Generated PDF is missing or empty' };
      }
      const cacheDir = fs.cacheDirectory || fs.documentDirectory;
      if (cacheDir && fs.copyAsync) {
        const safePrefix = filePrefix.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
        const namedUri = `${cacheDir}${safePrefix}.pdf`;
        try {
          await fs.deleteAsync?.(namedUri, { idempotent: true });
          await fs.copyAsync({ from: finalUri, to: namedUri });
          const copiedInfo = await fs.getInfoAsync(namedUri);
          if (copiedInfo?.exists && (copiedInfo.size ?? 0) > 0) {
            await fs.deleteAsync?.(finalUri, { idempotent: true });
            finalUri = namedUri;
          }
        } catch {}
      }
    }

    return { ok: true, status: 'completed', uri: finalUri };
  } catch (err) {
    return { ok: false, status: classifyPdfError(err), reason: getErrorString(err) };
  }
}

/** Generates and shares a PDF file using the OS file-sharing sheet (FileProvider URI, no storage permissions). */
export async function shareGeneratedPdf(
  html: string,
  options: { filePrefix: string; dialogTitle: string; landscape?: boolean }
): Promise<PdfExportOutcome> {
  const generated = await generatePdfFile(html, options.filePrefix, Boolean(options.landscape));
  if (!generated.ok || !generated.uri) {
    return generated;
  }

  const Sharing = getSharingModule();
  if (!Sharing || typeof Sharing.shareAsync !== 'function') {
    return { ok: false, status: 'unavailable' };
  }

  try {
    const canShare = typeof Sharing.isAvailableAsync === 'function' ? await Sharing.isAvailableAsync() : true;
    if (!canShare) {
      return { ok: false, status: 'unavailable' };
    }
    await Sharing.shareAsync(generated.uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: options.dialogTitle,
    });
    return { ok: true, status: 'completed', uri: generated.uri };
  } catch (err) {
    return { ok: false, status: classifyPdfError(err), reason: getErrorString(err) };
  }
}

