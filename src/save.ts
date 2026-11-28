import { theme, chapterOf } from './theme';
import type { ChapterId, SaveData, Settings } from './types';
export const SAVE_KEY = 'pokemon-pinball-adventure-v1';
export const defaultSettings: Settings = { music: 0.28, sound: 0.7, voice: 0.8, subtitles: true, reducedMotion: false };
export function emptySave(): SaveData { return { version: 1, themeId: theme.id, current: 'forest', completed: [], scores: {}, settings: { ...defaultSettings } }; }
export function parseSave(raw: string | null): SaveData {
  if (!raw) return emptySave();
  const value = JSON.parse(raw);
  if (!value || typeof value !== 'object') throw new Error('存档格式无法读取');
  if (value.version !== 1 || value.themeId !== theme.id) throw new Error('存档版本不兼容');
  const ids = theme.chapters.map(c => c.id);
  const completed = [...new Set<ChapterId>((Array.isArray(value.completed) ? value.completed : []).filter((id: ChapterId) => ids.includes(id)))];
  const scores: SaveData['scores'] = {};
  for (const id of ids) if (Number.isFinite(value.scores?.[id]) && value.scores[id] >= 0) scores[id] = Math.floor(value.scores[id]);
  const settings = { ...defaultSettings };
  for (const id of ['music', 'sound', 'voice'] as const) if (typeof value.settings?.[id] === 'number' && Number.isFinite(value.settings[id])) settings[id] = Math.max(0, Math.min(1, value.settings[id]));
  for (const id of ['subtitles', 'reducedMotion'] as const) if (typeof value.settings?.[id] === 'boolean') settings[id] = value.settings[id];
  completed.sort((a,b)=>chapterOf(a).order-chapterOf(b).order);
  const selected = theme.chapters.find(c=>c.id===value.current);
  const current = selected && (!selected.prerequisite || completed.includes(selected.prerequisite)) ? selected.id : 'forest';
  return { version: 1, themeId: theme.id, completed, current, scores, settings };
}
export function canPlay(save: SaveData, id: ChapterId) { const chapter=theme.chapters.find(c=>c.id===id); return !!chapter && (!chapter.prerequisite || save.completed.includes(chapter.prerequisite)); }
export function completeChapter(save: SaveData, id: ChapterId, score: number): SaveData {
  const next = structuredClone(save);
  if (!next.completed.includes(id)) next.completed.push(id);
  next.scores[id] = Math.max(next.scores[id] ?? 0, score);
  next.completed.sort((a,b)=>chapterOf(a).order-chapterOf(b).order);
  next.current = chapterOf(id).next ?? id;
  return next;
}

// Backup imports are intentionally strict; ordinary legacy loading stays tolerant above.
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
function exactKeys(value: Record<string, unknown>, keys: readonly string[], required = true) {
  return Object.keys(value).every(key => keys.includes(key)) && (!required || keys.every(key => Object.hasOwn(value, key)));
}
export function parseBackup(raw: string): SaveData {
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error('备份不是有效的 JSON 文件，当前存档未改变。'); }
  const fail = (reason: string): never => { throw new Error(`${reason}，当前存档未改变。`); };
  if (!record(value) || !exactKeys(value, ['version', 'themeId', 'completed', 'current', 'scores', 'settings'])) return fail('备份字段不完整或格式不兼容');
  if (value.version !== 1 || value.themeId !== theme.id) return fail('备份版本或游戏主题不兼容');
  const ids = theme.chapters.map(chapter => chapter.id);
  const isId = (id: unknown): id is ChapterId => typeof id === 'string' && ids.includes(id as ChapterId);
  if (!Array.isArray(value.completed) || !value.completed.every(isId) || new Set(value.completed).size !== value.completed.length || !isId(value.current)) return fail('备份章节标识无效');
  const completed: ChapterId[] = [...value.completed];
  if (completed.some(id => { const prerequisite = chapterOf(id).prerequisite; return prerequisite && !completed.includes(prerequisite); })) return fail('备份章节进度不完整');
  if (!record(value.scores) || !exactKeys(value.scores, ids, false) || Object.values(value.scores).some(score => typeof score !== 'number' || !Number.isSafeInteger(score) || score < 0)) return fail('备份最高分无效');
  const settings = value.settings;
  if (!record(settings) || !exactKeys(settings, ['music', 'sound', 'voice', 'subtitles', 'reducedMotion']) ||
    ['music', 'sound', 'voice'].some(key => typeof settings[key] !== 'number' || !Number.isFinite(settings[key]) || Number(settings[key]) < 0 || Number(settings[key]) > 1) ||
    ['subtitles', 'reducedMotion'].some(key => typeof settings[key] !== 'boolean')) return fail('备份设置无效');
  const save: SaveData = { version: 1, themeId: theme.id, current: value.current, completed: completed.sort((a,b)=>chapterOf(a).order-chapterOf(b).order), scores: {...value.scores}, settings: {...settings} as unknown as Settings };
  if (!canPlay(save, save.current)) return fail('备份当前章节尚未解锁');
  return save;
}
export function mergeBackup(current: SaveData, backup: SaveData): SaveData {
  const completed = [...new Set([...current.completed, ...backup.completed])].sort((a,b)=>chapterOf(a).order-chapterOf(b).order);
  const scores: SaveData['scores'] = {};
  for (const chapter of theme.chapters) {
    const a = current.scores[chapter.id], b = backup.scores[chapter.id];
    if (a !== undefined || b !== undefined) scores[chapter.id] = Math.max(a ?? 0, b ?? 0);
  }
  return { version: 1, themeId: theme.id, completed, scores, current: backup.current, settings: {...backup.settings} };
}
