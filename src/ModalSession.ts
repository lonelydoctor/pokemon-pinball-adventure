import type { Phase } from './types';
type Controller={state:{phase:Phase};inputLocked:boolean;pause:()=>void;resume:()=>void;audio:{pause:()=>void;resume:()=>void}};
// The dialog owns only the pause it introduces. Existing manual/blur pauses survive dismissal.
export class ModalSession {
  private resumeGame=false;private resumeAudio=false;private opener:HTMLElement|null=null;
  begin(game:Controller|null,opener:HTMLElement|null){
    this.opener=opener;this.resumeGame=!!game&&(game.state.phase==='ready'||game.state.phase==='playing');
    this.resumeAudio=!!game&&(game.state.phase==='won'||game.state.phase==='lost');
    if(game){game.inputLocked=true;game.pause();if(this.resumeAudio)game.audio.pause();}
  }
  restarted(){this.resumeGame=false;this.resumeAudio=false;}
  end(game:Controller|null,selected=false){
    if(game){game.inputLocked=false;if(!selected){if(this.resumeGame)game.resume();else if(this.resumeAudio)game.audio.resume();}}
    const opener=this.opener;this.opener=null;this.resumeGame=false;this.resumeAudio=false;return opener;
  }
}
export const gameInputCodes:readonly string[]=['ArrowLeft','ArrowRight','KeyZ','Slash','Space','KeyX','Period','ArrowUp'];
export function dialogKeys(event:KeyboardEvent,dialog:HTMLElement,close:()=>void){
  if(event.code==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();return;}
  if(event.code==='Tab'){
    const controls=[...dialog.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href],[tabindex="0"]')].filter(el=>el.getClientRects().length>0);
    const first=controls[0],last=controls.at(-1),active=document.activeElement;
    if(!first){event.preventDefault();dialog.focus();}
    else if(event.shiftKey&&(active===first||!dialog.contains(active))){event.preventDefault();last!.focus();}
    else if(!event.shiftKey&&(active===last||!dialog.contains(active))){event.preventDefault();first.focus();}
  }
  // Native sliders/buttons keep their keyboard behavior, while gameplay listeners never see it.
  if(gameInputCodes.includes(event.code)||event.code==='Tab')event.stopImmediatePropagation();
}
