import {describe,it,expect}from'vitest';
import {newGame,applyShot,ballDrained,objectives,refreshTimedGuidance,storyView}from'./story';
import {applyPracticeShot,newPracticeGame,practiceBallDrained}from'./practice';
import {milestoneDialogue,narrationText}from'./narration';
import {emptySave,completeChapter,parseSave,canPlay}from'./save';
import {theme}from'./theme';
import type{ChapterId,GameState,ShotEvent}from'./types';
const playing=(id:ChapterId):GameState=>({...newGame(id),phase:'playing'});
const send=(s:GameState,kind:ShotEvent['kind'],id:string,time=20)=>applyShot(s,{kind,id,time}).state;
const battle=['B','A','T1','T2','L','E'].map(x=>'battle-'+x);
describe('continuous adventure',()=>{
 it('requires six actual bumper hits before three captures; completion happens once',()=>{let s=playing('forest');s=send(s,'capture','capture');expect(s.progress.catches).toBe(0);for(let i=0;i<6;i++)s=send(s,'bumper',`bumper-${i%2}`);for(let i=0;i<3;i++)s=send(s,'capture','capture');expect(s.phase).toBe('won');expect(s.score).toBe(13000);expect(applyShot(s,{kind:'capture',id:'capture',time:22}).completed).toBe(false);});
 it('rejects reverse and expired lake combos, keeps unique training identities',()=>{let s=playing('lake');for(const id of ['training-3','training-1','training-1','training-2'])s=send(s,'training',id);expect(s.progress.training).toHaveLength(3);s=send(s,'route','right-ramp',20);expect(s.progress.pairs).toBe(0);s=send(s,'route','left-ramp',21);s=send(s,'route','right-ramp',29.01);expect(s.progress.pairs).toBe(0);for(const t of [31,45]){s=send(s,'route','left-ramp',t);s=send(s,'route','right-ramp',t+8);}expect(s.phase).toBe('won');});
 it('mountain requires both orbits and the ordered finish',()=>{let s=playing('mountain');s=send(s,'route','left-ramp');expect(s.progress.sequence).toBe(0);s=send(s,'route','right-orbit');s=send(s,'route','left-orbit');s=send(s,'route','right-ramp');expect(s.progress.sequence).toBe(0);s=send(s,'route','left-ramp');s=send(s,'capture','capture');expect(s.progress.sequence).toBe(1);s=send(s,'route','right-ramp');s=send(s,'capture','capture');expect(s.phase).toBe('won');});
 it('multiball spawns once, retains routes after draining, requalifies and finishes',()=>{let s=playing('rocket');for(const id of battle)s=send(s,'battle',id);let first=applyShot(s,{kind:'meowth',id:'meowth',time:20});expect(first.spawnMultiball).toBe(true);s=first.state;expect(applyShot(s,{kind:'meowth',id:'meowth',time:21}).spawnMultiball).toBe(false);s=send(s,'route','left-ramp',21);s.elapsed=32;s=ballDrained(s,1).state;expect(s.progress.routes['left-ramp']).toBe(1);expect(s.progress.multiball).toBe(false);s=send(s,'route','right-ramp',33);expect(s.progress.routes['right-ramp']).toBe(0);for(const id of battle)s=send(s,'battle',id,34);s=send(s,'meowth','meowth',35);for(const id of ['left-ramp','right-ramp','left-orbit','right-orbit'])for(let i=0;i<2;i++)s=send(s,'route',id,36+i);s=send(s,'capture','capture',40);expect(s.phase).toBe('won');});
 it('every genuine loss counts normally from the first second, multiball is not replenished, and the next life waits ready',()=>{
  for(const elapsed of [.01,9.999,10,20]){let s=playing('forest');s.elapsed=elapsed;const result=ballDrained(s,0);expect(result.state.ball).toBe(2);expect(result.state.phase).toBe('ready');expect(result.state.activeBalls).toBe(0);expect(ballDrained(s,0,true).state.ball).toBe(2);}
  let s=playing('rocket');s.activeBalls=3;s.progress.multiball=true;s=ballDrained(s,2).state;expect(s.activeBalls).toBe(2);expect(s.ball).toBe(1);s=ballDrained(s,1).state;expect(s.activeBalls).toBe(1);expect(s.progress.multiball).toBe(false);s=ballDrained(s,0).state;expect(s.phase).toBe('ready');expect(s.ball).toBe(2);
  s.phase='playing';s=ballDrained(s,0).state;s.phase='playing';s=ballDrained(s,0).state;expect(s.phase).toBe('lost');expect(s.ball).toBe(3);
 });
 it('track score multipliers are capped and expire',()=>{let s=playing('forest');for(const t of [1,2,3,4,13])s=send(s,'route','left-orbit',t);expect(s.score).toBe(10000);expect(s.combo).toBe(1);});
 it('saves a full journey and allows chapter replay without losing records',()=>{let save=emptySave();for(const c of theme.chapters){expect(canPlay(save,c.id)).toBe(true);save=completeChapter(save,c.id,12000);save=parseSave(JSON.stringify(save));}expect(save.completed).toEqual(['forest','lake','mountain','rocket']);save=completeChapter(save,'forest',9000);expect(save.scores.forest).toBe(12000);expect(save.completed).toHaveLength(4);});
 it('reload starts fresh inside the saved chapter and tolerates reordered records',()=>{const save=completeChapter(completeChapter(emptySave(),'forest',13000),'lake',18000);save.completed.reverse();const restored=parseSave(JSON.stringify(save));expect(restored.current).toBe('mountain');expect(canPlay(restored,'lake')).toBe(true);expect(newGame(restored.current).progress.bumpers).toBe(0);expect(newGame(restored.current).ball).toBe(1);});
 it('sanitizes invalid scores and settings, rejects corrupt and other-theme saves',()=>{const data={...emptySave(),completed:['forest','forest','unknown'],scores:{forest:-1,lake:123.5},current:'rocket',settings:{music:20,sound:-2,voice:'bad',subtitles:false}};const save=parseSave(JSON.stringify(data));expect(save.completed).toEqual(['forest']);expect(save.current).toBe('forest');expect(save.scores).toEqual({lake:123});expect(save.settings.music).toBe(1);expect(save.settings.sound).toBe(0);expect(()=>parseSave('{bad')).toThrow();expect(()=>parseSave(JSON.stringify({...emptySave(),themeId:'other'}))).toThrow();});
});

describe('stable chapter and physical target identities',()=>{
 it('rejects unknown training/battle IDs without filling missing targets or changing score',()=>{let s=playing('lake');s=send(s,'training','training-1');s=send(s,'training','training-2');const before=s;for(const id of ['training-99','unknown','training-2-alias'])s=send(s,'training',id);expect(s).toBe(before);s=send(s,'route','left-ramp',30);s=send(s,'route','right-ramp',31);expect(s.progress.pairs).toBe(0);let rocket=playing('rocket');for(const id of battle.slice(0,5))rocket=send(rocket,'battle',id);rocket=send(rocket,'battle','battle-unknown');rocket=send(rocket,'meowth','meowth');expect(rocket.progress.battle).toHaveLength(5);expect(rocket.progress.multiball).toBe(false);rocket=send(rocket,'battle','battle-E');expect(applyShot(rocket,{kind:'meowth',id:'meowth',time:25}).spawnMultiball).toBe(true);});
 it('rejects unknown route/capture/bumper identities as semantic events',()=>{for(const [kind,id]of [['route','shortcut'],['capture','other'],['bumper','bumper-9'],['meowth','other']] as const){const s=playing('forest');expect(applyShot(s,{kind,id,time:2}).state).toBe(s);}});
 it('preserves chapter unlocks, successor, saved current and portraits when theme arrays are reordered',()=>{
   const original=[...theme.chapters];try{theme.chapters=[original[3],original[1],original[0],original[2]];let save=emptySave();expect(canPlay(save,'forest')).toBe(true);expect(canPlay(save,'rocket')).toBe(false);save=completeChapter(save,'forest',12000);expect(save.current).toBe('lake');save=parseSave(JSON.stringify(save));expect(canPlay(save,'lake')).toBe(true);expect(canPlay(save,'mountain')).toBe(false);save=completeChapter(save,'lake',16000);expect(save.current).toBe('mountain');save=completeChapter(save,'mountain',18000);expect(save.current).toBe('rocket');save=completeChapter(save,'rocket',24000);save.completed.reverse();save=parseSave(JSON.stringify(save));expect(save.completed).toEqual(['forest','lake','mountain','rocket']);expect(save.current).toBe('rocket');expect(theme.chapters.find(c=>c.id==='lake')!.portrait).toContain('squirtle');expect(theme.chapters.find(c=>c.id==='rocket')!.portrait).toContain('badge');save=completeChapter(save,'forest',1000);expect(save.current).toBe('lake');expect(save.scores.forest).toBe(12000);expect(save.completed).toHaveLength(4);}finally{theme.chapters=original;}
 });
});

describe('stage, dialogue and practice separation',()=>{
 it('keeps intro dialogue separate from launch feedback and expires lake guidance on the physics clock',()=>{
  let s=playing('lake');const intro=storyView(s);s.message='第 1 颗球已发射 · 力度 85%';
  expect(storyView(s).dialogue).toBe(intro.dialogue);expect(storyView(s).eventText).toContain('85%');
  for(const id of ['training-1','training-2','training-3'])s=send(s,'training',id,2);
  expect(storyView(s).stageId).toBe('lake-left');expect(s.dialogueCueId).toBe('lake-trained');
  s=send(s,'route','left-ramp',10);expect(storyView(s)).toMatchObject({stageId:'lake-right',countdownSeconds:8});
  s.elapsed=18;expect(storyView(s).countdownSeconds).toBe(1);
  s=refreshTimedGuidance(s);expect(storyView(s).stageId).toBe('lake-right');
  s.elapsed=18.001;s=refreshTimedGuidance(s);expect(storyView(s)).toMatchObject({stageId:'lake-left',countdownSeconds:null});expect(s.message).toContain('重新命中左坡道');
  const once=s.revision;expect(refreshTimedGuidance(s).revision).toBe(once);
  s=send(s,'route','right-ramp',18.1);expect(s.progress.pairs).toBe(0);
  s=send(s,'route','left-ramp',19);s=send(s,'route','right-ramp',20);expect(s.progress.pairs).toBe(1);expect(s.dialogueCueId).toBe('lake-paired');
 });
 it('prioritizes Rocket capture over requalification and keeps Meowth pending visibly incomplete',()=>{
  let s=playing('rocket');for(const id of battle)s=send(s,'battle',id,1);
  expect(storyView(s).stageId).toBe('rocket-meowth');expect(objectives(s)[0]).toEqual({text:'命中喵喵，启动三球',value:0,max:1});
  s=send(s,'meowth','meowth',2);expect(storyView(s).stageId).toBe('rocket-routes');
  for(const id of ['left-ramp','right-ramp','left-orbit','right-orbit'])for(let n=0;n<2;n++)s=send(s,'route',id,3+n);
  expect(storyView(s).stageId).toBe('rocket-capture');expect(s.dialogueCueId).toBe('rocket-capture');
  s=ballDrained(s,2).state;s=ballDrained(s,1).state;expect(s.progress.multiball).toBe(false);expect(storyView(s).stageId).toBe('rocket-capture');expect(storyView(s).eventText).toContain('瞄准精灵球');expect(objectives(s)[0]).toEqual({text:'最后：命中精灵球',value:0,max:1});
  s=send(s,'capture','capture',8);expect(s.phase).toBe('won');expect(storyView(s).stageId).toBe('rocket-complete');
 });
 it('resets Rocket dialogue after an unfinished multiball without replaying a one-time voice cue',()=>{
  let s=playing('rocket');for(const id of battle)s=send(s,'battle',id,1);
  s=send(s,'meowth','meowth',2);const heard=[...s.heardCues];s=ballDrained(s,1).state;
  expect(storyView(s)).toMatchObject({stageId:'rocket-battle',dialogueCueId:'rocket-retry'});expect(s.dialogue).toContain('线路还在');
  for(const id of battle)s=send(s,'battle',id,3);
  expect(storyView(s).stageId).toBe('rocket-meowth');expect(s.dialogueCueId).toBe('rocket-qualified');expect(s.heardCues).toEqual(heard);
  expect(applyShot(s,{kind:'battle',id:'battle-B',time:4}).narrationCueId).toBeNull();
 });
 it('uses each one-time milestone dialogue from stable identities, including previously collected partners',()=>{
  let s=playing('forest');for(let n=0;n<6;n++)s=send(s,'bumper',`bumper-${n%2}`,n+1);expect(s.dialogueCueId).toBe('forest-discovered');
  s=send(s,'bumper','bumper-0',7);expect(s.dialogueCueId).toBe('forest-discovered');s=send(s,'capture','capture',8);expect(s.dialogueCueId).toBe('forest-catch');
  let m=playing('mountain');m=send(m,'route','left-orbit',1);m=send(m,'route','right-orbit',2);expect(m.dialogueCueId).toBe('mountain-scouted');
  m=send(m,'route','left-ramp',3);expect(m.dialogueCueId).toBe('mountain-challenge');expect(m.dialogue).toContain('妙蛙种子');
  for(const [id,text] of Object.entries(milestoneDialogue))expect(narrationText(id as keyof typeof milestoneDialogue)).toBe(text);
 });
 it('practice counts only real accepted target events, preserves unlimited manual lives and does not apply chapter rules',()=>{
  let s=newPracticeGame('rocket','left-ramp');s.phase='playing';
  s=applyPracticeShot(s,{kind:'route',id:'right-ramp',time:1});expect(s.practiceHits).toBe(0);expect(s.score).toBe(1000);
  s=applyPracticeShot(s,{kind:'route',id:'left-ramp',time:2});expect(s.practiceHits).toBe(1);expect(s.progress.routes['left-ramp']).toBe(0);
  const prior=s;expect(applyPracticeShot(s,{kind:'route',id:'fake',time:3})).toBe(prior);
  for(let n=0;n<5;n++){s=practiceBallDrained(s,0);expect(s.phase).toBe('ready');s.phase='playing';}
  expect(s.ball).toBe(6);expect(s.phase).toBe('playing');expect(s.progress.battle).toEqual([]);expect(storyView(s).stageId).toBe('practice-left-ramp');
 });
});
