export type ChapterId = 'forest' | 'lake' | 'mountain' | 'rocket';
export type PlayMode = 'adventure' | 'practice';
export type PracticeTarget = 'free' | 'left-ramp' | 'right-ramp';
export type RouteId = 'left-ramp' | 'right-ramp' | 'left-orbit' | 'right-orbit';
export type ShotEvent = { kind: 'bumper' | 'capture' | 'training' | 'battle' | 'meowth' | 'route'; id: string; time: number };
export interface StoryDefinition { id: ChapterId; order: number; prerequisite: ChapterId | null; next: ChapterId | null; portrait: string; name: string; place: string; color: string; companion: string; intro: string; ending: string; }
export interface ThemeManifest { id: string; name: string; chapters: StoryDefinition[]; playfield: string; }
export interface Vec { x: number; y: number; z: number }
export type ContactMaterial = 'metal' | 'rubber' | 'plastic' | 'bumper' | 'flipper' | 'target';
export interface TableImpact { id: string; material: ContactMaterial; position: Vec; strength: number; time: number }
export interface TableDefinition { id: string; width: number; length: number; angle: number; ballRadius: number; step: number; }
export interface Settings { music: number; sound: number; voice: number; subtitles: boolean; reducedMotion: boolean; }
export interface SaveData { version: 1; themeId: string; completed: ChapterId[]; current: ChapterId; scores: Partial<Record<ChapterId, number>>; settings: Settings; }
export type Phase = 'ready' | 'playing' | 'paused' | 'lost' | 'won';
export interface Progress { bumpers: number; catches: number; training: string[]; pairs: number; leftRampAt: number | null; orbits: string[]; sequence: number; battle: string[]; routes: Record<RouteId, number>; multiball: boolean; multiballQualified: boolean; }
export interface GameState { chapter: ChapterId; playMode: PlayMode; practiceTarget: PracticeTarget; practiceHits: number; phase: Phase; score: number; ball: number; activeBalls: number; elapsed: number; combo: number; lastRouteAt: number; progress: Progress; message: string; messageKind: 'intro'|'launch'|'shot'|'success'|'drain'|'tilt'; dialogueCueId: string; dialogue: string; heardCues: string[]; revision: number; }
