import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..');

const collectTsxFiles = (dir: string): string[] => {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectTsxFiles(full));
    } else if (entry.name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
};

const readNormalized = (rel: string) =>
  fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

describe('App-wide mobile & PC responsiveness audit', () => {
  test('no screen or UI component relies on static Dimensions.get instead of useWindowDimensions', () => {
    const files = [
      ...collectTsxFiles(path.join(ROOT, 'app')),
      ...collectTsxFiles(path.join(ROOT, 'src', 'components')),
    ];
    const offenders: string[] = [];
    for (const file of files) {
      const src = fs.readFileSync(file, 'utf8');
      if (src.includes('Dimensions.get(')) {
        offenders.push(path.relative(ROOT, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  test('HorizontalScrollRow enforces horizontal row layout on web so carousels never stack vertically', () => {
    const rowSrc = readNormalized('src/components/common/HorizontalScrollRow.tsx');
    expect(rowSrc).toContain("flexDirection: 'row', flexWrap: 'nowrap', width: '100%'");

    const featuredSrc = readNormalized('src/components/home/FeaturedGamesSection.tsx');
    expect(featuredSrc).toContain('flexShrink: 0');
    expect(featuredSrc).toContain('width: cardWidth');
  });

  test('Home, grids, BottomNav, and sub-screens adapt smoothly from narrow phones to PC viewports', () => {
    const responsiveSrc = readNormalized('src/utils/responsive.ts');
    expect(responsiveSrc).toContain('useWindowDimensions');
    expect(responsiveSrc).toContain('contentMaxWidth');

    const homeSrc = readNormalized('app/home.tsx');
    expect(homeSrc).toContain('useResponsiveLayout');
    expect(homeSrc).toContain('maxWidth: contentMaxWidth');

    const subjectGridSrc = readNormalized('src/components/home/HomeSubjectCardsGrid.tsx');
    expect(subjectGridSrc).toContain("width < 310 ? '100%' : width >= 768 ? '31.8%' : '48.2%'");

    const quickFourSrc = readNormalized('src/components/home/HomeQuickFourButtons.tsx');
    expect(quickFourSrc).toContain("width < 310 ? '100%' : width >= 768 ? '23.8%' : '48.2%'");

    const subjectsSrc = readNormalized('app/subjects.tsx');
    expect(subjectsSrc).toContain('useResponsiveLayout');
    expect(subjectsSrc).toContain('topicsGrid');

    const avatarSrc = readNormalized('app/avatar.tsx');
    expect(avatarSrc).toContain('maxWidth: 960');
    expect(avatarSrc).toContain('itemCardWidth');

    const stickersSrc = readNormalized('app/stickers.tsx');
    expect(stickersSrc).toContain('maxColW');
    expect(stickersSrc).toContain('contentW >= 880 ? 6');

    const navSrc = readNormalized('src/components/BottomNav.tsx');
    expect(navSrc).toContain('navMaxWidth');
  });

  test('all FlatList screens render full item counts on web without getting stuck at initialNumToRender', () => {
    for (const rel of ['app/lessons/index.tsx', 'app/stories.tsx', 'app/adventure.tsx']) {
      const src = readNormalized(rel);
      expect(src).toContain('initialNumToRender={Platform.OS === \'web\' ? Math.max(');
      expect(src).toContain('maxToRenderPerBatch={Platform.OS === \'web\' ? Math.max(');
      expect(src).toContain('windowSize={Platform.OS === \'web\' ? 21 : 5}');
    }
  });
});

