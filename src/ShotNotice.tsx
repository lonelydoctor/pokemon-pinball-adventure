import type {ShotAward} from './tablePresentation';
export function ShotNotice({cue}:{cue:(ShotAward&{revision:number})|null|undefined}){
 if(!cue)return null;
 return <div key={cue.revision} className={`shot-notice tier-${cue.tier}`} aria-live="off"><div><strong>{cue.label}</strong><b>+{cue.score.toLocaleString('en-US')}</b></div><small>{cue.detail}</small></div>;
}
