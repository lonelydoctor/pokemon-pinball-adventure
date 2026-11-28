import { describe, expect, it } from 'vitest';
import manifest from '../public/assets/audio/manifest.json';
import { milestoneDialogue, narrationText } from './narration';
import { theme } from './theme';

describe('packaged narration identity and text',()=>{
  it('matches all chapter and milestone subtitles to the generated clip manifest by stable ID',()=>{
    const expected:Record<string,string>={...milestoneDialogue};
    for(const chapter of theme.chapters){expected[`${chapter.id}-intro`]=chapter.intro;expected[`${chapter.id}-end`]=chapter.ending;}
    expect(Object.keys(manifest).sort()).toEqual(Object.keys(expected).sort());
    for(const [id,text] of Object.entries(expected)){
      expect(manifest[id as keyof typeof manifest].text).toBe(text);
      expect(narrationText(id as Parameters<typeof narrationText>[0])).toBe(text);
      expect(manifest[id as keyof typeof manifest].voice).toBe('zh-CN-XiaoxiaoNeural');
    }
  });
});
