import { chapterOf } from './theme';
import type { ChapterId } from './types';

export const milestoneDialogue = {
  'forest-discovered': '皮卡丘，找到妙蛙种子啦！我们轻轻靠近。',
  'forest-catch': '妙蛙种子别怕，我们想和你一起冒险！',
  'lake-trained': '妙蛙种子也在加油。杰尼龟，轮到我们配合啦！',
  'lake-paired': '左边接右边，漂亮！杰尼龟，节奏找到了！',
  'mountain-scouted': '皮卡丘看见前面的路啦。小火龙，我们来啦！',
  'mountain-challenge': '妙蛙种子、杰尼龟，一起为小火龙加油！',
  'rocket-qualified': '伙伴们，火箭队露出破绽了。喵喵就在前面！',
  'rocket-multiball': '三球一起上！皮卡丘，大家跟紧节奏！',
  'rocket-capture': '线路全亮了！最后一步，瞄准精灵球！',
} as const;
export type MilestoneCueId = keyof typeof milestoneDialogue;
export type NarrationCueId = `${ChapterId}-intro` | `${ChapterId}-end` | MilestoneCueId;

export function narrationText(id: NarrationCueId): string {
  if (id in milestoneDialogue) return milestoneDialogue[id as MilestoneCueId];
  const [chapter, moment] = id.split('-') as [ChapterId, 'intro' | 'end'];
  return moment === 'end' ? chapterOf(chapter).ending : chapterOf(chapter).intro;
}
export function introCue(chapter: ChapterId): NarrationCueId { return `${chapter}-intro`; }
export function endCue(chapter: ChapterId): NarrationCueId { return `${chapter}-end`; }
