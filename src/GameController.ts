import { PinballPhysics } from './physics';
import type { Ball } from './physics';
import { geometry } from './geometry';
import { chapterOf } from './theme';
import { TableScene } from './TableScene';
import { GameAudio } from './audio';
import { newGame, applyShot, ballDrained, refreshTimedGuidance, storyView } from './story';
import { newPracticeGame, applyPracticeShot, practiceBallDrained } from './practice';
import { SAVE_KEY, parseSave, emptySave, completeChapter, canPlay, parseBackup, mergeBackup } from './save';
import { deriveTableShotFeedback, derivePracticeShotFeedback } from './tablePresentation';
import type { ChapterId, GameState, PracticeTarget, SaveData, Settings, ShotEvent } from './types';

export class GameController {
  physics: PinballPhysics; scene: TableScene; audio: GameAudio; state: GameState; save: SaveData;
  storageMessage = ''; ready = true; charging = false; charge = 0; chargeStart = 0;
  launchPower = .85;
  previousPhase: 'playing' | 'ready' = 'ready'; nudges: number[] = [];
  raf = 0; lastFrame = 0; lastNotify = 0; disposed = false;
  private locked = false;
  private session = 0;
  private introNarrated = false;
  private flipperSources = { left: new Set<string>(), right: new Set<string>() };
  private lastChargeSound = -Infinity;
  private lastPresentationFrame: number | null = null;
  private presentationWasSuspended = true;
  private lastFeedbackRevision = -1;
  onChange: () => void = () => {};

  constructor(container: HTMLElement) {
    try { this.save = parseSave(localStorage.getItem(SAVE_KEY)); }
    catch { this.save = emptySave(); this.storageMessage = '存档无法读取，本次从第一章开始。'; }
    this.state = newGame(this.save.current);
    this.physics = new PinballPhysics(geometry);
    this.scene = new TableScene(container, this.physics);
    this.audio = new GameAudio(this.save.settings);
    this.audio.chapter = this.state.chapter;
    this.physics.onShot = e => this.shot(e);
    this.physics.onDrain = n => this.drain(n);
    this.physics.onShooterReturn = ball => this.shooterReturn(ball);
    this.physics.onContact = (s, k) => { if (!this.disposed && !this.presentationSuspended && this.state.phase === 'playing') this.audio.contact(s, k); };
    this.physics.onImpact = event => { if (!this.disposed && !this.presentationSuspended && this.state.phase === 'playing') this.scene.impact(event); };
    this.physics.addBall(); this.physics.enabled = false;
    this.scene.reducedMotion = this.save.settings.reducedMotion;
    window.addEventListener('keydown', this.keydown); window.addEventListener('keyup', this.keyup);
    window.addEventListener('blur', this.blur); document.addEventListener('visibilitychange', this.visibility);
    this.raf = requestAnimationFrame(this.frame);
  }

  get inputLocked() { return this.locked; }
  get playMode(){return this.state.playMode;}
  get practiceTarget(){return this.state.practiceTarget;}
  get storyView(){return storyView(this.state);}
  set inputLocked(value: boolean) { if(this.locked!==value)this.resetPresentationFrame(); this.locked = value; if (value) this.releaseKeys(); }
  private get presentationSuspended() { return this.inputLocked || this.state.phase === 'paused' || document.hidden; }
  private resetPresentationFrame() { this.lastPresentationFrame = null; this.presentationWasSuspended = true; }
  persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); this.storageMessage = ''; }
    catch { this.storageMessage = '浏览器未允许保存；本次进度仅在本页保留，请在设置中导出备份。'; }
  }
  notify() { if (!this.disposed) this.onChange(); }
  private advanceTo(now: number) {
    const dt = this.lastFrame ? Math.max(0, (now - this.lastFrame) / 1000) : 0;
    this.lastFrame = now; this.physics.enabled = this.state.phase === 'playing';
    this.physics.step(dt); this.state.elapsed = this.physics.time;
    this.state=refreshTimedGuidance(this.state);
  }
  private frame = (now: number) => {
    if (this.disposed) return;
    this.advanceTo(now);
    if (this.disposed) return;
    if (this.charging) {
      this.charge = Math.min(1, Math.max(.1, (now - this.chargeStart) / 1000));
      if (!this.inputLocked && this.state.phase === 'ready' && now - this.lastChargeSound >= 100) {
        this.audio.effect('charge', this.charge); this.lastChargeSound = now;
      }
    }
    const suspended=this.presentationSuspended;
    const delta=suspended||this.presentationWasSuspended||this.lastPresentationFrame===null?0:Math.max(0,(now-this.lastPresentationFrame)/1000);
    this.lastPresentationFrame=now;this.presentationWasSuspended=suspended;
    this.scene.render(this.state,{delta,suspended});
    if (now - this.lastNotify > 80) { this.notify(); this.lastNotify = now; }
    if (!this.disposed) this.raf = requestAnimationFrame(this.frame);
  };
  private startAudio(narrate: boolean) {
    const session = this.session, chapter = this.state.chapter;
    void this.audio.start().then(() => {
      // AudioContext.resume may finish after a modal, chapter switch or unmount.
      if (this.disposed) { this.audio.dispose(); return; }
      if (session !== this.session) {
        if (this.state.phase === 'ready' && !this.charging || this.presentationSuspended) this.audio.pause();
        return;
      }
      if (this.presentationSuspended) { this.audio.pause(); return; }
      if (narrate && !this.introNarrated && this.state.playMode==='adventure' && this.state.phase === 'playing' && this.state.ball === 1 && this.state.dialogueCueId===`${chapter}-intro`){this.introNarrated=true;this.audio.speak(chapter);}
    }).catch(() => {});
  }
  beginCharge() {
    if (this.disposed || this.inputLocked || this.state.phase !== 'ready' || this.charging) return;
    this.startAudio(false); this.charging = true; this.chargeStart = performance.now(); this.charge = .1;
    this.lastChargeSound = this.chargeStart; this.audio.effect('charge', this.charge); this.notify();
  }
  releaseCharge() {
    if (!this.charging) return;
    // Calculate on release as well: a low render rate must not shorten a held charge.
    const power = Math.max(.1, Math.min(1, (performance.now() - this.chargeStart) / 1000));
    this.charging = false; this.charge = 0;
    if (!this.inputLocked && this.state.phase === 'ready') this.launch(power);
  }
  setLaunchPower(value: number) {
    if (this.disposed || this.inputLocked || this.state.phase !== 'ready' || !Number.isFinite(value)) return;
    this.launchPower = Math.max(.1, Math.min(1, value)); this.notify();
  }
  launch(power = this.launchPower) {
    if (this.disposed || this.inputLocked || this.state.phase !== 'ready') return;
    if (Number.isFinite(power)) this.launchPower = Math.max(.1, Math.min(1, power));
    this.charging = false; this.charge = 0; this.state.phase = 'playing'; this.state.activeBalls = 1;
    this.state.message=`第 ${this.state.ball} 颗球已发射 · 力度 ${Math.round(this.launchPower*100)}% · Z / 斜杠控制挡板。`;this.state.messageKind='launch';
    this.physics.enabled = true; this.lastFrame = performance.now();
    this.physics.launch(this.launchPower); this.startAudio(this.state.playMode==='adventure'); this.audio.effect('launch', this.launchPower); this.notify();
  }
  private shooterReturn(ball: Ball) {
    if (this.disposed || this.state.phase !== 'playing' || this.physics.balls.length !== 1 || !this.physics.balls.includes(ball)) return;
    this.releaseKeys(); this.physics.enabled = false; this.physics.accumulator = 0; this.previousPhase = 'ready'; this.session++;
    this.state.phase = 'ready'; this.state.activeBalls = 0; this.state.elapsed = this.physics.time; this.state.revision++;
    this.state.message = '力度偏弱 · 原球回到发射槽，调高力度再发。'; this.audio.pause(); this.scene.clearFeedback(); this.notify();
  }
  shot(event: ShotEvent) {
    if (this.disposed || this.state.phase !== 'playing') return;
    if(this.state.playMode==='practice'){
      const before=this.state,next=applyPracticeShot(before,event);if(next===before)return;this.state=next;
      const feedback=derivePracticeShotFeedback(before,next,event);
      if(feedback&&feedback.revision>this.lastFeedbackRevision){this.lastFeedbackRevision=feedback.revision;if(!this.presentationSuspended)this.scene.shotFeedback(feedback);}
      if(!this.presentationSuspended&&feedback?.award)this.audio.effect(feedback.award.sound);
      this.notify();return;
    }
    const before=this.state,result = applyShot(before, event); if (result.state === before) return; this.state = result.state;
    const feedback=deriveTableShotFeedback(before,this.state,event);
    if(feedback&&feedback.revision>this.lastFeedbackRevision){
      this.lastFeedbackRevision=feedback.revision;
      if(!this.presentationSuspended)this.scene.shotFeedback(feedback);
    }
    if (!this.presentationSuspended) {
      if(feedback?.award&&feedback.award.sound!=='multiball'&&feedback.award.sound!=='success')this.audio.effect(feedback.award.sound, event.kind==='bumper'?(this.state.chapter==='forest'?.3+this.state.progress.bumpers*.1:.6):this.state.combo>1?this.state.combo/3:1);
    }
    if (result.spawnMultiball) { this.physics.multiBall(); if (!this.presentationSuspended) this.audio.effect('multiball'); }
    if (result.completed) {
      this.releaseKeys(); this.nudges = []; this.session++; this.physics.clearBalls(); this.physics.enabled = false;
      this.save = completeChapter(this.save, this.state.chapter, this.state.score); this.persist();
      if (!this.presentationSuspended) { this.audio.effect('success'); this.audio.speak(this.state.chapter, true); }
    } else {this.recordScore();if(result.narrationCueId&&!this.presentationSuspended)this.audio.speakCue(result.narrationCueId);}
    this.notify();
  }
  drain(remaining: number, force = false) {
    if (this.disposed || this.state.phase !== 'playing') return;
    this.state.elapsed = this.physics.time;
    const priorDialogueCue=this.state.dialogueCueId;
    this.state = this.state.playMode==='practice'?practiceBallDrained(this.state,remaining,force):ballDrained(this.state, remaining, force).state;
    if(this.state.dialogueCueId!==priorDialogueCue)this.audio.stopNarration();
    if (this.state.phase === 'ready' || this.state.phase === 'lost') {
      this.releaseKeys(); this.nudges = []; this.physics.enabled = false;
      this.physics.clearBalls(); this.physics.accumulator = 0; this.session++; this.scene.clearFeedback();
      if (this.state.phase === 'ready') this.physics.addBall();
      if (!this.inputLocked) { this.audio.effect(force ? 'tilt' : 'drain'); if (this.state.phase === 'lost') this.audio.effect('failure'); }
      this.recordScore();
    } else if (!this.inputLocked) this.audio.effect(force ? 'tilt' : 'drain');
    this.notify();
  }
  recordScore() {
    if(this.state.playMode==='practice')return;
    const previous = this.save.scores[this.state.chapter] ?? 0;
    if (this.state.score <= previous) return;
    this.save.scores[this.state.chapter] = this.state.score; this.persist();
  }
  nudge(dir: number) {
    if (this.disposed || this.inputLocked || this.state.phase !== 'playing') return;
    this.nudges = this.nudges.filter(t => this.physics.time - t <= 2); this.nudges.push(this.physics.time);
    if (this.nudges.length >= 3) {
      this.nudges = []; this.physics.clearBalls(); this.drain(0, true);
      this.state.message = 'TILT · 连续轻推，结束当前球。';
    } else {
      this.physics.nudge(dir); this.state.message = `轻推 ${this.nudges.length} / 3 · 两秒内第三次会 Tilt`;
    }
    this.notify();
  }
  releaseKeys() { this.flipperSources.left.clear(); this.flipperSources.right.clear(); this.physics.releaseControls(); this.charging = false; this.charge = 0; }
  pause() {
    this.releaseKeys();this.resetPresentationFrame();
    if (this.disposed || (this.state.phase !== 'playing' && this.state.phase !== 'ready')) return;
    this.previousPhase = this.state.phase; this.state.phase = 'paused';
    this.physics.enabled = false; this.physics.accumulator = 0; this.audio.pause(); this.notify();
  }
  resume() {
    if (this.disposed || this.inputLocked || document.hidden || this.state.phase !== 'paused') return;
    this.state.phase = this.previousPhase; this.lastFrame = performance.now();
    this.resetPresentationFrame();
    this.physics.enabled = this.state.phase === 'playing'; this.audio.resume(); this.notify();
  }
  private resetChapter(id: ChapterId) {
    this.releaseKeys(); this.session++; this.audio.pause(); this.physics.enabled = false;
    this.physics.clearBalls(); this.physics.time = 0; this.physics.accumulator = 0;
    this.state = newGame(id); this.introNarrated=false;this.previousPhase = 'ready'; this.nudges = [];
    this.lastFeedbackRevision=-1;this.resetPresentationFrame();
    this.lastFrame = performance.now(); this.audio.chapter = id; this.physics.addBall(); this.scene.clearFeedback();
  }
  startPractice(target:PracticeTarget='free'){
    if(this.disposed||!['free','left-ramp','right-ramp'].includes(target))return;
    this.recordScore();this.releaseKeys();this.session++;this.audio.pause();this.physics.enabled=false;
    this.physics.clearBalls();this.physics.time=0;this.physics.accumulator=0;
    this.state=newPracticeGame(this.save.current,target);this.introNarrated=false;this.previousPhase='ready';this.nudges=[];
    this.lastFeedbackRevision=-1;this.resetPresentationFrame();this.lastFrame=performance.now();
    this.audio.chapter=this.state.chapter;this.physics.addBall();this.scene.clearFeedback();this.notify();
  }
  exitPractice(){if(this.disposed||this.state.playMode!=='practice')return;this.resetChapter(this.save.current);this.notify();}
  selectChapter(id: ChapterId) {
    if (this.disposed || !canPlay(this.save, id)) return;
    this.recordScore(); this.save.current = id; this.resetChapter(id); this.persist(); this.notify();
  }
  exportBackup(): SaveData {
    const snapshot = structuredClone(this.save);
    if(this.state.playMode==='adventure')snapshot.scores[this.state.chapter] = Math.max(snapshot.scores[this.state.chapter] ?? 0, this.state.score);
    return snapshot;
  }
  importBackup(raw: string): string {
    if (this.disposed) throw new Error('游戏已关闭，未导入备份。');
    // All validation and merging finish before any save, run, audio or storage mutation.
    const backup = parseBackup(raw), merged = mergeBackup(this.exportBackup(), backup);
    this.save = merged; this.resetChapter(merged.current);
    this.audio.update(merged.settings); this.scene.reducedMotion = merged.settings.reducedMotion;
    this.persist(); this.notify();
    return `已合并章节与最高分，从${chapterOf(this.state.chapter).name}第一球开始。${this.storageMessage ? '保存暂不可用，请立即导出备份。' : '备份已保存。'}`;
  }
  updateSettings(settings: Settings) {
    if (this.disposed) return;
    this.save.settings = settings; this.audio.update(settings); this.scene.reducedMotion = settings.reducedMotion;
    this.persist(); this.notify();
  }
  private keydown = (event: KeyboardEvent) => {
    if (this.disposed || this.inputLocked) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.matches('input,select,textarea') || target.isContentEditable)) {
      const launchControl = target.matches('input[data-game-control="launch-power"]');
      if (!launchControl || (event.code !== 'Space' && event.code !== 'Escape')) { this.releaseKeys(); return; }
    }
    if (['ArrowLeft', 'ArrowRight', 'Space', 'Escape', 'KeyZ', 'Slash', 'KeyX', 'Period', 'ArrowUp'].includes(event.code)) event.preventDefault();
    if (event.code === 'Escape' && !event.repeat) { if (this.state.phase === 'paused') this.resume(); else this.pause(); return; }
    if (this.state.phase !== 'playing' && this.state.phase !== 'ready') return;
    const session = this.session; this.advanceTo(performance.now());
    if (session !== this.session) return;
    if (this.state.phase !== 'playing' && this.state.phase !== 'ready') return;
    const side = this.flipperSide(event.code);
    if (side) { if (!event.repeat) this.flipperControl(side, event.code, true); return; }
    if (event.repeat) return;
    if (event.code === 'Space') this.beginCharge();
    if (event.code === 'KeyX') this.nudge(-1); if (event.code === 'Period') this.nudge(1); if (event.code === 'ArrowUp') this.nudge(0);
  };
  private keyup = (event: KeyboardEvent) => {
    if (this.disposed || this.inputLocked || (this.state.phase !== 'ready' && this.state.phase !== 'playing')) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.matches('input,select,textarea') || target.isContentEditable)) {
      if (!target.matches('input[data-game-control="launch-power"]') || event.code !== 'Space') { this.releaseKeys(); return; }
    }
    const side = this.flipperSide(event.code);
    if (side) {
      const session = this.session; this.advanceTo(performance.now()); if (session !== this.session) return;
      this.flipperControl(side, event.code, false);
    }
    if (event.code === 'Space') { event.preventDefault(); this.releaseCharge(); }
  };
  private flipperSide(code: string) { return code === 'ArrowLeft' || code === 'KeyZ' ? 'left' : code === 'ArrowRight' || code === 'Slash' ? 'right' : null; }
  private flipperControl(side: 'left' | 'right', source: string, pressed: boolean) {
    if (this.disposed || this.inputLocked || (this.state.phase !== 'ready' && this.state.phase !== 'playing')) return;
    if (pressed) this.flipperSources[side].add(source); else this.flipperSources[side].delete(source);
    const active = this.flipperSources[side].size > 0;
    if (this.physics[side] === active) return;
    this.physics.setFlipper(side, active);
    if (active) this.startAudio(false);
    this.audio.effect(active ? 'flipper' : 'flipper-release');
  }
  private blur = () => this.pause();
  private visibility = () => { this.resetPresentationFrame(); if (document.hidden) this.pause(); };
  dispose() {
    if (this.disposed) return;
    this.recordScore(); this.releaseKeys(); this.disposed = true; this.session++; cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.keydown); window.removeEventListener('keyup', this.keyup);
    window.removeEventListener('blur', this.blur); document.removeEventListener('visibilitychange', this.visibility);
    this.scene.dispose(); this.physics.dispose(); this.audio.dispose();
  }
}
