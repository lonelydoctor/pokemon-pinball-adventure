import {describe,it,expect} from 'vitest';
import {emptySave,completeChapter,parseBackup,parseSave,mergeBackup} from './save';
import {theme} from './theme';

describe('strict portable backup contract and lossless merging',()=>{
 it('round-trips the existing version/theme and merges chapter IDs and maximum scores after manifest reorder',()=>{
  const chapters=[...theme.chapters];try{
   theme.chapters=[chapters[3],chapters[1],chapters[0],chapters[2]];
   const old=completeChapter(completeChapter(emptySave(),'forest',1300),'lake',2200);old.scores.mountain=700;
   const incoming=completeChapter(emptySave(),'forest',100);incoming.scores.lake=3300;incoming.settings={music:0,sound:.4,voice:1,subtitles:false,reducedMotion:true};
   const before=structuredClone(old),backup=parseBackup(JSON.stringify(incoming));
   const merged=mergeBackup(old,backup);
   expect(merged.completed).toEqual(['forest','lake']);expect(merged.scores).toEqual({forest:1300,lake:3300,mountain:700});
   expect(merged.current).toBe('lake');expect(merged.settings).toEqual(incoming.settings);expect(old).toEqual(before);
   expect(parseBackup(JSON.stringify(merged))).toEqual(merged);expect(parseSave(JSON.stringify(merged))).toEqual(merged);
  }finally{theme.chapters=chapters;}
 });
 it('rejects missing, unknown, prototype, incompatible and structurally invalid fields instead of sanitizing to empty progress',()=>{
  const base=emptySave();
  const values:unknown[]=[null,[],{}, {...base,version:2},{...base,themeId:'another-table'}, {...base,run:{score:900}},
   {...base,completed:['forest','ghost']},{...base,completed:['forest','forest']},{...base,completed:['lake']},
   {...base,current:'ghost'},{...base,current:'rocket'}, {...base,scores:[]},{...base,scores:{ghost:1}},
   {...base,scores:{forest:-1}},{...base,scores:{forest:1.2}},{...base,scores:{forest:Number.MAX_SAFE_INTEGER+1}},
   {...base,settings:{...base.settings,music:1.1}},{...base,settings:{...base.settings,sound:'0.5'}},
   {...base,settings:{...base.settings,reducedMotion:0}},{...base,settings:{music:.2}}];
  for(const value of values)expect(()=>parseBackup(JSON.stringify(value)),JSON.stringify(value)).toThrow('当前存档未改变');
  for(const raw of ['', '{broken', '{"__proto__":{},"version":1}'])expect(()=>parseBackup(raw)).toThrow('当前存档未改变');
 });
 it('accepts a valid lower-progress backup without reducing records or treating a legal replay chapter as the newest chapter',()=>{
  let current=emptySave();for(const id of ['forest','lake','mountain','rocket']as const)current=completeChapter(current,id,1300);
  const incoming=emptySave();incoming.settings.voice=0;
  const merged=mergeBackup(current,parseBackup(JSON.stringify(incoming)));
  expect(merged.completed).toEqual(['forest','lake','mountain','rocket']);expect(merged.scores).toEqual(current.scores);expect(merged.current).toBe('forest');expect(merged.settings.voice).toBe(0);
 });
 it('retains tolerant legacy loading independently of strict import validation',()=>{
  const legacy={...emptySave(),completed:['forest','unknown','forest'],current:'rocket',scores:{forest:123.9},settings:{music:3}};
  expect(parseSave(JSON.stringify(legacy))).toMatchObject({completed:['forest'],current:'forest',scores:{forest:123},settings:{music:1}});
  expect(()=>parseBackup(JSON.stringify(legacy))).toThrow();
 });
});
