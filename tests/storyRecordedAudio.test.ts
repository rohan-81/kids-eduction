import * as fs from 'fs';
import * as path from 'path';
import { STORIES_DATA } from '../src/data/storiesData';
import {
  getStoryAudioCandidateUrls,
  getStoryAudioRelativePath,
} from '../src/services/storyAudioResolver';

describe('Story Recorded MP3 Audio & Fallback', () => {
  test('every built-in story scene has generated MP3 narration in English, Gujarati, and Hindi', () => {
    const mediaRoot = path.join(__dirname, '..', 'backend', 'media');
    for (const story of STORIES_DATA) {
      for (const scene of story.scenes) {
        for (const lang of ['en', 'gu', 'hi'] as const) {
          const rel = getStoryAudioRelativePath(story.id, scene.page, lang);
          expect(rel).toBe(`stories/audio/${story.id}/page_${scene.page}_${lang}.mp3`);
          const diskPath = path.join(mediaRoot, rel!);
          expect(fs.existsSync(diskPath)).toBe(true);
          expect(fs.statSync(diskPath).size).toBeGreaterThan(2000);
        }
      }
    }
  });

  test('custom magic stories skip pre-recorded paths and build clean fallback URLs for bundled stories', () => {
    expect(getStoryAudioRelativePath('magic-12345', 1, 'en')).toBeNull();
    const urls = getStoryAudioCandidateUrls('story-crow', 2, 'gu');
    expect(urls.length).toBeGreaterThanOrEqual(1);
    expect(urls[0]).toMatch(/\/stories\/audio\/story-crow\/page_2_gu\.mp3$/);
  });

  test('stories screen passes storyId and page to narrateStory while keeping TTS fallback', () => {
    const storiesScreen = fs.readFileSync(path.join(__dirname, '..', 'app/stories.tsx'), 'utf8');
    expect(storiesScreen).toContain('storyId: storyObj?.id');
    expect(storiesScreen).toContain('page: scene.page');
    expect(storiesScreen).toContain('narrate(story.scenes[0], story)');

    const audioSvc = fs.readFileSync(path.join(__dirname, '..', 'src/services/audioService.ts'), 'utf8');
    expect(audioSvc).toContain('playRecordedStoryScene(');
  });
});
