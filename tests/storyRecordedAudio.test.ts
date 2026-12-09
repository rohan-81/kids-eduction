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

  test('every Gujarati choice answer and finish message is recorded in the story voice', () => {
    const mediaRoot = path.join(__dirname, '..', 'backend', 'media');
    for (const story of STORIES_DATA) {
      const clips = ['finish', 'finish_coins'];
      for (const scene of story.scenes) {
        if (scene.choice && scene.choice.options?.length > 0) {
          clips.push(`choice_${scene.page}_question`);
        }
        for (const opt of scene.choice?.options ?? []) {
          clips.push(`choice_${scene.page}_${opt.isBest ? 'best' : 'try'}`);
        }
      }
      for (const clip of clips) {
        const rel = getStoryAudioRelativePath(story.id, clip, 'gu');
        expect(rel).toBe(`stories/audio/${story.id}/${clip}_gu.mp3`);
        const diskPath = path.join(mediaRoot, rel!);
        expect(fs.existsSync(diskPath)).toBe(true);
        expect(fs.statSync(diskPath).size).toBeGreaterThan(2000);
      }
    }
  });

  test('clip names cannot escape the story audio folder', () => {
    expect(getStoryAudioRelativePath('story-crow', '../x', 'gu')).toBeNull();
    expect(getStoryAudioRelativePath('story-crow', '', 'gu')).toBeNull();
    expect(getStoryAudioRelativePath('story-crow', 0, 'gu')).toBeNull();
    expect(getStoryAudioRelativePath('magic-1', 'finish', 'gu')).toBeNull();
  });

  test('stories screen speaks choice answers and the finish message through the recorded story voice', () => {
    const storiesScreen = fs.readFileSync(path.join(__dirname, '..', 'app/stories.tsx'), 'utf8');
    expect(storiesScreen).toContain('const speechLang = getTextLanguage(text, lang)');
    expect(storiesScreen).toContain('audioService.playStoryClip(text, speechLang, selectedStory?.id, clip, () => speak(text, speechLang))');
    expect(storiesScreen).toContain("speakStoryLine(fbText, fbClip, textLang)");
    expect(storiesScreen).toContain("speakStoryLine(celebrationMsg, earnedNow ? 'finish_coins' : 'finish', activeLang)");
    expect(storiesScreen).not.toMatch(/\bspeak\(fbText/);
    expect(storiesScreen).not.toMatch(/\bspeak\(celebrationMsg/);
  });

  test('stories screen passes storyId and page to narrateStory while keeping TTS fallback', () => {
    const storiesScreen = fs.readFileSync(path.join(__dirname, '..', 'app/stories.tsx'), 'utf8');
    expect(storiesScreen).toContain('storyId: storyObj?.id');
    expect(storiesScreen).toContain('page: scene.page');
    expect(storiesScreen).toContain('narrate(story.scenes[0], story)');

    const audioSvc = fs.readFileSync(path.join(__dirname, '..', 'src/services/audioService.ts'), 'utf8');
    expect(audioSvc).toContain('playRecordedStoryScene(');
  });

  test('stories screen speaks the interactive choice question aloud after narration and on tap across all stories', () => {
    for (const story of STORIES_DATA) {
      const choiceScenes = story.scenes.filter((s) => s.choice && s.choice.options?.length > 0);
      expect(choiceScenes.length).toBeGreaterThan(0);
      for (const s of choiceScenes) {
        expect(s.choice!.questionGu.trim().length).toBeGreaterThan(0);
        expect(s.choice!.questionHi.trim().length).toBeGreaterThan(0);
        expect(s.choice!.questionEn.trim().length).toBeGreaterThan(0);
      }
    }

    const storiesScreen = fs.readFileSync(path.join(__dirname, '..', 'app/stories.tsx'), 'utf8');
    expect(storiesScreen).toContain('getChoiceQuestion(scene.choice, textLang)');
    expect(storiesScreen).toContain('speakStoryLine(choiceQuestion, `choice_${scene.page}_question`, textLang, storyObj?.id)');
    expect(storiesScreen).toContain('speakStoryLine(qText, `choice_${currentScene.page}_question`, textLang, selectedStory?.id)');
  });

  test('audioService drives PC Web Speech word highlighting across multi-sentence narration without premature end', () => {
    const audioSvc = fs.readFileSync(path.join(__dirname, '..', 'src/services/audioService.ts'), 'utf8');
    expect(audioSvc).toContain('webBoundaryFallbackInterval = setInterval(');
    expect(audioSvc).toContain('hasReceivedWebBoundary = true;');
    expect(audioSvc).toContain('getActiveSpeechHighlightState()');
    expect(audioSvc).toContain('synthesizeLocalWebSpeech(text, localLang');
    // Multi-sentence Web Speech narration must pass emitEndOnFinish = false so WordGlowReader keeps highlighting past sentence 1
    expect(audioSvc).toMatch(/speakWebSynthesis\(\s*s\.cleanText,\s*effectiveLang,\s*requestId,[\s\S]*?false,\s*false,\s*undefined,\s*\(\) => finishNarration\(true\),\s*\)/);

    const glowReader = fs.readFileSync(path.join(__dirname, '..', 'src/components/common/WordGlowReader.tsx'), 'utf8');
    expect(glowReader).toContain('audioService.getActiveSpeechHighlightState?.()');
  });

  test('page turns ignore stale onDone/onerror from the previous page so even pages stay highlighted', () => {
    const storiesScreen = fs.readFileSync(path.join(__dirname, '..', 'app/stories.tsx'), 'utf8');
    expect(storiesScreen).toMatch(/if \(narrationEpochRef\.current !== epoch\) return;\s*setIsNarrating\(false\);/);

    const audioSvc = fs.readFileSync(path.join(__dirname, '..', 'src/services/audioService.ts'), 'utf8');
    expect(audioSvc).toContain('activeWebAudio.onerror = null;');
    expect(audioSvc).toContain('activeWebAudio.onended = null;');
  });
});
