/** Visual time continues through a won state, but never through a modal/pause/hidden gap. */
export class PresentationClock {
 time=0;
 advance(delta:number,suspended:boolean){if(!suspended&&Number.isFinite(delta)&&delta>0)this.time+=Math.min(delta,.1);return this.time;}
}
