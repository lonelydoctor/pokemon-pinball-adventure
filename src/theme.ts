import type { ThemeManifest, TableDefinition } from './types';
export const theme: ThemeManifest = {
  id: 'pokemon-home-adventure', name: '宝可梦 · 弹珠冒险', playfield: '/assets/playfield-clean.png',
  chapters: [
    { id: 'forest', order: 1, prerequisite: null, next: 'lake', portrait: '/assets/bulbasaur.png', name: '森林初遇', place: '翠绿森林', color: '#79cf68', companion: '妙蛙种子', intro: '咦，草丛里有动静！皮卡丘，我们去看看吧！', ending: '太好了，妙蛙种子也来啦！伙伴又多了一个，去湖畔看看吧！' },
    { id: 'lake', order: 2, prerequisite: 'forest', next: 'mountain', portrait: '/assets/squirtle.png', name: '湖畔训练', place: '碧蓝湖畔', color: '#69cbed', companion: '杰尼龟', intro: '湖面亮晶晶的。杰尼龟，一起来练练手吧！', ending: '杰尼龟，配合得真棒！伙伴们，向山地出发！' },
    { id: 'mountain', order: 3, prerequisite: 'lake', next: 'rocket', portrait: '/assets/charmander.png', name: '山地挑战', place: '赤岩山地', color: '#f4a657', companion: '小火龙', intro: '山风吹起来啦。前面会遇见谁呢？一起去看看！', ending: '小火龙也加入啦！等等……火箭队来了。伙伴们，准备迎战！' },
    { id: 'rocket', order: 4, prerequisite: 'mountain', next: null, portrait: '/assets/adventure-badge.svg', name: '火箭队', place: '沙漠竞技场', color: '#d694e8', companion: '冒险徽章', intro: '火箭队就在前面。伙伴们，稳住！我们一起把他们赶走！', ending: '赢啦！冒险徽章到手！伙伴们，下一次冒险再见！' },
  ],
};
export const table: TableDefinition = { id: 'stern-pokemon-home-plus', width: 0.58, length: 1.09, angle: 6.5, ballRadius: 1.0625 * .0254 / 2, step: 1 / 240 };
export const routes = ['left-ramp', 'right-ramp', 'left-orbit', 'right-orbit'] as const;
export const routeNames = { 'left-ramp': '左坡道', 'right-ramp': '右坡道', 'left-orbit': '左环轨', 'right-orbit': '右环轨' };
export const orderedChapters = () => [...theme.chapters].sort((a, b) => a.order - b.order);
export const chapterOf = (id: string) => theme.chapters.find(c => c.id === id) ?? theme.chapters.find(c => c.id === 'forest')!;
