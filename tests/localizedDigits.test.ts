import * as fs from 'fs';
import * as path from 'path';

/**
 * Hindi UI text must use Devanagari digits and Gujarati UI text Gujarati digits.
 * Trilingual lesson source fields (`audioPrompt:` / `title:` in src/data, mixing en + gu + hi on purpose) are skipped.
 */
describe('UI strings do not mix Gujarati and Devanagari digits', () => {
  test('no Hindi string with Gujarati digits and no Gujarati string with Devanagari digits', () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        if (fs.statSync(full).isDirectory()) walk(full);
        else if (/\.tsx?$/.test(name)) {
          fs.readFileSync(full, 'utf8').split('\n').forEach((line, i) => {
            // Lesson data keeps trilingual source fields (en + gu + hi in one string); the UI shows titleGu/titleHi.
            if (/^\s*(audioPrompt|title):/.test(line) && full.includes(`${path.sep}data${path.sep}`)) return;
            for (const m of line.matchAll(/'([^'\n]*)'/g)) {
              const s = m[1];
              const deva = /[ऄ-हा-्]/.test(s);
              const guj = /[અ-હા-્]/.test(s);
              const gujDigit = /[૦-૯]/.test(s);
              const devaDigit = /[०-९]/.test(s);
              if ((deva && !guj && gujDigit) || (guj && !deva && devaDigit)) {
                hits.push(`${path.relative(path.join(__dirname, '..'), full)}:${i + 1} ${s}`);
              }
            }
          });
        }
      }
    };
    walk(path.join(__dirname, '..', 'app'));
    walk(path.join(__dirname, '..', 'src'));
    expect(hits).toEqual([]);
  });
});
