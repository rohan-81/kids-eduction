import * as fs from 'fs';
import * as path from 'path';
import { Platform } from 'react-native';
import {
  buildCertificatePdfHtml,
  buildWorksheetPdfHtml,
  escapeHtml,
  generatePdfFile,
  printPdfHtml,
  shareGeneratedPdf,
} from '../src/utils/pdfExport';
import { RHYMES_DATA } from '../src/data/rhymesData';

const mockPrintAsync = jest.fn();
const mockPrintToFileAsync = jest.fn();
const mockShareAsync = jest.fn();
const mockIsAvailableAsync = jest.fn();
const mockGetInfoAsync = jest.fn();
const mockCopyAsync = jest.fn();
const mockDeleteAsync = jest.fn();

jest.mock('expo-print', () => ({
  printAsync: (...args: any[]) => mockPrintAsync(...args),
  printToFileAsync: (...args: any[]) => mockPrintToFileAsync(...args),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: (...args: any[]) => mockIsAvailableAsync(...args),
  shareAsync: (...args: any[]) => mockShareAsync(...args),
}));

jest.mock('../src/services/nativeModules', () => ({
  loadFileSystemLegacy: () => ({
    cacheDirectory: 'file:///cache/',
    getInfoAsync: (...args: any[]) => mockGetInfoAsync(...args),
    copyAsync: (...args: any[]) => mockCopyAsync(...args),
    deleteAsync: (...args: any[]) => mockDeleteAsync(...args),
  }),
}));

const ROOT = path.resolve(__dirname, '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Batch 3 — Game Layout, Real PDF Export, Monochrome Icon & Missing Rhyme Audio', () => {
  const prevOs = Platform.OS;
  beforeAll(() => {
    (Platform as any).OS = 'android';
  });
  afterAll(() => {
    (Platform as any).OS = prevOs;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetInfoAsync.mockResolvedValue({ exists: true, size: 4096 });
    mockCopyAsync.mockResolvedValue(undefined);
    mockDeleteAsync.mockResolvedValue(undefined);
    mockIsAvailableAsync.mockResolvedValue(true);
    mockShareAsync.mockResolvedValue(undefined);
  });

  test('B04: Worksheet & Certificate HTML builders escape XSS, support GU/HI/EN, A4 sizing, and SVG coloring art', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');

    const guSheet = buildWorksheetPdfHtml({
      kind: 'kakko',
      language: 'gu',
      ageGroup: '2-4',
      ghadiyaMode: 'blank',
      brandLine: 'KidsZone',
      title: 'ગુજરાતી મૂળાક્ષરો',
      nameLabel: 'નામ:',
      dateLabel: 'તારીખ:',
      footerPraise: 'સરસ!',
      footerSignature: 'સહી:',
      alphabetLetters: ['ક', 'ખ', 'ગ'],
      formatDigits: (v) => String(v),
    });
    expect(guSheet).toContain('size: A4 portrait');
    expect(guSheet).toContain('Noto Sans Gujarati');
    expect(guSheet).toContain('ક');
    expect(guSheet).toContain('ગુજરાતી મૂળાક્ષરો');

    const hiTable = buildWorksheetPdfHtml({
      kind: 'ghadiya',
      language: 'hi',
      ageGroup: '6-8',
      ghadiyaMode: 'blank',
      brandLine: 'KidsZone',
      title: 'पहाड़े अभ्यास',
      nameLabel: 'नाम:',
      dateLabel: 'दिनांक:',
      instructionText: 'निर्देश',
      footerPraise: 'शाबाश!',
      footerSignature: 'हस्ताक्षर:',
      formatDigits: (v) => String(v),
      getTableHeading: (n) => `${n} का पहाड़ा`,
    });
    expect(hiTable).toContain('पहाड़े अभ्यास');
    expect(hiTable).toContain('g-box-blank');

    const coloringSheet = buildWorksheetPdfHtml({
      kind: 'coloring',
      language: 'en',
      ageGroup: '2-4',
      ghadiyaMode: 'blank',
      brandLine: 'KidsZone',
      title: 'Coloring Pages',
      nameLabel: 'Name:',
      dateLabel: 'Date:',
      footerPraise: 'Great!',
      footerSignature: 'Sig:',
      formatDigits: (v) => String(v),
      coloringItems: [
        { key: 'apple', label: 'Apple', hint: 'Red' },
        { key: 'mango', label: 'Mango', hint: 'Yellow' },
      ],
    });
    expect(coloringSheet).toContain('<svg viewBox="0 0 120 120"');
    expect(coloringSheet).toContain('Apple');

    const certHtml = buildCertificatePdfHtml({
      academyTitle: 'KidsZone Academy',
      academySubtitle: 'Excellence',
      honorific: 'Merit',
      heading: 'Certificate of Excellence',
      conferralText: 'Awarded to',
      studentName: 'Aarav <Safe>',
      citationBody: 'Well done',
      subjectTitle: 'Math Mastery',
      subjectBadge: 'Gold',
      evaluationNote: 'Verified',
      dateValue: 'Dec 11, 2026',
      dateLabel: 'Date',
      serialLabel: 'ID',
      serialValue: 'KZ-2026-01',
      directorName: 'Board',
      directorLabel: 'Director',
      parentLabel: 'Parent',
      sealTopText: 'OFFICIAL',
      sealBottomText: 'GOLD SEAL',
    });
    expect(certHtml).toContain('size: A4 landscape');
    expect(certHtml).toContain('Aarav &lt;Safe&gt;');
    expect(certHtml).not.toContain('<Safe>');
  });

  test('B04: PDF generation, printing, and sharing handle success, cancellation, permission denial, and empty files', async () => {
    mockPrintToFileAsync.mockResolvedValue({ uri: 'file:///cache/tmp123.pdf' });
    const shared = await shareGeneratedPdf('<html><body>PDF</body></html>', {
      filePrefix: 'KidsZone_Worksheet_kakko_gu',
      dialogTitle: 'Share PDF',
    });
    expect(shared.ok).toBe(true);
    if (shared.ok) {
      expect(shared.status).toBe('completed');
      expect(shared.uri).toBe('file:///cache/KidsZone_Worksheet_kakko_gu.pdf');
    }
    expect(mockShareAsync).toHaveBeenCalledWith(
      'file:///cache/KidsZone_Worksheet_kakko_gu.pdf',
      expect.objectContaining({ mimeType: 'application/pdf' })
    );

    // Cancellation from Print dialog returns status 'cancelled' cleanly
    mockPrintAsync.mockRejectedValueOnce(new Error('Printing was cancelled by user'));
    const cancelled = await printPdfHtml('<html/>', 'portrait');
    expect(cancelled).toEqual(expect.objectContaining({ ok: false, status: 'cancelled' }));

    // Permission error classifies cleanly
    mockPrintToFileAsync.mockRejectedValueOnce(new Error('EACCES permission denied'));
    const denied = await generatePdfFile('<html/>', 'test');
    expect(denied).toEqual(expect.objectContaining({ ok: false, status: 'permission-denied' }));

    // Empty generated PDF is rejected cleanly
    mockPrintToFileAsync.mockResolvedValueOnce({ uri: 'file:///cache/empty.pdf' });
    mockGetInfoAsync.mockResolvedValueOnce({ exists: true, size: 0 });
    const empty = await generatePdfFile('<html/>', 'test');
    expect(empty.ok).toBe(false);
    expect(empty.status).toBe('failed');
  });

  test('B05: Replacement rhymes with missing studio recordings have lyrics and zero fake audio files', () => {
    const missingAudioIds = ['row-boat', 'mota-hathi', 'upar-pankha', 'bandar-mama'];
    for (const id of missingAudioIds) {
      const item = RHYMES_DATA.find((r) => r.id === id);
      expect(item).toBeDefined();
      expect(item!.lines.length).toBeGreaterThanOrEqual(3);
      expect(item!.audioUrl).toBeUndefined();
      const assetPath = path.join(ROOT, 'backend', 'media', 'rhymes', 'audio', `${id}.mp3`);
      expect(fs.existsSync(assetPath)).toBe(false);
    }
  });

  test('B07: Android adaptive monochrome icon config and cutout PNG + mipmaps exist cleanly', () => {
    const appJson = JSON.parse(read('app.json'));
    expect(appJson.expo.android.adaptiveIcon.monochromeImage).toBe('./assets/monochrome-icon.png');
    expect(fs.existsSync(path.join(ROOT, 'assets', 'monochrome-icon.png'))).toBe(true);
    for (const density of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
      const p = path.join(ROOT, 'android', 'app', 'src', 'main', 'res', `mipmap-${density}`, 'ic_launcher_monochrome.webp');
      expect(fs.existsSync(p)).toBe(true);
    }
  });

  test('B08: Game screen expands play area responsively across Math, Balloon, Memory, and Puzzle', () => {
    const gameSrc = read('app/games/[type].tsx');
    expect(gameSrc).toContain('isTabletViewport');
    expect(gameSrc).toContain('playAreaRoomy');
    expect(gameSrc).toContain('gameContentRoomy');
    expect(gameSrc).toContain('balloonGridRoomy');
    expect(gameSrc).toContain('memoryContainerRoomy');
    expect(gameSrc).toContain('puzzleContainerRoomy');
    expect(gameSrc).toContain('memoryCardW');
    expect(gameSrc).toContain('balloonBodyH');
    expect(gameSrc).not.toContain('flexGrow: 3');
  });
});
