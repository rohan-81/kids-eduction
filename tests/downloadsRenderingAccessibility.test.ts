import fs from 'fs';
import path from 'path';
import { stripRedundantAlias } from '../src/utils/labelCleanup';
import { getRandomChallengeQuestions } from '../src/data/challengeData';

describe('Group 4: Downloads, rendering, and accessibility', () => {
  test('4.4 stripRedundantAlias removes redundant aliases while keeping math notation', () => {
    expect(stripRedundantAlias('આકારો (Shapes)')).toBe('આકારો');
    expect(stripRedundantAlias('પલંગ (બેડ)')).toBe('પલંગ');
    expect(stripRedundantAlias('૨૦ (વીસ)')).toBe('૨૦');
    expect(stripRedundantAlias('બે તરી કેટલા થાય? (૨ × ૩ = ?)')).toBe('બે તરી કેટલા થાય? (૨ × ૩ = ?)');
    expect(stripRedundantAlias('What is 5 multiplied by 4? (5 × 4 = ?)')).toBe(
      'What is 5 multiplied by 4? (5 × 4 = ?)'
    );
  });

  test('4.4 getRandomChallengeQuestions strips redundant parenthetical aliases and keeps answers consistent', () => {
    const questions = getRandomChallengeQuestions(20, 'all');
    expect(questions.length).toBeGreaterThan(0);
    for (const q of questions) {
      expect(q.subjectGu).not.toMatch(/\((?!.*[+\-−×÷=])[^()]+\)/);
      expect(q.optionsGu).toContain(q.correctAnswerGu);
      expect(q.optionsHi).toContain(q.correctAnswerHi);
      expect(q.optionsEn).toContain(q.correctAnswerEn);
    }
  });

  test('4.1 worksheets and certificate use real A4 PDF export, print, and PDF sharing without screenshot fallbacks', () => {
    const worksheetsSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'worksheets.tsx'), 'utf8');
    expect(worksheetsSrc).toContain("Platform.OS === 'web'");
    expect(worksheetsSrc).toContain('Print / Download PDF');
    expect(worksheetsSrc).toContain('Share PDF');
    expect(worksheetsSrc).toContain('window.print()');
    expect(worksheetsSrc).toContain('printPdfHtml');
    expect(worksheetsSrc).toContain('shareGeneratedPdf');
    expect(worksheetsSrc.toLowerCase()).not.toContain('screenshot');

    const certSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'certificate.tsx'), 'utf8');
    expect(certSrc).toContain("Platform.OS === 'web'");
    expect(certSrc).toContain('Download PNG');
    expect(certSrc).toContain('Print / Save A4 PDF');
    expect(certSrc).toContain('Share PDF');
    expect(certSrc).toContain('printPdfHtml');
    expect(certSrc).toContain('shareGeneratedPdf');
    expect(certSrc.toLowerCase()).not.toContain('screenshot');
  });

  test('4.2 coloring.tsx attaches pointer and click on web without triggering react-native-svg onPress responder props', () => {
    const coloringSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'coloring.tsx'), 'utf8');
    expect(coloringSrc).toContain('onPointerUp: handler');
    expect(coloringSrc).toContain('onClick: handler');
    expect(coloringSrc).toContain('onPress: handler');
    expect(coloringSrc).toContain("touchAction: 'manipulation'");
    expect(coloringSrc).toContain('lastPartTapRef');
    const webStart = coloringSrc.indexOf('if (isWeb) {');
    const webEnd = coloringSrc.indexOf('return {', webStart + 20);
    const webBlock = coloringSrc.slice(webStart, webEnd);
    expect(webBlock).not.toContain('onPress:');
  });

  test('4.3 normal quiz answer cards declare accessibilityRole="button" and accessibilityLabel', () => {
    const gamesSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'games', '[type].tsx'), 'utf8');
    expect(gamesSrc).toContain('accessibilityRole="button"');
    expect(gamesSrc).toContain('accessibilityLabel={accessibleOptionName}');
    expect(gamesSrc).toContain('accessibilityState={{ disabled: isAnswered, selected: isSelected }}');
  });
});

