import {afterEach,describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {EffectsPreview} from './EffectsPreview';
// Importing the fixture entry must never pull in the player or a storage client.
vi.mock('./GameController',()=>{throw new Error('DEV preview must not import the player controller');});
afterEach(()=>vi.unstubAllGlobals());
describe('explicit isolated development effects sample',()=>{
 it('labels offline evidence, exposes same-scene controls, and never reads or writes player storage',()=>{
  const get=vi.fn(()=>{throw new Error('No player storage access');}),set=vi.fn(()=>{throw new Error('No player storage writes');});
  vi.stubGlobal('localStorage',{getItem:get,setItem:set});const html=renderToStaticMarkup(<EffectsPreview/>);
  expect(html).toContain('开发效果样例 · 非实际游戏 / 不保存');expect(html).toContain('不代表自然通关');expect(html).toContain('新效果开关');expect(html).toContain('暂停表现时钟');expect(html).toContain('减少动画');expect(html).toContain('重播并定格 0.08 秒');expect(html).not.toContain('当前分数');expect(get).not.toHaveBeenCalled();expect(set).not.toHaveBeenCalled();
 });
});
